import { useEffect, useRef, useState } from 'react';
import { useChatStore } from '../store/useChatStore';
import { greeting } from '../lib/greeting';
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
import { confirmDialog } from '../lib/dialog';
import { readChatStream } from '../lib/chatStream';
import StreamText from './chat/StreamText';

const QUICK_PROMPTS = ['Дай задания на сегодня', 'Что у меня проседает?', 'Разбери мою неделю'];

const STAT_ICONS = { health: '❤️', strength: '💪', mind: '🧠', success: '🌟' };

const ERROR_TEXT = {
  not_configured: 'ИИ-наставник сейчас недоступен. Попробуй позже.',
  unauthorized: 'Сессия устарела. Выйди и войди в аккаунт снова.',
  daily_limit: `На сегодня лимит (${CHAT_DAILY_LIMIT} сообщений) исчерпан. Возвращайся завтра.`,
  ai_busy: 'Все модели Gemini сейчас перегружены. Попробуй через минуту.',
  ai_key: 'ИИ-наставник сейчас недоступен. Попробуй позже.',
  ai_empty: 'Гир не придумал ответ. Переформулируй вопрос и попробуй ещё раз.',
  bad_message: 'Сообщение пустое или слишком длинное.',
  timeout: 'ИИ думал слишком долго, сервер оборвал запрос. Попробуй ещё раз.',
};
const errorText = (code) => ERROR_TEXT[code] || 'Не получилось получить ответ. Попробуй ещё раз.';

const cardStyle = { background: 'rgb(var(--white) / 0.7)' };

