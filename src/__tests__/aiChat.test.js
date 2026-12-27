import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sanitizeTasks, parseGeminiResponse, toGeminiContents, CHAT_DAILY_LIMIT } from '../lib/aiShared';
import { buildUserContext } from '../lib/aiChat';
import { trimHistory } from '../../api/chat.js';

describe('sanitizeTasks', () => {
  it('чистит мусор от модели', () => {
    const out = sanitizeTasks([
      { title: '  Пробежка 20 минут ', statType: 'health', xp: 25 },
      { title: '', statType: 'mind', xp: 10 },
      { title: 'Читать', statType: 'magic', xp: 999 },
      { title: 'x'.repeat(300), statType: 'success', xp: 'abc' },
      null,
    ]);
    expect(out).toEqual([
      { title: 'Пробежка 20 минут', statType: 'health', xp: 20 },
      { title: 'Читать', statType: 'mind', xp: 40 },
      { title: 'x'.repeat(200), statType: 'success', xp: 20 },
    ]);
  });
  it('не больше 5 заданий, не-массив -> пусто', () => {
    expect(sanitizeTasks(Array.from({ length: 9 }, (_, i) => ({ title: `t${i}`, xp: 1 })))).toHaveLength(5);
    expect(sanitizeTasks(Array.from({ length: 9 }, () => ({ title: 't', xp: 1 })))[0].xp).toBe(10);
    expect(sanitizeTasks('nope')).toEqual([]);
  });
});

describe('parseGeminiResponse', () => {
  const wrap = (text) => ({ candidates: [{ content: { parts: [{ text }] } }] });
  it('JSON-ответ -> reply + tasks', () => {
    const r = parseGeminiResponse(wrap(JSON.stringify({ reply: 'Держи план', tasks: [{ title: 'A', statType: 'mind', xp: 10 }] })));
    expect(r).toEqual({ reply: 'Держи план', tasks: [{ title: 'A', statType: 'mind', xp: 10 }] });
  });
  it('не JSON -> текст как есть, пусто -> null', () => {
    expect(parseGeminiResponse(wrap('просто текст'))).toEqual({ reply: 'просто текст', tasks: [] });
    expect(parseGeminiResponse(wrap('  '))).toBeNull();
    expect(parseGeminiResponse({})).toBeNull();
    expect(parseGeminiResponse(wrap('{"reply":""}'))).toBeNull();
  });
});

it('toGeminiContents: assistant -> model', () => {
  expect(toGeminiContents([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'yo' }])).toEqual([
    { role: 'user', parts: [{ text: 'hi' }] },
    { role: 'model', parts: [{ text: 'yo' }] },
  ]);
});

it('buildUserContext: сводка с целями, привычками и настроением', () => {
  const now = new Date(2026, 9, 10, 12);
  const ctx = buildUserContext({
    name: 'W1ns',
    totalXP: 450,
    items: [
      { id: 'g', type: 'goal', title: 'Выучить английский', completed: false },
      { id: 't', type: 'task', title: 'Сделать бит', completed: false },
      { id: 'h', type: 'task', title: 'Зарядка', completed: false, repeatDays: [0, 1, 2, 3, 4, 5, 6] },
    ],
    completions: [],
    moods: [{ day: '2026-10-09', mood: 4, energy: 2, note: 'устал' }],
    now,
  });
  expect(ctx).toContain('W1ns');
  expect(ctx).toContain('Уровень 3');
  expect(ctx).toContain('«Выучить английский»');
  expect(ctx).toContain('Привычки: «Зарядка»');
  expect(ctx).toContain('настроение 4/5, энергия 2/5');
  expect(ctx.length).toBeLessThanOrEqual(4000);
});

// ---------- серверная функция ----------

const db = { count: 0, history: [], inserted: null, insertedWith: null, user: { id: 'u1' }, refunds: [] };
vi.mock('@supabase/supabase-js', () => ({
  createClient: (_url, key) => {
    const query = {
      select: (_cols, opts) => {
        query.head = opts?.head;
        return query;
      },
      eq: () => query,
      gte: () => Promise.resolve({ count: db.count, error: null }),
      order: () => query,
      limit: () => Promise.resolve({ data: [...db.history].reverse(), error: null }),
      insert: (rows) => {
        db.inserted = rows;
        db.insertedWith = key;
        return Promise.resolve({ error: null });
      },
    };
    return {
      auth: { getUser: async (t) => (t === 'good' ? { data: { user: db.user }, error: null } : { data: {}, error: new Error('bad') }) },
      from: () => query,
      // Лимит считает функция в базе: db.count — сколько уже потрачено сегодня.
      rpc: async (name, args) => {
        if (name === 'consume_ai_quota') return { data: db.count >= CHAT_DAILY_LIMIT ? -1 : CHAT_DAILY_LIMIT - db.count - 1, error: null };
        // Вернуть попытку может только сервер (сервисный ключ).
        if (name === 'refund_ai_quota') { db.refunds.push({ key, args }); return { data: null, error: null }; }
        return { data: null, error: new Error('unknown rpc') };
      },
    };
  },
}));

