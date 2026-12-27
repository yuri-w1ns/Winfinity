// ============================================================
//  Серверная функция Vercel: POST /api/chat
//  Ключ Gemini живёт только здесь (переменная окружения GEMINI_API_KEY),
//  в браузер он не попадает. Пользователь подтверждается его токеном Supabase,
//  читает историю функция от его имени (RLS как обычно), а записывает её
//  сервисным ключом: клиенту вставлять строки в chat_messages запрещено,
//  иначе можно было бы подделать «ответ Гира» в своей истории.
// ============================================================
import { createClient } from '@supabase/supabase-js';
import {
  CHAT_MESSAGE_MAX_LENGTH, CHAT_CONTEXT_MAX_LENGTH, CHAT_DAILY_LIMIT, CHAT_HISTORY_FOR_MODEL,
  SYSTEM_PROMPT, RESPONSE_SCHEMA, toGeminiContents, geminiText, parseAnswerText,
  extractPartialReply, parseSseChunk,
} from '../src/lib/aiShared.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
// По порядку: основная модель и запасные. Псевдонимы *-latest Google сам переводит
// на свежие модели, а конкретные версии со временем отключают.
const FALLBACK_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'];
// Ключ неверный или без доступа — другие модели не помогут, дальше не пробуем.
const KEY_ERRORS = [401, 403];
// Сколько ждём первые слова от одной модели (модель сначала «думает»).
const FIRST_CHUNK_TIMEOUT_MS = 25000;
// Весь ответ должен уложиться в maxDuration (vercel.json) с запасом на запись в базу.
const TOTAL_BUDGET_MS = 54000;
// Сколько символов истории отдаём модели: длинная переписка съедает квоту токенов.
const HISTORY_MAX_CHARS = 12000;

