import { useState } from 'react';
import { useAuth } from '../context/authContext';

// Переводим технические сообщения Supabase на понятный русский.
function humanError(message = '') {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Неверный email или пароль.';
  if (m.includes('user already registered')) return 'Такой email уже зарегистрирован. Войди.';
  if (m.includes('password should be at least')) return 'Пароль слишком короткий (минимум 6 символов).';
  if (m.includes('unable to validate email')) return 'Похоже, email введён некорректно.';
  if (m.includes('email not confirmed')) return 'Email не подтверждён. Проверь почту.';
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Слишком часто. Подожди минуту и попробуй снова.';
  if (m.includes('should be different')) return 'Новый пароль должен отличаться от старого.';
  return message || 'Что-то пошло не так. Попробуй ещё раз.';
}

// initialMode="newPassword" — пришёл по ссылке из письма о сбросе пароля.
export default function AuthScreen({ initialMode = 'signin', onBack = null }) {
  const { signIn, signUp, enterDemoMode, isConfigured, sendPasswordReset, updatePassword } = useAuth();
  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup' | 'reset' | 'newPassword'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);


  const isSignup = mode === 'signup';
  const isReset = mode === 'reset';
  const isNewPassword = mode === 'newPassword';
  const TEXT = {
    signin: ['С возвращением', 'Войди, чтобы продолжить', 'Войти'],
    signup: ['Создать аккаунт', 'Начни прокачивать продуктивность', 'Зарегистрироваться'],
    reset: ['Сброс пароля', 'Пришлём ссылку для нового пароля на почту', 'Отправить ссылку'],
    newPassword: ['Новый пароль', 'Придумай новый пароль для входа', 'Сохранить пароль'],
  }[mode];

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setInfo('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (isReset) {
        const { error } = await sendPasswordReset(email.trim());
        if (error) throw error;
        setInfo('Если такой аккаунт есть, письмо уже в пути. Открой ссылку из него.');
      } else if (isNewPassword) {
        const { error } = await updatePassword(password);
        if (error) throw error;
      } else if (isSignup) {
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

      {onBack && (
        <button type="button" onClick={onBack}
          className="fixed top-4 left-4 z-20 px-3.5 py-2 rounded-full text-sm font-medium text-gray-600 hover:text-gray-900 bg-white/60 backdrop-blur-md ring-1 ring-white/50 shadow-sm">
          ← Что такое Winfinity
        </button>
      )}

      {/* Карточка */}
      <div className="relative z-10 w-full max-w-sm fluid-glass-card p-8">
        {/* Лого-пилюля в стиле Dynamic Island */}
        <div className="flex justify-center mb-6">
          <div className="flex items-center gap-3 px-6 py-2.5 rounded-full bg-white/60 backdrop-blur-md ring-1 ring-white/50 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-brand-500" />
            <span className="text-base font-semibold tracking-[0.2em] text-gray-700">WINFINITY</span>
          </div>
        </div>

        <h1 className="text-xl font-bold text-gray-800 text-center mb-1">{TEXT[0]}</h1>
        <p className="text-sm text-gray-500 text-center mb-6">{TEXT[1]}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isNewPassword && (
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
          )}

          {!isReset && (
            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <label className="block text-xs font-medium text-gray-500">{isNewPassword ? 'Новый пароль' : 'Пароль'}</label>
                {mode === 'signin' && (
                  <button type="button" onClick={() => switchMode('reset')} className="text-xs text-gray-500 hover:text-brand-500 hover:underline">
                    Забыли пароль?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="минимум 6 символов"
                className="glass-input w-full"
                autoComplete={isSignup || isNewPassword ? 'new-password' : 'current-password'}
              />
            </div>
          )}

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
            className="w-full py-3 rounded-xl font-semibold text-white bg-brand-500 hover:bg-brand-700 active:scale-[0.99] transition-all shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {busy ? 'Секунду…' : TEXT[2]}
          </button>
        </form>

        {isNewPassword ? null : isReset ? (
          <div className="text-center mt-4 text-sm text-gray-500">
            <button type="button" onClick={() => switchMode('signin')} className="font-semibold text-brand-500 hover:underline">
              ← Назад ко входу
            </button>
          </div>
        ) : (
            <>

          <div className="text-center mt-4 text-sm text-gray-500">
            {isSignup ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?'}{' '}
            <button
              type="button"
              onClick={() => switchMode(isSignup ? 'signin' : 'signup')}
              className="font-semibold text-brand-500 hover:underline"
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
          </>
        )}

        <p className="text-[11px] text-gray-500 text-center mt-4">
          <a href="/privacy" className="hover:underline">Конфиденциальность</a>
        </p>

        {!isConfigured && (
          <p className="text-[11px] text-amber-600/90 text-center mt-3 bg-amber-50/70 p-2 rounded-lg border border-amber-200/50">
            ℹ️ Supabase не настроен. Для облачной синхронизации настройте .env.local по .env.example
          </p>
        )}
      </div>
    </div>
  );
}