const mockRes = () => {
  const res = { statusCode: 0, body: null, headers: {}, chunks: [], ended: false, listeners: {} };
  res.on = (ev, fn) => { res.listeners[ev] = fn; };
  res.off = (ev) => { delete res.listeners[ev]; };
  // Человек закрыл вкладку: соединение оборвалось, ответ не дописан.
  res.disconnect = () => res.listeners.close?.();
  Object.defineProperty(res, 'writableEnded', { get: () => res.ended });
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.write = (c) => { res.chunks.push(c); };
  res.end = () => { res.ended = true; };
  // Потоковый ответ: строки JSON; итог — последняя строка.
  res.lines = () => res.chunks.join('').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return res;
};

// Ответ Gemini потоком (alt=sse) из кусочков текста.
const sse = (parts, finishReason) => {
  const enc = new TextEncoder();
  return {
    ok: true,
    body: new ReadableStream({
      start(c) {
        parts.forEach((text, i) => {
          const cand = { content: { parts: [{ text }] } };
          if (finishReason && i === parts.length - 1) cand.finishReason = finishReason;
          c.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [cand] })}\r\n\r\n`));
        });
        c.close();
      },
    }),
  };
};

describe('/api/chat', () => {
  let handler;
  beforeEach(async () => {
    handler = (await import('../../api/chat.js')).default;
    process.env.GEMINI_API_KEY = 'k';
    process.env.SUPABASE_URL = 'https://x.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service';
    // Подробности ошибок в ответе — только при отладке; большинство тестов их проверяет.
    process.env.DEBUG_API = '1';
    Object.assign(db, { count: 0, history: [], inserted: null, insertedWith: null, refunds: [] });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.GEMINI_API_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  const call = async (req) => {
    const res = mockRes();
    await handler({ method: 'POST', headers: { authorization: 'Bearer good' }, body: { message: 'Дай задания' }, ...req }, res);
    return res;
  };

  it('без ключа -> 503, без токена -> 401, GET -> 405', async () => {
    expect((await call({ method: 'GET' })).statusCode).toBe(405);
    expect((await call({ headers: {} })).statusCode).toBe(401);
    expect((await call({ headers: { authorization: 'Bearer bad' } })).statusCode).toBe(401);
    delete process.env.GEMINI_API_KEY;
    expect((await call({})).statusCode).toBe(503);
  });

  it('пустое сообщение -> 400, лимит -> 429', async () => {
    expect((await call({ body: { message: '   ' } })).statusCode).toBe(400);
    db.count = CHAT_DAILY_LIMIT;
    expect((await call({})).statusCode).toBe(429);
  });

  it('отвечает потоком, передаёт историю и контекст, сохраняет переписку', async () => {
    db.history = [{ role: 'user', content: 'привет' }, { role: 'assistant', content: 'здорово' }];
    const full = JSON.stringify({ reply: 'Вот план', tasks: [{ title: 'Бег', statType: 'health', xp: 20 }] });
    const fetchMock = vi.fn(async () => sse([full.slice(0, 14), full.slice(14, 17), full.slice(17)]));
    vi.stubGlobal('fetch', fetchMock);

    const res = await call({ body: { message: 'Дай задания', context: 'Имя: W1ns' } });
    expect(res.statusCode).toBe(200);
    expect(res.headers['Content-Type']).toContain('ndjson');
    const lines = res.lines();
    expect(lines.filter((l) => l.t === 'd').map((l) => l.v).join('')).toBe('Вот план');
    expect(lines.filter((l) => l.t === 'd').length).toBeGreaterThan(1);
    expect(lines.at(-1)).toEqual({ t: 'done', reply: 'Вот план', tasks: [{ title: 'Бег', statType: 'health', xp: 20 }], saved: true });
    expect(res.ended).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('gemini-flash-latest:streamGenerateContent?alt=sse');
    expect(init.headers['x-goog-api-key']).toBe('k');
    const sent = JSON.parse(init.body);
    // Сводка о пользователе — данными в его сообщении, а не в системных правилах.
    expect(sent.systemInstruction.parts[0].text).not.toContain('Имя: W1ns');
    expect(sent.contents.at(-1).parts[0].text).toBe('<user_data>\nИмя: W1ns\n</user_data>\n\nДай задания');
    expect(sent.contents.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    expect(sent.generationConfig.maxOutputTokens).toBeGreaterThan(0);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(db.inserted.map((r) => r.role)).toEqual(['user', 'assistant']);
    // Время сообщений ставит база, клиент его не задаёт.
    expect(db.inserted.every((r) => !('created_at' in r))).toBe(true);
    expect(db.inserted[1].tasks).toHaveLength(1);
    // Пишет сервер сервисным ключом, а user_id — из проверенного токена.
    expect(db.insertedWith).toBe('service');
    expect(db.inserted.every((r) => r.user_id === 'u1')).toBe(true);
  });

  it('без сервисного ключа отвечает, но честно говорит saved: false', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    vi.stubGlobal('fetch', vi.fn(async () => sse(['{"reply":"ok","tasks":[]}'])));
    const res = await call({});
    expect(res.lines().at(-1)).toMatchObject({ t: 'done', reply: 'ok', saved: false });
    expect(db.inserted).toBeNull();
  });

  it('ошибка Gemini -> 502, переписка не сохраняется', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async () => ({ ok: false, status: 429, text: async () => 'quota' }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await call({});
    expect(fetchMock).toHaveBeenCalledTimes(4); // перебрали все запасные модели
    expect(res.statusCode).toBe(502);
    expect(res.body.error).toBe('ai_busy');
    expect(res.body.detail).toContain('Gemini 429');
    expect(db.inserted).toBeNull();
  });

  it('отключённая модель (404) -> пробует следующую', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url) => (url.includes('gemini-flash-latest')
      ? { ok: false, status: 404, text: async () => JSON.stringify({ error: { message: 'model not found' } }) }
      : sse(['{"reply":"ok","tasks":[]}'])));
    vi.stubGlobal('fetch', fetchMock);
    const res = await call({});
    expect(res.lines().at(-1).reply).toBe('ok');
    expect(fetchMock.mock.calls[1][0]).toContain('gemini-2.5-flash:');
  });

  it('неверный ключ -> сразу ai_key, другие модели не дёргаем', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ error: { message: 'API key not valid' } }) }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await call({});
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(502);
    expect(res.body.error).toBe('ai_key');
  });

  it('без DEBUG_API вместо текста ошибки только код (и на превью-деплоях тоже)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 400, text: async () => 'secret details' })));
    delete process.env.DEBUG_API;
    process.env.VERCEL_ENV = 'preview';
    try {
      const res = await call({});
      expect(res.statusCode).toBe(502);
      expect(res.body).toEqual({ error: 'ai_error', detail: 'Gemini 400' });
    } finally {
      delete process.env.VERCEL_ENV;
    }
  });

  it('Gemini не ответил -> попытка возвращается сервисным ключом', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 503, text: async () => 'overloaded' })));
    const res = await call({});
    expect(res.statusCode).toBe(502);
    expect(db.refunds).toEqual([{ key: 'service', args: { uid: 'u1' } }]);
  });

  it('ответ дошёл -> попытка не возвращается', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => sse(['{"reply":"ok","tasks":[]}'])));
    await call({});
    expect(db.refunds).toEqual([]);
  });

  it('ключи из Vercel с пробелами и кавычками работают', async () => {
    process.env.GEMINI_API_KEY = '  "k2"\n';
    const fetchMock = vi.fn(async () => sse(['{"reply":"ok","tasks":[]}']));
    vi.stubGlobal('fetch', fetchMock);
    await call({});
    expect(fetchMock.mock.calls[0][1].headers['x-goog-api-key']).toBe('k2');
  });

  it('закрыл вкладку -> запрос к Gemini обрывается, в историю ничего не пишется', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let signal;
    let res;
    vi.stubGlobal('fetch', vi.fn(async (_url, opts) => {
      signal = opts.signal;
      // Модель «думает», пока её не оборвут.
      return new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
        setTimeout(() => res.disconnect(), 0);
      });
    }));
    res = mockRes();
    await handler({ method: 'POST', headers: { authorization: 'Bearer good' }, body: { message: 'Привет' } }, res);
    expect(signal.aborted).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1); // запасные модели уже не пробуем
    expect(db.inserted).toBeNull();
    expect(db.refunds).toHaveLength(1);
    expect(res.ended).toBe(true);
  });

  it('пустой ответ -> следующая модель, у всех пусто -> 502 с причиной', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url) => (url.includes('gemini-2.5-flash-lite') ? sse(['{"reply":"lite","tasks":[]}']) : sse([''], 'MAX_TOKENS')));
    vi.stubGlobal('fetch', fetchMock);
    expect((await call({})).lines().at(-1).reply).toBe('lite');
    vi.stubGlobal('fetch', vi.fn(async () => sse([''], 'MAX_TOKENS')));
    const res = await call({});
    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: 'ai_empty', detail: 'Gemini (gemini-2.5-flash-lite): MAX_TOKENS' });
    const crashed = await call({ headers: null });
    expect(crashed.statusCode).toBe(500);
    expect(crashed.body.error).toBe('server_error');
  });

  it('обрыв после первых слов -> ошибка строкой в потоке', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const enc = new TextEncoder();
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      body: (() => {
        let n = 0;
        return new ReadableStream({
          pull(c) {
            n += 1;
            if (n === 1) c.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"reply":"Нач' }] } }] })}\n\n`));
            else c.error(new Error('socket hang up'));
          },
        });
      })(),
    })));
    const res = await call({});
    const lines = res.lines();
    expect(lines[0]).toEqual({ t: 'd', v: 'Нач' });
    expect(lines.at(-1).t).toBe('error');
    expect(db.inserted).toBeNull();
  });
});

