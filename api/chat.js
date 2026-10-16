// ============================================================
//  Серверная функция Vercel: POST /api/chat
//  Ключ Gemini живёт только здесь (переменная окружения GEMINI_API_KEY),
//  в браузер он не попадает. Пользователь подтверждается его токеном Supabase,
//  а история пишется в базу от его имени — правила RLS работают как обычно.
// ============================================================
import { createClient } from '@supabase/supabase-js';
import {
  CHAT_MESSAGE_MAX_LENGTH, CHAT_CONTEXT_MAX_LENGTH, CHAT_DAILY_LIMIT, CHAT_HISTORY_FOR_MODEL,
  SYSTEM_PROMPT, RESPONSE_SCHEMA, toGeminiContents, parseGeminiResponse,
} from '../src/lib/aiShared.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
// По порядку: основная модель и запасные на случай перегрузки.
const FALLBACK_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
// «Перегружено» или «слишком много запросов» — стоит попробовать другую модель.
const RETRYABLE = [429, 500, 503];

export default async function handler(req, res) {
  try {
    return await handle(req, res);
  } catch (err) {
    console.error('chat handler crashed', err);
    return res.status(500).json({ error: 'server_error', detail: String(err?.message || err).slice(0, 200) });
  }
}

async function handle(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!apiKey || !supabaseUrl || !supabaseKey) {
    return res.status(503).json({ error: 'not_configured' });
  }

  // 1. Кто пишет? Без входа в аккаунт чат недоступен.
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return res.status(401).json({ error: 'unauthorized' });

  // 2. Проверяем, что прислал клиент.
  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const context = typeof body.context === 'string' ? body.context.slice(0, CHAT_CONTEXT_MAX_LENGTH) : '';
  if (!message || message.length > CHAT_MESSAGE_MAX_LENGTH) {
    return res.status(400).json({ error: 'bad_message' });
  }

  // 3. Суточный лимит: защищает бесплатную квоту ключа от одного активного пользователя.
  // Счётчик живёт в отдельной таблице ai_usage: клиент не может его стереть,
  // а функция списывает сообщение атомарно ДО вызова Gemini (параллельные
  // запросы не проскочат). Лимит зашит в самой функции в базе.
  const { data: left, error: quotaError } = await supabase.rpc('consume_ai_quota');
  if (quotaError) return res.status(500).json({ error: 'db_error', detail: quotaError.message });
  if (left < 0) {
    return res.status(429).json({ error: 'daily_limit', limit: CHAT_DAILY_LIMIT });
  }

  // 4. Последние реплики — чтобы модель помнила, о чём шла речь.
  const { data: recent, error: historyError } = await supabase
    .from('chat_messages')
    .select('role, content')
    .order('created_at', { ascending: false })
    .limit(CHAT_HISTORY_FOR_MODEL);
  if (historyError) return res.status(500).json({ error: 'db_error', detail: historyError.message });
  const history = (recent || []).reverse();

  // 5. Запрос к Gemini. Если модель перегружена (503/429/500), пробуем следующую из списка.
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: `${SYSTEM_PROMPT}\n\nДанные о пользователе:\n${context || 'нет данных'}` }],
    },
    contents: toGeminiContents([...history, { role: 'user', content: message }]),
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.8,
    },
  });
  const models = [...new Set([process.env.GEMINI_MODEL, ...FALLBACK_MODELS].filter(Boolean))];
  let answer;
  let data;
  let failure;
  for (const model of models) {
    try {
      const geminiRes = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: requestBody,
      });
      if (!geminiRes.ok) {
        const text = await geminiRes.text();
        console.error('Gemini error', model, geminiRes.status, text.slice(0, 500));
        // Текст ошибки Google отдаём клиенту: в нём нет ключа, а без него не понять, что сломалось.
        let reason = text;
        try { reason = JSON.parse(text)?.error?.message || text; } catch { /* не JSON */ }
        failure = {
          error: RETRYABLE.includes(geminiRes.status) ? 'ai_busy' : 'ai_error',
          detail: `Gemini ${geminiRes.status}: ${String(reason).slice(0, 200)}`,
        };
        if (RETRYABLE.includes(geminiRes.status)) continue;
        break;
      }
      data = await geminiRes.json();
      answer = parseGeminiResponse(data);
      failure = null;
      break;
    } catch (err) {
      console.error('Gemini request failed', model, err);
      failure = { error: 'ai_error', detail: String(err?.message || err).slice(0, 200) };
    }
  }
  if (failure) return res.status(502).json(failure);
  if (!answer) {
    const why = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || 'пустой ответ';
    return res.status(502).json({ error: 'ai_empty', detail: `Gemini: ${why}` });
  }

  // 6. Сохраняем вопрос и ответ. Ответ на 1 мс позже — чтобы порядок в истории был стабильным.
  const now = Date.now();
  const { error: insertError } = await supabase.from('chat_messages').insert([
    { user_id: user.id, role: 'user', content: message, created_at: new Date(now).toISOString() },
    {
      user_id: user.id, role: 'assistant', content: answer.reply,
      tasks: answer.tasks.length ? answer.tasks : null, created_at: new Date(now + 1).toISOString(),
    },
  ]);
  if (insertError) console.error('chat insert failed', insertError.message);

  return res.status(200).json({ reply: answer.reply, tasks: answer.tasks, saved: !insertError });
}

function safeJson(text) {
  try { return JSON.parse(text); } catch { return {}; }
}
