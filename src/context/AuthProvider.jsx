import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

// React Context — способ раздать данные (кто вошёл) всему дереву компонентов
// без прокидывания пропсов через все уровни.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null); // объект сессии Supabase или null
  const [loading, setLoading] = useState(true); // пока проверяем — показываем загрузку
  const [demoUser, setDemoUser] = useState(() => {
    // Проверяем, был ли сохранен локальный гостевой вход
    const saved = localStorage.getItem('winfinity_demo_user');
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    // 1) При запуске спрашиваем: есть ли уже активная сессия
    supabase.auth.getSession().then(({ data }) => {
      setSession(data?.session ?? null);
      setLoading(false);
    }).catch((err) => {
      console.warn('Ошибка получения сессии Supabase:', err);
      setLoading(false);
    });

    // 2) Подписываемся на изменения: вход, выход, обновление токена.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    // 3) При размонтировании — отписываемся, чтобы не было утечек.
    return () => sub?.subscription?.unsubscribe();
  }, []);

  const currentUser = session?.user ?? demoUser;

  const value = {
    session,
    user: currentUser,
    loading,
    isConfigured: isSupabaseConfigured,
    // Тонкие обёртки над методами Supabase
    signUp: (email, password) => {
      if (!supabase) return Promise.resolve({ data: {}, error: new Error('Supabase не настроен (.env.local)') });
      return supabase.auth.signUp({ email, password });
    },
    signIn: (email, password) => {
      if (!supabase) return Promise.resolve({ data: {}, error: new Error('Supabase не настроен (.env.local)') });
      return supabase.auth.signInWithPassword({ email, password });
    },
    signOut: () => {
      if (demoUser) {
        localStorage.removeItem('winfinity_demo_user');
        setDemoUser(null);
        return Promise.resolve();
      }
      return supabase ? supabase.auth.signOut() : Promise.resolve();
    },
    enterDemoMode: () => {
      const guest = {
        id: '00000000-0000-4000-8000-000000000001',
        email: 'guest@winfinity.app',
        isDemo: true,
      };
      localStorage.setItem('winfinity_demo_user', JSON.stringify(guest));
      setDemoUser(guest);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Удобный хук: любой компонент вызывает useAuth() и получает { user, signIn, ... }.
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth должен использоваться внутри <AuthProvider>');
  return ctx;
}

