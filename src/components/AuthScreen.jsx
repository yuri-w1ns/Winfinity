import { useState } from 'react';
import { useAuth } from '../context/AuthProvider';

// Переводим технические сообщения Supabase на понятный русский.
function humanError(message = '') {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Неверный email или пароль.';
  if (m.includes('user already registered')) return 'Такой email уже зарегистрирован. Войди.';
  if (m.includes('password should be at least')) return 'Пароль слишком короткий (минимум 6 символов).';
  if (m.includes('unable to validate email')) return 'Похоже, email введён некорректно.';
  if (m.includes('email not confirmed')) return 'Email не подтверждён. Проверь почту.';
  return message || 'Что-то пошло не так. Попробуй ещё раз.';
}

export default function AuthScreen() {
  const { signIn, signUp, enterDemoMode, isConfigured } = useAuth();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);


  const isSignup = mode === 'signup';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (isSignup) {
        const { data, error } = await signUp(email.trim(), password);
        if (error) throw error;
        // Если включено подтверждение email — сессии сразу не будет.
        if (!data.session) {
          setInfo('Аккаунт создан! Проверь почту, подтверди адрес и войди.');
          setMode('signin');
        }
        // Если подтверждение выключено — onAuthStateChange сам пустит в приложение.
      } else {
        const { error } = await signIn(email.trim(), password);
        if (error) throw error;
      }
    } catch (err) {
      setError(humanError(err.message));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden p-4">
      {/* Фон */}
      <div className="fixed inset-0 bg-gradient-to-br from-cyan-100 via-blue-100 to-indigo-200" />
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(10,186,181,0.18)_0%,transparent_45%),radial-gradient(circle_at_80%_80%,rgba(102,126,234,0.18)_0%,transparent_45%)] pointer-events-none" />

      {/* Карточка */}
      <div className="relative z-10 w-full max-w-sm fluid-glass-card p-8">
        {/* Лого-пилюля в стиле Dynamic Island */}
        <div className="flex justify-center mb-6">
          <div className="flex items-center gap-3 px-6 py-2.5 rounded-full bg-white/60 backdrop-blur-md ring-1 ring-white/50 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#0ABAB5] shadow-[0_0_8px_rgba(10,186,181,0.9)]" />
            <span className="text-base font-semibold tracking-[0.2em] text-gray-700">WINFINITY</span>
          </div>
        </div>

        <h1 className="text-xl font-bold text-gray-800 text-center mb-1">
          {isSignup ? 'Создать аккаунт' : 'С возвращением'}
        </h1>
        <p className="text-sm text-gray-500 text-center mb-6">
          {isSignup ? 'Начни прокачивать продуктивность' : 'Войди, чтобы продолжить'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="glass-input w-full"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Пароль</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="минимум 6 символов"
              className="glass-input w-full"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-100/60 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
          {info && (
            <p className="text-sm text-emerald-700 bg-emerald-100/60 border border-emerald-200 rounded-xl px-3 py-2">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl font-semibold text-white bg-[#0ABAB5] hover:bg-[#0aa39f] active:scale-[0.99] transition-all shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {busy ? 'Секунду…' : isSignup ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </form>

        <div className="text-center mt-4 text-sm text-gray-500">
          {isSignup ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode(isSignup ? 'signin' : 'signup');
              setError('');
              setInfo('');
            }}
            className="font-semibold text-[#0ABAB5] hover:underline"
          >
            {isSignup ? 'Войти' : 'Создать'}
          </button>
        </div>

        {/* Разделитель и кнопка Демо-режима */}
        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300/40" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white/80 px-2 text-gray-400 font-medium">или</span>
          </div>
        </div>

        <button
          type="button"
          onClick={enterDemoMode}
          className="w-full py-2.5 rounded-xl font-medium text-xs text-gray-600 bg-white/50 hover:bg-white/80 border border-gray-200 shadow-sm transition-all flex items-center justify-center gap-2"
        >
          <span>🚀</span>
          Войти в демо-режим (без регистрации)
        </button>

        {!isConfigured && (
          <p className="text-[11px] text-amber-600/90 text-center mt-3 bg-amber-50/70 p-2 rounded-lg border border-amber-200/50">
            ℹ️ Supabase не настроен. Для облачной синхронизации настройте .env.local по .env.example
          </p>
        )}
      </div>
    </div>
  );
}

