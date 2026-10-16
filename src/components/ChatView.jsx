import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import { supabase } from '../lib/supabaseClient';
import { buildUserContext } from '../lib/aiChat';
import { CHAT_MESSAGE_MAX_LENGTH, CHAT_DAILY_LIMIT, sanitizeTasks } from '../lib/aiShared';
import { createId } from '../utils/id';
import { sizeForXP } from '../lib/gameRules';

const QUICK_PROMPTS = ['Дай задания на сегодня', 'Что у меня проседает?', 'Разбери мою неделю'];

const STAT_ICONS = { health: '❤️', strength: '💪', mind: '🧠', success: '🌟' };

const ERROR_TEXT = {
  not_configured: 'ИИ ещё не подключён: владельцу нужно добавить ключ Gemini в настройки Vercel.',
  unauthorized: 'Сессия устарела. Выйди и войди в аккаунт снова.',
  daily_limit: `На сегодня лимит (${CHAT_DAILY_LIMIT} сообщений) исчерпан. Возвращайся завтра.`,
  ai_busy: 'Все модели Gemini сейчас перегружены. Попробуй через минуту.',
  bad_message: 'Сообщение пустое или слишком длинное.',
  timeout: 'ИИ думал слишком долго, сервер оборвал запрос. Попробуй ещё раз.',
};
const errorText = (code) => ERROR_TEXT[code] || 'Не получилось получить ответ. Попробуй ещё раз.';

const cardStyle = { background: 'rgba(255, 255, 255, 0.7)' };

