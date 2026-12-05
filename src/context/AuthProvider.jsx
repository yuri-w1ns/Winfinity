import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { AuthContext } from './authContext';
import { readJSON } from '../lib/localStore';
import { unsubscribePush } from '../lib/push';
// Чистка при выходе грузится по требованию: её модули (таймер, чат) нужны только
// внутри приложения, лендинг их не качает.
const resetSessionState = (prevId) => import('../lib/sessionReset').then((m) => m.resetSessionState(prevId));
// Перед выходом даём уже отправленным записям долететь до базы (но не дольше 5 секунд).
// Хранилище тоже грузим по требованию, чтобы не тянуть его на лендинг.
const flushSync = () => Promise.race([
  import('../store/useAppStore').then((m) => m.useAppStore.getState().waitForSync()),
  new Promise((resolve) => setTimeout(resolve, 5000)),
]).catch(() => {});

const DEMO_USER_KEY = 'winfinity_demo_user';
const GUEST = { id: '00000000-0000-4000-8000-000000000001', email: 'guest@winfinity.app', isDemo: true };
const removeDemoUser = () => { try { localStorage.removeItem(DEMO_USER_KEY); } catch { /* приватный режим */ } };
const notConfigured = () => Promise.resolve({ data: {}, error: new Error('Supabase не настроен (.env.local)') });

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null); // объект сессии Supabase или null
  // Без Supabase проверять нечего — сразу не «загрузка».
  const [loading, setLoading] = useState(isSupabaseConfigured); // пока проверяем — показываем загрузку
  // Гостевой вход, сохранённый в браузере. Битый JSON не роняет приложение.
  const [demoUser, setDemoUser] = useState(() => readJSON(DEMO_USER_KEY, null));
  // Пришёл по ссылке «сбросить пароль» из письма: сначала просим новый пароль.
  const [recovery, setRecovery] = useState(false);
  // С какого экрана открыть форму входа, когда гость сам захотел аккаунт.
  const [authIntent, setAuthIntent] = useState(null);
  // Кто был в аккаунте до события выхода: его кэши и чистим.
  const lastUserId = useRef(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    // 1) При запуске спрашиваем: есть ли уже активная сессия
    supabase.auth.getSession().then(({ data }) => {
      setSession(data?.session ?? null);
      setLoading(false);
    }).catch((err) => {
      console.warn('Ошибка получения сессии Supabase:', err);
      setLoading(false);
    });

    // 2) Подписываемся на изменения: вход, выход, обновление токена.
    const { data: sub } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      // Выход не по кнопке (сессия истекла, вышли в другой вкладке, удалили аккаунт):
      // раньше данные прошлого аккаунта оставались в памяти до перезагрузки.
      if (event === 'SIGNED_OUT') {
        const prevId = lastUserId.current;
        lastUserId.current = null;
        resetSessionState(prevId);
      } else if (newSession?.user) {
        lastUserId.current = newSession.user.id;
      }
    });

    // 3) При размонтировании — отписываемся, чтобы не было утечек.
    return () => sub?.subscription?.unsubscribe();
  }, []);

  const currentUser = session?.user ?? demoUser;

  // useMemo: без него каждый рендер провайдера давал новый объект,
  // и все, кто вызывает useAuth(), перерисовывались зря.
  const value = useMemo(() => ({
    session,
    user: currentUser,
    loading,
    isConfigured: isSupabaseConfigured,
    signUp: (email, password) => (supabase ? supabase.auth.signUp({ email, password }) : notConfigured()),
    signIn: (email, password) => (supabase ? supabase.auth.signInWithPassword({ email, password }) : notConfigured()),
    recovery,
    // Письмо со ссылкой: по ней Supabase вернёт на сайт уже с сессией и событием PASSWORD_RECOVERY.
    sendPasswordReset: (email) => (supabase
      ? supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
      : notConfigured()),
    updatePassword: async (password) => {
      if (!supabase) return notConfigured();
      const result = await supabase.auth.updateUser({ password });
      if (!result.error) setRecovery(false);
      return result;
    },
    // «Позже» на экране нового пароля: сессия по ссылке уже есть, просто входим.
    cancelRecovery: () => setRecovery(false),
    signOut: () => {
      const prevId = currentUser?.id;
      if (demoUser) {
        removeDemoUser();
        setDemoUser(null);
        return resetSessionState(prevId);
      }
      // Сначала отписываем это устройство от пушей: иначе следующему, кто войдёт
      // в этом браузере, приходили бы напоминания прошлого аккаунта.
      return supabase
        ? flushSync().then(unsubscribePush).then(() => supabase.auth.signOut()).finally(() => resetSessionState(prevId).catch(() => {}))
        : Promise.resolve();
    },
    authIntent,
    // С приветственной страницы: открыть вход ('signin'), регистрацию ('signup') или вернуться (null).
    openAuth: (mode) => setAuthIntent(mode),
    // Гость нажал «Создать аккаунт»: выходим из демо сразу на регистрацию.
    leaveDemo: (mode = 'signup') => {
      removeDemoUser();
      setAuthIntent(mode);
      setDemoUser(null);
      // Данные демо остаются в браузере (их можно перенести в аккаунт), а таймер,
      // чат и очередь записей — нет.
      resetSessionState(null);
    },
    enterDemoMode: () => {
      try { localStorage.setItem(DEMO_USER_KEY, JSON.stringify(GUEST)); } catch { /* приватный режим: демо до перезагрузки */ }
      setDemoUser(GUEST);
    },
  }), [session, currentUser, loading, demoUser, recovery, authIntent]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

