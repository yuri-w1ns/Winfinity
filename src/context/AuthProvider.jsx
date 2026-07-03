import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

// React Context — способ раздать данные (кто вошёл) всему дереву компонентов
// без прокидывания пропсов через все уровни.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null); // объект сессии Supabase или null
  const [loading, setLoading] = useState(true); // пока проверяем — показываем загрузку

  useEffect(() => {
    // 1) При запуске спрашиваем: есть ли уже активная сессия
    //    (например, пользователь заходил раньше — Supabase хранит её в браузере).
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    // 2) Подписываемся на изменения: вход, выход, обновление токена.
    //    Колбэк сработает автоматически и обновит состояние всего приложения.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    // 3) При размонтировании — отписываемся, чтобы не было утечек.
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = {
    session,
    user: session?.user ?? null,
    loading,
    // Тонкие обёртки над методами Supabase — компонентам не нужно знать детали.
    signUp: (email, password) => supabase.auth.signUp({ email, password }),
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signOut: () => supabase.auth.signOut(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Удобный хук: любой компонент вызывает useAuth() и получает { user, signIn, ... }.
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth должен использоваться внутри <AuthProvider>');
  return ctx;
}