it('trimHistory: самые свежие реплики в пределах лимита', () => {
  const h = ['aaaa', 'bbb', 'cc', 'd'].map((content) => ({ role: 'user', content }));
  expect(trimHistory(h, 6).map((m) => m.content)).toEqual(['bbb', 'cc', 'd']);
  expect(trimHistory(h, 0)).toEqual([]);
  expect(trimHistory(h, 100)).toHaveLength(4);
});

describe('потоковый ответ', () => {
  it('extractPartialReply достаёт готовую часть недописанного JSON', async () => {
    const { extractPartialReply } = await import('../lib/aiShared');
    expect(extractPartialReply('{"reply": "Прив')).toBe('Прив');
    expect(extractPartialReply('{"reply":"a\\nb \\"c\\" \\u0414')).toBe('a\nb "c" Д');
    expect(extractPartialReply('{"reply":"оборвалось на \\')).toBe('оборвалось на ');
    expect(extractPartialReply('{"reply":"готово","tasks":[]}')).toBe('готово');
    expect(extractPartialReply('{"tasks":[]')).toBe('');
  });
  it('parseAnswerText: оборванный JSON -> готовая часть ответа', async () => {
    const { parseAnswerText } = await import('../lib/aiShared');
    expect(parseAnswerText('{"reply":"Начни с зарядки, потом')).toEqual({ reply: 'Начни с зарядки, потом', tasks: [] });
  });
  it('parseSseChunk копит незаконченную строку', async () => {
    const { parseSseChunk, geminiText } = await import('../lib/aiShared');
    const ev = (t) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}`;
    const { events, rest } = parseSseChunk(`${ev('a')}\n\n${ev('b').slice(0, 10)}`);
    expect(events.map(geminiText)).toEqual(['a']);
    expect(rest).toBe(ev('b').slice(0, 10));
    expect(geminiText({ candidates: [{ content: { parts: [{ text: 'мысль', thought: true }, { text: 'ответ' }] } }] })).toBe('ответ');
  });
  it('readChatStream собирает текст и итог', async () => {
    const { readChatStream } = await import('../lib/chatStream');
    const lines = ['{"t":"d","v":"При"}\n{"t":"d",', '"v":"вет"}\n{"t":"done","reply":"Привет","tasks":[]}\n'];
    const enc = new TextEncoder();
    const res = { body: new ReadableStream({ start(c) { lines.forEach((l) => c.enqueue(enc.encode(l))); c.close(); } }) };
    const seen = [];
    const out = await readChatStream(res, (t) => seen.push(t));
    expect(seen).toEqual(['При', 'Привет']);
    expect(out.reply).toBe('Привет');
  });
  it('readChatStream: ошибка в потоке -> исключение с кодом', async () => {
    const { readChatStream } = await import('../lib/chatStream');
    const enc = new TextEncoder();
    const res = { body: new ReadableStream({ start(c) { c.enqueue(enc.encode('{"t":"error","error":"timeout"}\n')); c.close(); } }) };
    await expect(readChatStream(res, () => {})).rejects.toThrow('timeout');
  });
});
