import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import { supabase } from '../lib/supabaseClient';
import { buildUserContext } from '../lib/aiChat';
import { CHAT_MESSAGE_MAX_LENGTH, CHAT_DAILY_LIMIT, sanitizeTasks } from '../lib/aiShared';
import { createId } from '../utils/id';
import { sizeForXP } from '../lib/gameRules';
import { createItem } from '../lib/itemLogic';
import Mascot from './onboarding/Mascot';
import { useAuth } from '../context/authContext';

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
  const { leaveDemo } = useAuth();
  const { isLocal, user, userName, totalXP, tasks, goals, completions, moods, setItems } = useAppStore(
    useShallow((s) => ({
      isLocal: s.isLocal, user: s.user, userName: s.userName, totalXP: s.totalXP,
      tasks: s.tasks, goals: s.goals, completions: s.completions, moods: s.moods,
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
        name: userName, totalXP, items: [...tasks, ...goals], completions, moods,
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
    // Задание от ИИ тоже получает обычный размер, а не произвольный XP.
    const size = sizeForXP(task.xp);
    setItems('tasks', (prev) => [
      createItem(
        { title: task.title, icon: '🤖', statType: task.statType, statBonus: size.statBonus, xpReward: size.xp },
        { type: 'task', items: prev },
      ),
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
            Он работает только с аккаунтом, чтобы переписка сохранялась.
          </p>
          {user?.isDemo && supabase && (
            <>
              <div className="flex flex-wrap gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => leaveDemo('signup')}
                  className="px-4 py-2.5 rounded-xl bg-purple-600 text-white text-sm font-semibold hover:bg-purple-700 transition-colors"
                >
                  Создать аккаунт
                </button>
                <button
                  type="button"
                  onClick={() => leaveDemo('signin')}
                  className="px-4 py-2.5 rounded-xl bg-white text-gray-700 text-sm font-semibold border border-gray-200 hover:bg-gray-50 transition-colors"
                >
                  У меня есть аккаунт
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">Задачи из демо-режима в аккаунт пока не переносятся.</p>
            </>
          )}
        </div>
      </div>
    );
  }

  // Enter отправляет (на телефоне клавиша так и подписана: «Отправить»),
  // Shift+Enter — новая строка, если нужно написать подробнее.
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  };
  // Поле растёт вместе с текстом, но не выше пяти строк.
  const autoGrow = (el) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  return (
    <div className="w-full max-w-3xl mx-auto h-full min-w-0 flex flex-col p-3 md:p-6">
      <section className="flex-1 min-h-0 flex flex-col rounded-3xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-[0_8px_32px_rgba(0,0,0,0.08)] overflow-hidden">
        {/* Шапка чата */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-gray-200/60">
          <Mascot mood="hint" className="w-10 h-10 flex-shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-gray-800 leading-tight">Наставник</h2>
            <p className="text-xs text-gray-500 truncate">{sending ? 'думает…' : 'видит твои задачи, привычки и настроение'}</p>
          </div>
          {messages.length > 0 && (
            <button type="button" onClick={clearHistory} className="text-xs font-medium text-gray-400 hover:text-red-600 px-2 py-1 rounded-lg">
              Очистить
            </button>
          )}
        </header>

        {/* Сообщения */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-4 custom-scrollbar" aria-live="polite">
          {loadingHistory && <p className="text-sm text-gray-500 text-center">Загружаю переписку…</p>}
          {!loadingHistory && messages.length === 0 && (
            <div className="flex flex-col items-center text-center px-4 pt-6">
              <Mascot mood="hi" className="w-20 h-20" />
              <p className="mt-3 text-lg font-semibold text-gray-800">Чем помочь сегодня?</p>
              <p className="mt-1 text-sm text-gray-500 max-w-sm">
                Спроси, на чём сосредоточиться, или попроси задания на день: их можно сразу добавить в список.
              </p>
            </div>
          )}
          {messages.map((m) => (
            m.role === 'user' ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-3xl rounded-br-lg px-4 py-2.5 bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white whitespace-pre-wrap break-words shadow-sm">
                  {m.content}
                </div>
              </div>
            ) : (
              <div key={m.id} className="flex items-start gap-2.5">
                <Mascot mood="hint" className="w-8 h-8 flex-shrink-0 mt-0.5" />
                <div className="min-w-0 max-w-[88%] rounded-3xl rounded-tl-lg px-4 py-2.5 bg-white text-gray-800 whitespace-pre-wrap break-words shadow-sm border border-gray-100">
                  {m.content}
                  {m.tasks?.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {m.tasks.map((t, i) => {
                        const isAdded = added.has(`${m.id}:${i}`);
                        return (
                          <li key={i} className="flex items-center gap-2 bg-purple-50/70 rounded-2xl px-3 py-2">
                            <span aria-hidden>{STAT_ICONS[t.statType]}</span>
                            <span className="flex-1 min-w-0 text-sm break-words">{t.title}</span>
                            <span className="text-xs font-semibold text-blue-600 whitespace-nowrap">+{t.xp} XP</span>
                            <button
                              type="button"
                              disabled={isAdded}
                              onClick={() => addTask(m.id, i, t)}
                              className="shrink-0 whitespace-nowrap text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-purple-600 text-white hover:bg-purple-700 disabled:bg-green-100 disabled:text-green-700"
                            >
                              {isAdded ? '✓ В списке' : '+ Добавить'}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )
          ))}
          {/* Наставник печатает: три прыгающие точки в его пузыре */}
          {sending && (
            <div className="flex items-start gap-2.5" aria-label="Наставник думает">
              <Mascot mood="hint" className="w-8 h-8 flex-shrink-0 mt-0.5" />
              <div className="rounded-3xl rounded-tl-lg px-4 py-3.5 bg-white shadow-sm border border-gray-100 flex gap-1.5">
                <span className="typing-dot" />
                <span className="typing-dot" style={{ animationDelay: '0.15s' }} />
                <span className="typing-dot" style={{ animationDelay: '0.3s' }} />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div role="alert" className="mx-4 mb-2 px-3 py-2 rounded-xl bg-red-50 text-sm text-red-600">
            <p>{error.text}</p>
            {error.detail && <p className="text-xs text-red-400 mt-0.5 break-words">{error.detail}</p>}
          </div>
        )}

        {/* Быстрые вопросы — пока поле пустое */}
        {!input && (
          <div className="flex gap-2 overflow-x-auto px-3 sm:px-5 pb-2 no-scrollbar">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => send(q)}
                className="shrink-0 whitespace-nowrap text-sm px-3.5 py-1.5 rounded-full bg-white border border-gray-200 text-gray-700 hover:bg-purple-50 hover:border-purple-200 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Поле ввода: как в мессенджерах, круглая кнопка-стрелка внутри */}
        <form
          className="px-3 sm:px-5 pb-3 sm:pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <div className="flex items-end gap-2 rounded-[26px] bg-white border border-gray-200 shadow-sm pl-4 pr-1.5 py-1.5 focus-within:border-purple-300 focus-within:ring-2 focus-within:ring-purple-200 transition">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => { setInput(e.target.value); autoGrow(e.target); }}
              onKeyDown={onKeyDown}
              maxLength={CHAT_MESSAGE_MAX_LENGTH}
              enterKeyHint="send"
              placeholder="Спроси наставника…"
              aria-label="Сообщение наставнику"
              className="flex-1 min-w-0 resize-none bg-transparent py-2 text-[15px] text-gray-800 placeholder:text-gray-400 focus:outline-none max-h-[132px]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Отправить"
              // Не уводим фокус из поля: иначе на телефоне клавиатура прячется
              // и кнопка уезжает из-под пальца.
              onMouseDown={(e) => e.preventDefault()}
              className="shrink-0 w-10 h-10 rounded-full bg-purple-600 text-white flex items-center justify-center hover:bg-purple-700 active:scale-95 transition disabled:bg-gray-200 disabled:text-gray-400"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 19V5" /><path d="M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
