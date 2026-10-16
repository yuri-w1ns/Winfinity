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

const db = { count: 0, history: [], inserted: null, user: { id: 'u1' } };
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => {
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
        return Promise.resolve({ error: null });
      },
    };
    return {
      auth: { getUser: async (t) => (t === 'good' ? { data: { user: db.user }, error: null } : { data: {}, error: new Error('bad') }) },
      from: () => query,
      // Лимит считает функция в базе: db.count — сколько уже потрачено сегодня.
      rpc: async (name) => (name === 'consume_ai_quota'
        ? { data: db.count >= CHAT_DAILY_LIMIT ? -1 : CHAT_DAILY_LIMIT - db.count - 1, error: null }
        : { data: null, error: new Error('unknown rpc') }),
    };
  },
}));

const mockRes = () => {
  const res = { statusCode: 0, body: null, headers: {} };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  return res;
};

describe('/api/chat', () => {
  let handler;
  beforeEach(async () => {
    handler = (await import('../../api/chat.js')).default;
    process.env.GEMINI_API_KEY = 'k';
    process.env.SUPABASE_URL = 'https://x.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon';
    Object.assign(db, { count: 0, history: [], inserted: null });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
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

  it('отвечает, передаёт историю и контекст, сохраняет переписку', async () => {
    db.history = [{ role: 'user', content: 'привет' }, { role: 'assistant', content: 'здорово' }];
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'Вот план', tasks: [{ title: 'Бег', statType: 'health', xp: 20 }] }) }] } }],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await call({ body: { message: 'Дай задания', context: 'Имя: W1ns' } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ reply: 'Вот план', tasks: [{ title: 'Бег', statType: 'health', xp: 20 }], saved: true });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('gemini-flash-latest:generateContent');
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
  });

  it('ошибка Gemini -> 502, переписка не сохраняется', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async () => ({ ok: false, status: 429, text: async () => 'quota' }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await call({});
    expect(fetchMock).toHaveBeenCalledTimes(3); // перебрали все запасные модели
    expect(res.statusCode).toBe(502);
    expect(res.body.error).toBe('ai_busy');
    expect(res.body.detail).toBe('Gemini 429: quota');
    expect(db.inserted).toBeNull();
  });

  it('на проде подробности ошибки не отдаются', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 400, text: async () => 'secret details' })));
    process.env.VERCEL_ENV = 'production';
    try {
      const res = await call({});
      expect(res.statusCode).toBe(502);
      expect(res.body).toEqual({ error: 'ai_error' });
    } finally {
      delete process.env.VERCEL_ENV;
    }
  });

  it('перегрузка основной модели -> отвечает запасная', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url) => (url.includes('gemini-flash-latest')
      ? { ok: false, status: 503, text: async () => JSON.stringify({ error: { message: 'high demand' } }) }
      : { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"reply":"ok","tasks":[]}' }] } }] }) }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await call({});
    expect(res.statusCode).toBe(200);
    expect(res.body.reply).toBe('ok');
    expect(fetchMock.mock.calls[1][0]).toContain('gemini-2.5-flash:generateContent');
  });

  it('пустой ответ -> 502 с причиной, падение -> 500', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [] } }] }) })));
    const res = await call({});
    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({ error: 'ai_empty', detail: 'Gemini: MAX_TOKENS' });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => { throw new Error('bad json'); } })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await call({})).body.detail).toBe('bad json');
    const crashed = await call({ headers: null });
    expect(crashed.statusCode).toBe(500);
    expect(crashed.body.error).toBe('server_error');
  });
});

it('trimHistory: самые свежие реплики в пределах лимита', () => {
  const h = ['aaaa', 'bbb', 'cc', 'd'].map((content) => ({ role: 'user', content }));
  expect(trimHistory(h, 6).map((m) => m.content)).toEqual(['bbb', 'cc', 'd']);
  expect(trimHistory(h, 0)).toEqual([]);
  expect(trimHistory(h, 100)).toHaveLength(4);
});