export default function ChatView() {
  const { leaveDemo } = useAuth();
  const { isLocal, user, userName, totalXP, tasks, goals, completions, moods, setItems } = useAppStore(
    useShallow((s) => ({
      isLocal: s.isLocal, user: s.user, userName: s.userName, totalXP: s.totalXP,
      tasks: s.tasks, goals: s.goals, completions: s.completions, moods: s.moods,
      setItems: s.setItems,
    })),
  );

  const { messages, loaded, added, historyOwner, sending } = useChatStore(
    useShallow((s) => ({ messages: s.messages, loaded: s.loaded, added: s.added, historyOwner: s.userId, sending: s.sending })),
  );
  const { setMessages, markAdded, setSending } = useChatStore.getState();
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const [seed] = useState(Math.random); // фраза выбирается один раз на заход в чат
  const hello = greeting(new Date(), userName || '', seed);
  const bottomRef = useRef(null);
  const scrollerRef = useRef(null);
  const contentRef = useRef(null);

  const canChat = Boolean(supabase) && !isLocal;
  const loadingHistory = !loaded || historyOwner !== user?.id;

  // История из базы (RLS отдаёт только свои сообщения). Грузим один раз на аккаунт:
  // дальше она живёт в useChatStore и переживает переходы между вкладками.
  useEffect(() => {
    if (!canChat || !user?.id) return;
    const chat = useChatStore.getState();
    if (chat.userId === user.id) return;
    chat.startLoading(user.id);
    supabase
      .from('chat_messages')
      .select('id, role, content, tasks, created_at')
      .order('created_at', { ascending: true })
      .limit(200)
      .then(({ data, error: loadError }) => {
        if (useChatStore.getState().userId !== user.id) return;
        if (loadError) {
          setError({ text: 'Не удалось загрузить историю чата.', detail: loadError.message });
        }
        useChatStore.getState().setLoaded((data || []).map((m) => ({ ...m, tasks: sanitizeTasks(m.tasks) })));
      })
      // Обрыв сети: без этого экран вечно висел на «Загружаю переписку…».
      .catch((err) => {
        if (useChatStore.getState().userId !== user.id) return;
        setError({ text: 'Не удалось загрузить историю чата. Проверь интернет.', detail: err?.message });
        useChatStore.getState().setLoaded([]);
      });
  }, [canChat, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  // Пока Гир печатает, лента сама едет вниз — если ты не пролистал её вверх почитать.
  const hasMessages = messages.length > 0;
  useEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      if (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 160) scroller.scrollTop = scroller.scrollHeight;
    });
    ro.observe(content);
    return () => ro.disconnect();
  }, [hasMessages]);

  const send = async (text) => {
    const message = text.trim();
    if (!message || useChatStore.getState().sending) return;
    setError(null);
    setSending(true);
    setInput('');
    const tempId = createId();
    let replyId = null;
    // Пока шёл ответ, человек мог выйти из аккаунта: чужой ответ в новую переписку не пишем.
    const owner = useChatStore.getState().userId;
    const setOwnMessages = (update) => {
      if (useChatStore.getState().userId === owner) useChatStore.getState().setMessages(update);
    };
    setOwnMessages((prev) => [...prev, { id: tempId, role: 'user', content: message, tasks: [] }]);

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
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const code = data.error || (res.status === 504 ? 'timeout' : 'ai_error');
        throw Object.assign(new Error(code), { detail: data.detail || `HTTP ${res.status}` });
      }
      // Ответ приходит потоком: текст появляется по мере того, как Гир его пишет.
      replyId = createId();
      const isStream = (res.headers.get('content-type') || '').includes('ndjson');
      const data = isStream
        ? await readChatStream(res, (text) => {
          setOwnMessages((prev) => (prev.some((m) => m.id === replyId)
            ? prev.map((m) => (m.id === replyId ? { ...m, content: text } : m))
            : [...prev, { id: replyId, role: 'assistant', content: text, tasks: [], fresh: true, streaming: true }]));
        })
        : await res.json();
      setOwnMessages((prev) => [
        ...prev.filter((m) => m.id !== replyId),
        { id: replyId, role: 'assistant', content: data.reply, tasks: sanitizeTasks(data.tasks), fresh: true },
      ]);
      // Ответ есть, но база его не записала: честно говорим, что после перезагрузки его не будет.
      if (data.saved === false) setError({ text: 'Ответ не сохранился в истории: после перезагрузки страницы его не будет.' });
    } catch (err) {
      // Вопрос не сохранился — убираем его (и недописанный ответ) и возвращаем текст в поле ввода.
      setOwnMessages((prev) => prev.filter((m) => m.id !== tempId && m.id !== replyId));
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
    markAdded(`${messageId}:${index}`);
  };

  const clearHistory = async () => {
    const ok = await confirmDialog({
      title: 'Начать новый разговор?', message: 'Вся переписка с Гиром удалится.', confirmText: 'Начать заново', danger: true,
    });
    if (!ok) return;
    const { error: delError } = await supabase.from('chat_messages').delete().eq('user_id', user.id);
    if (delError) setError({ text: 'Не удалось очистить историю.', detail: delError.message });
    else setMessages([]);
  };

  if (!canChat) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6">
                <div className="p-5 rounded-2xl border border-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.05)]" style={cardStyle}>
          <p className="text-gray-700">
            Гир смотрит на твои задачи, привычки и настроение и подсказывает, что делать сегодня.
            Он работает только с аккаунтом, чтобы переписка сохранялась.
          </p>
          {user?.isDemo && supabase && (
            <>
              <div className="flex flex-wrap gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => leaveDemo('signup')}
                  className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors"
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
              <p className="text-xs text-gray-500 mt-2">Задачи из демо-режима можно будет перенести в аккаунт сразу после входа.</p>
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

  const empty = !loadingHistory && messages.length === 0;

  // Поле ввода с быстрыми вопросами: на пустом чате стоит по центру под приветствием,
  // в переписке прижато к низу. Как в Gemini: ни рамок, ни шапки, только разговор.
  const composer = (
    <div className="w-full">
      {error && (
        <div role="alert" className="mb-2 px-3 py-2 rounded-xl bg-red-50 text-sm text-red-600">
          <p>{error.text}</p>
          {/* Технические подробности — только при разработке, пользователю они ни к чему */}
          {import.meta.env.DEV && error.detail && <p className="text-xs text-red-400 mt-0.5 break-words">{error.detail}</p>}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <div className="flex items-end gap-2 rounded-[28px] bg-white/90 backdrop-blur-xl border border-white shadow-[0_4px_24px_rgba(0,0,0,0.08)] pl-5 pr-2 py-2 focus-within:shadow-[0_6px_28px_rgba(0,0,0,0.12)] transition-shadow">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => { setInput(e.target.value); autoGrow(e.target); }}
            onKeyDown={onKeyDown}
            maxLength={CHAT_MESSAGE_MAX_LENGTH}
            enterKeyHint="send"
            placeholder="Спроси Гира"
            aria-label="Сообщение Гиру"
            className="flex-1 min-w-0 resize-none bg-transparent py-2 text-[15px] text-gray-800 placeholder:text-gray-500 focus:outline-none max-h-[132px]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Отправить"
            // Не уводим фокус из поля: иначе на телефоне клавиатура прячется
            // и кнопка уезжает из-под пальца.
            onMouseDown={(e) => e.preventDefault()}
            className="shrink-0 w-10 h-10 rounded-full bg-brand-600 text-white flex items-center justify-center hover:bg-brand-700 active:scale-95 transition disabled:bg-gray-200 disabled:text-gray-400"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5" /><path d="M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </form>
      {!input && (
        <div className={`flex gap-2 overflow-x-auto no-scrollbar mt-3 ${empty ? 'sm:flex-wrap sm:justify-center' : ''}`}>
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => send(q)}
              className="shrink-0 whitespace-nowrap text-sm px-3.5 py-1.5 rounded-full bg-white/70 backdrop-blur text-gray-700 hover:bg-white hover:text-gray-900 transition-colors disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="relative w-full h-full min-w-0 flex flex-col">
      {messages.length > 0 && (
        <button
          type="button"
          onClick={clearHistory}
          title="Новый разговор"
          className="absolute top-2 right-3 z-10 flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 bg-white/60 hover:bg-white/90 backdrop-blur px-3 py-1.5 rounded-full transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Новый разговор
        </button>
      )}

      {empty ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 pb-10">
          <div className="w-full max-w-2xl">
            <div className="flex items-center gap-3 mb-6 sm:justify-center">
              <Mascot mood="hi" className="w-12 h-12 flex-shrink-0" />
              <h2 className="text-2xl sm:text-3xl font-semibold text-gray-800 leading-tight animate-fade-in">{hello}</h2>
            </div>
            {composer}
          </div>
        </div>
      ) : (
        <>
          <div ref={scrollerRef} className="flex-1 min-h-0 overflow-y-auto scroll-fade custom-scrollbar" aria-live="polite" aria-busy={sending}>
            <div ref={contentRef} className="max-w-2xl mx-auto px-4 pt-14 pb-4 space-y-6">
              {loadingHistory && <p className="text-sm text-gray-500 text-center">Загружаю переписку…</p>}
              {messages.map((m) => (
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="selectable max-w-[85%] rounded-3xl rounded-br-lg px-4 py-2.5 bg-white/90 text-gray-800 whitespace-pre-wrap break-words">
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div key={m.id} className="flex items-start gap-3">
                    <Mascot mood="hint" className="w-8 h-8 flex-shrink-0" />
                    <div className="selectable min-w-0 flex-1 pt-1 text-gray-800 leading-relaxed whitespace-pre-wrap break-words">
                      <StreamText id={m.id} text={m.content} fresh={m.fresh} streaming={m.streaming} />
                      {m.tasks?.length > 0 && (
                        <ul className="mt-3 space-y-2 animate-fade-in">
                          {m.tasks.map((t, i) => {
                            const isAdded = added.includes(`${m.id}:${i}`);
                            return (
                              <li key={i} className="flex items-center gap-2 bg-white/80 rounded-2xl px-3 py-2">
                                <span aria-hidden>{STAT_ICONS[t.statType]}</span>
                                <span className="flex-1 min-w-0 text-sm break-words">{t.title}</span>
                                <span className="text-xs font-semibold text-blue-600 whitespace-nowrap">+{t.xp} XP</span>
                                <button
                                  type="button"
                                  disabled={isAdded}
                                  onClick={() => addTask(m.id, i, t)}
                                  className="shrink-0 whitespace-nowrap text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:bg-green-100 disabled:text-green-700"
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
              {/* Гир печатает: три прыгающие точки */}
              {sending && !messages.some((m) => m.streaming) && (
                <div className="flex items-center gap-3" aria-label="Гир думает">
                  <Mascot mood="hint" className="w-8 h-8 flex-shrink-0" />
                  <div className="flex gap-1.5">
                    <span className="typing-dot" />
                    <span className="typing-dot" style={{ animationDelay: '0.15s' }} />
                    <span className="typing-dot" style={{ animationDelay: '0.3s' }} />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          </div>
          <div className="max-w-2xl w-full mx-auto px-3 sm:px-4 pb-3 sm:pb-5 pt-1">{composer}</div>
        </>
      )}
    </div>
  );
}
