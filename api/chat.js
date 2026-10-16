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
// Сколько ждём одну модель. Три попытки должны уложиться в maxDuration (vercel.json).
const GEMINI_TIMEOUT_MS = 15000;
// Сколько символов истории отдаём модели: длинная переписка съедает квоту токенов.
const HISTORY_MAX_CHARS = 12000;

// Подробности ошибок (тексты Google, базы) нужны при отладке, но на проде
// посторонним их видеть незачем: там они остаются только в логах Vercel.
const showDetail = () => process.env.VERCEL_ENV !== 'production';
function fail(res, status, error, detail, extra) {
  const body = { error, ...extra };
  if (detail && showDetail()) body.detail = String(detail).slice(0, 200);
  return res.status(status).json(body);
}

export default async function handler(req, res) {
  try {
    return await handle(req, res);
  } catch (err) {
    console.error('chat handler crashed', err);
    return fail(res, 500, 'server_error', err?.message || err);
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
  if (quotaError) return fail(res, 500, 'db_error', quotaError.message);
  if (left < 0) return fail(res, 429, 'daily_limit', null, { limit: CHAT_DAILY_LIMIT });

  // 4. Последние реплики — чтобы модель помнила, о чём шла речь.
  const { data: recent, error: historyError } = await supabase
    .from('chat_messages')
    .select('role, content')
    .order('created_at', { ascending: false })
    .limit(CHAT_HISTORY_FOR_MODEL);
  if (historyError) return fail(res, 500, 'db_error', historyError.message);
  const history = trimHistory((recent || []).reverse(), HISTORY_MAX_CHARS);

  // 5. Запрос к Gemini. Если модель перегружена (503/429/500), пробуем следующую из списка.
  // Сводку о пользователе кладём в его сообщение как данные, а не в системные правила:
  // в ней названия задач и заметки, которые пишет сам пользователь.
  const lastTurn = `<user_data>\n${context || 'нет данных'}\n</user_data>\n\n${message}`;
  const requestBody = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: toGeminiContents([...history, { role: 'user', content: lastTurn }]),
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.8,
      maxOutputTokens: 4096,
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
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      });
      if (!geminiRes.ok) {
        const text = await geminiRes.text();
        console.error('Gemini error', model, geminiRes.status, text.slice(0, 500));
        // Текст ошибки Google (без ключа) помогает понять, что сломалось; на проде он только в логах.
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
  if (failure) return fail(res, 502, failure.error, failure.detail);
  if (!answer) {
    const why = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || 'пустой ответ';
    return fail(res, 502, 'ai_empty', `Gemini: ${why}`);
  }

  // 6. Сохраняем вопрос и ответ. Время ставит база (триггер в schema.sql): строки
  // вставляются по порядку, так что ответ всегда окажется после вопроса.
  const { error: insertError } = await supabase.from('chat_messages').insert([
    { user_id: user.id, role: 'user', content: message },
    {
      user_id: user.id, role: 'assistant', content: answer.reply,
      tasks: answer.tasks.length ? answer.tasks : null,
    },
  ]);
  if (insertError) console.error('chat insert failed', insertError.message);

  return res.status(200).json({ reply: answer.reply, tasks: answer.tasks, saved: !insertError });
}

// Оставляем самые свежие реплики, пока они влезают в лимит символов.
export function trimHistory(history, maxChars) {
  let total = 0;
  let start = history.length;
  while (start > 0 && total + history[start - 1].content.length <= maxChars) {
    start -= 1;
    total += history[start].content.length;
  }
  return history.slice(start);
}

function safeJson(text) {
  try { return JSON.parse(text); } catch { return {}; }
}