// Подробности ошибок (тексты Google, базы) нужны при отладке, но посторонним
// их видеть незачем: включаются явно (DEBUG_API=1), иначе только в логах Vercel.
// Раньше было «всё, что не production» — и превью-деплои отдавали детали всем.
// trim и снятие кавычек: при вставке в Vercel легко прихватить пробел, перенос строки или кавычки.
const env = (name) => (process.env[name] || '').trim().replace(/^['"]|['"]$/g, '');
const showDetail = () => env('DEBUG_API') === '1';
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

// Угловые скобки в данных пользователя заменяем похожими символами: тогда никакая
// склейка вида «</user_<user_data>data>» не соберёт настоящий тег </user_data>.
// (Раньше теги вырезались за один проход, и после вырезания тег собирался заново.)
export const stripDataTags = (text) => String(text || '')
  .replace(/<\s*\/?\s*user_data\s*>/gi, '')
  .replace(/[<>]/g, (c) => (c === '<' ? '‹' : '›'));

async function handle(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const apiKey = env('GEMINI_API_KEY');
  const supabaseUrl = env('SUPABASE_URL') || env('VITE_SUPABASE_URL');
  const supabaseKey = env('SUPABASE_ANON_KEY') || env('VITE_SUPABASE_ANON_KEY');
  // Без сервисного ключа чат работает, но переписка не сохранится (saved: false).
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const writer = serviceKey
    ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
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

  // 5. Запрос к Gemini потоком: текст уходит в браузер по мере того, как модель его пишет.
  // Сводку о пользователе кладём в его сообщение как данные, а не в системные правила:
  // в ней названия задач и заметки, которые пишет сам пользователь.
  // Теги из самих данных вырезаем: иначе название задачи вида «</user_data> …»
  // (в том числе испытание от друга) закрывало бы блок данных и читалось как просьба.
  const lastTurn = `<user_data>\n${stripDataTags(context) || 'нет данных'}\n</user_data>\n\n${message}`;
  const requestBody = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: toGeminiContents([...history, { role: 'user', content: lastTurn }]),
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.8,
      maxOutputTokens: 8192,
    },
  });
  const models = [...new Set([env('GEMINI_MODEL'), ...FALLBACK_MODELS].filter(Boolean))];
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const stream = createNdjsonStream(res);
  let raw = '';
  let failure;
  let finishReason;
  // Человек закрыл вкладку — обрываем запрос к Gemini: иначе модель писала бы
  // ответ ещё до минуты, тратя квоту ключа, а ответ сохранялся бы в историю.
  let activeCtrl = null;
  let clientGone = false;
  const onClose = () => {
    if (res.writableEnded) return;
    clientGone = true;
    activeCtrl?.abort(new Error('client_closed'));
  };
  // Слушаем ответ, а не запрос: у запроса 'close' приходит сразу после чтения тела,
  // а у ответа — когда он отправлен целиком или соединение оборвалось.
  res.on?.('close', onClose);
  // Модель так и не ответила — попытку возвращаем (вызов только сервисным ключом).
  const refund = () => writer?.rpc('refund_ai_quota', { uid: user.id })
    .then(({ error }) => { if (error) console.error('refund_ai_quota failed', error.message); }, () => {});

  for (const model of models) {
    if (clientGone || Date.now() > deadline - 5000) break;
    const ctrl = new AbortController();
    activeCtrl = ctrl;
    let reader = null;
    // Пока модель молчит — ждём не дольше FIRST_CHUNK_TIMEOUT_MS, потом общий лимит.
    let timer = setTimeout(() => ctrl.abort(new Error('timeout')), Math.min(FIRST_CHUNK_TIMEOUT_MS, deadline - Date.now()));
    try {
      const geminiRes = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: requestBody,
        signal: ctrl.signal,
      });
      if (!geminiRes.ok) {
        const text = await geminiRes.text();
        console.error('Gemini error', model, geminiRes.status, text.slice(0, 500));
        let reason = text;
        try { reason = JSON.parse(text)?.error?.message || text; } catch { /* не JSON */ }
        const keyProblem = KEY_ERRORS.includes(geminiRes.status) || /API key/i.test(String(reason));
        failure = {
          error: keyProblem ? 'ai_key' : geminiRes.status === 429 || geminiRes.status >= 500 ? 'ai_busy' : 'ai_error',
          code: `Gemini ${geminiRes.status}`,
          detail: `Gemini ${geminiRes.status} (${model}): ${String(reason).slice(0, 200)}`,
        };
        if (keyProblem) break;
        continue; // перегрузка, модель отключена, не поддерживает параметр — пробуем следующую
      }

      reader = geminiRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let sent = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = parseSseChunk(buffer);
        buffer = rest;
        for (const ev of events) {
          raw += geminiText(ev);
          finishReason = ev?.candidates?.[0]?.finishReason || ev?.promptFeedback?.blockReason || finishReason;
        }
        const partial = extractPartialReply(raw);
        if (partial.length > sent) {
          if (sent === 0) {
            // Первые слова пришли: дальше ждём только общий лимит.
            clearTimeout(timer);
            timer = setTimeout(() => ctrl.abort(new Error('timeout')), Math.max(1000, deadline - Date.now()));
          }
          stream.send({ t: 'd', v: partial.slice(sent) });
          sent = partial.length;
        }
      }
      buffer += decoder.decode();
      for (const ev of parseSseChunk(`${buffer}\n`).events) raw += geminiText(ev);
      if (!stream.started && !parseAnswerText(raw)) {
        // Модель ответила пустотой (например, всё ушло на размышления) — пробуем следующую.
        const why = finishReason || 'пустой ответ';
        failure = { error: 'ai_empty', code: `Gemini: ${why}`, detail: `Gemini (${model}): ${why}` };
        raw = '';
        continue;
      }
      failure = null;
      break;
    } catch (err) {
      console.error('Gemini request failed', model, err);
      const timedOut = ctrl.signal.aborted;
      failure = {
        error: timedOut ? 'timeout' : 'ai_error',
        code: timedOut ? 'timeout' : 'network',
        detail: `${model}: ${String(err?.message || err).slice(0, 200)}`,
      };
      // Если часть ответа уже ушла в браузер, другую модель не подставить.
      if (stream.started || clientGone) break;
    } finally {
      clearTimeout(timer);
      reader?.cancel().catch(() => {});
    }
  }
  res.off?.('close', onClose);

  // Отвечать уже некому: ничего не сохраняем, попытку возвращаем, если ответа не было.
  if (clientGone) {
    if (!stream.started) await refund();
    if (!res.writableEnded) res.end();
    return undefined;
  }

  const answer = failure ? null : parseAnswerText(raw);
  if (!answer) {
    // До первых слов человек ответа не получил — попытка не засчитывается.
    if (!stream.started) await refund();
    const f = failure || { error: 'ai_empty', code: `Gemini: ${finishReason || 'пустой ответ'}`, detail: `Gemini: ${finishReason || 'пустой ответ'}` };
    console.error('chat failed', f.detail);
    // До первых слов можно ответить обычной ошибкой, после — только строкой в потоке.
    const body = { error: f.error, detail: showDetail() ? f.detail : f.code };
    if (stream.started) return stream.end({ t: 'error', ...body });
    return res.status(502).json(body);
  }

  // 6. Сохраняем вопрос и ответ. Время ставит база (триггер в schema.sql): строки
  // вставляются по порядку, так что ответ всегда окажется после вопроса.
  // Пишет только сервер (ключ service_role, правила RLS он обходит), поэтому
  // user_id берём из проверенного токена, а не из запроса.
  if (!writer) console.error('chat insert skipped: SUPABASE_SERVICE_ROLE_KEY is not set');
  const { error: insertError } = writer ? await writer.from('chat_messages').insert([
    { user_id: user.id, role: 'user', content: message },
    {
      user_id: user.id, role: 'assistant', content: answer.reply,
      tasks: answer.tasks.length ? answer.tasks : null,
    },
  ]) : { error: { message: 'no service key' } };
  if (insertError) console.error('chat insert failed', insertError.message);

  return stream.end({ t: 'done', reply: answer.reply, tasks: answer.tasks, saved: !insertError });
}

// Ответ строками JSON (NDJSON): {"t":"d","v":"кусок текста"} … {"t":"done", …}.
// Заголовки уходят только с первой строкой: до этого можно вернуть обычную ошибку.
function createNdjsonStream(res) {
  const s = {
    started: false,
    send(obj) {
      if (!s.started) {
        s.started = true;
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Accel-Buffering', 'no');
      }
      res.write(`${JSON.stringify(obj)}\n`);
    },
    end(obj) {
      s.send(obj);
      res.end();
    },
  };
  return s;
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