export default function ChatView() {
  const { isLocal, user, userName, totalXP, tasks, goals, plans, completions, moods, setItems } = useAppStore(
    useShallow((s) => ({
      isLocal: s.isLocal, user: s.user, userName: s.userName, totalXP: s.totalXP,
      tasks: s.tasks, goals: s.goals, plans: s.plans, completions: s.completions, moods: s.moods,
      setItems: s.setItems,
    })),
  );

  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [added, setAdded] = useState(() => new Set()); // «id сообщения:номер задания»
  const bottomRef = useRef(null);

  const canChat = Boolean(supabase) && !isLocal;

  // История из базы (RLS отдаёт только свои сообщения).
  useEffect(() => {
    if (!canChat) return undefined;
    let cancelled = false;
    supabase
      .from('chat_messages')
      .select('id, role, content, tasks, created_at')
      .order('created_at', { ascending: true })
      .limit(200)
      .then(({ data, error: loadError }) => {
        if (cancelled) return;
        if (loadError) setError({ text: 'Не удалось загрузить историю чата.', detail: loadError.message });
        else setMessages((data || []).map((m) => ({ ...m, tasks: sanitizeTasks(m.tasks) })));
        setLoadingHistory(false);
      });
    return () => { cancelled = true; };
  }, [canChat, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  const send = async (text) => {
    const message = text.trim();
    if (!message || sending) return;
    setError(null);
    setSending(true);
    setInput('');
    const tempId = createId();
    setMessages((prev) => [...prev, { id: tempId, role: 'user', content: message, tasks: [] }]);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const context = buildUserContext({
        name: userName, totalXP, items: [...tasks, ...goals, ...plans], completions, moods,
      });
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message, context }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = data.error || (res.status === 504 ? 'timeout' : 'ai_error');
        throw Object.assign(new Error(code), { detail: data.detail || `HTTP ${res.status}` });
      }
      setMessages((prev) => [
        ...prev,
        { id: createId(), role: 'assistant', content: data.reply, tasks: sanitizeTasks(data.tasks) },
      ]);
    } catch (err) {
      // Вопрос не сохранился — убираем его и возвращаем текст в поле ввода.
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(message);
      // Техническая причина мелким шрифтом: по ней видно, что именно сломалось.
      setError({ text: errorText(err.message), detail: err.detail });
    } finally {
      setSending(false);
    }
  };

  const addTask = (messageId, index, task) => {
    setItems('tasks', (prev) => [
      {
        id: createId(),
        title: task.title,
        completed: false,
        icon: '🤖',
        folder: null,
        order: Math.min(0, ...prev.map((i) => i.order || 0)) - 1,
        type: 'task',
        createdAt: new Date().toISOString(),
        completedAt: null,
        statType: task.statType,
        // Задание от ИИ тоже получает обычный размер, а не произвольный XP.
        statBonus: sizeForXP(task.xp).statBonus,
        xpReward: sizeForXP(task.xp).xp,
        repeatDays: null,
        subtasks: [],
      },
      ...prev,
    ]);
    setAdded((prev) => new Set(prev).add(`${messageId}:${index}`));
  };

  const clearHistory = async () => {
    if (!window.confirm('Удалить всю переписку с наставником?')) return;
    const { error: delError } = await supabase.from('chat_messages').delete().eq('user_id', user.id);
    if (delError) setError({ text: 'Не удалось очистить историю.', detail: delError.message });
    else setMessages([]);
  };

  if (!canChat) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">ИИ-наставник</h2>
        <div className="p-5 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)]" style={cardStyle}>
          <p className="text-gray-700">
            Наставник смотрит на твои задачи, привычки и настроение и подсказывает, что делать сегодня.
            Он работает только с аккаунтом: войди через почту, чтобы переписка сохранялась.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto h-full min-w-0 flex flex-col p-4 md:p-6 gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">ИИ-наставник</h2>
        {messages.length > 0 && (
          <button type="button" onClick={clearHistory} className="text-sm text-gray-500 hover:text-red-600">
            Очистить
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1" aria-live="polite">
        {loadingHistory && <p className="text-sm text-gray-500">Загружаю переписку…</p>}
        {!loadingHistory && messages.length === 0 && (
          <div className="p-4 rounded-2xl border border-white/80" style={cardStyle}>
            <p className="text-gray-700">
              Привет! Я вижу твои задачи, привычки, характеристики и настроение. Спроси, на чём сосредоточиться,
              или попроси задания на день: их можно сразу добавить в список.
            </p>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 whitespace-pre-wrap break-words ${
                m.role === 'user' ? 'bg-purple-600 text-white' : 'text-gray-800 border border-white/80'
              }`}
              style={m.role === 'user' ? undefined : cardStyle}
            >
              {m.content}
              {m.tasks?.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {m.tasks.map((t, i) => {
                    const isAdded = added.has(`${m.id}:${i}`);
                    return (
                      <li key={i} className="flex items-center gap-2 bg-white/80 rounded-xl px-3 py-2">
                        <span aria-hidden>{STAT_ICONS[t.statType]}</span>
                        <span className="flex-1 min-w-0 text-sm break-words">{t.title}</span>
                        <span className="text-xs text-gray-500 whitespace-nowrap">+{t.xp} XP</span>
                        <button
                          type="button"
                          disabled={isAdded}
                          onClick={() => addTask(m.id, i, t)}
                          className="shrink-0 whitespace-nowrap text-xs font-semibold px-2 py-1 rounded-lg bg-purple-100 text-purple-700 hover:bg-purple-200 disabled:bg-green-100 disabled:text-green-700"
                        >
                          {isAdded ? '✓ В списке' : '➕ Добавить'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ))}
        {sending && <p className="text-sm text-gray-500">Наставник думает…</p>}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div role="alert" className="text-sm text-red-600">
          <p>{error.text}</p>
          {error.detail && <p className="text-xs text-gray-500 mt-0.5 break-words">{error.detail}</p>}
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1 -mb-1">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => send(q)}
            className="shrink-0 whitespace-nowrap text-sm px-3 py-1.5 rounded-full bg-white/80 border border-white text-gray-700 hover:bg-purple-50 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={CHAT_MESSAGE_MAX_LENGTH}
          placeholder="Напиши наставнику…"
          aria-label="Сообщение наставнику"
          className="flex-1 min-w-0 rounded-xl px-4 py-2.5 bg-white/90 border border-white focus:outline-none focus:ring-2 focus:ring-purple-300"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="shrink-0 px-4 py-2.5 rounded-xl bg-purple-600 text-white font-semibold disabled:opacity-50"
        >
          Отправить
        </button>
      </form>
    </div>
  );
}
