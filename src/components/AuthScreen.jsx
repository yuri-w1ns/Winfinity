import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import Mascot from './onboarding/Mascot';

// Иконки полей — как в исходной форме: человек и замок.
const IconUser = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><circle cx="12" cy="7.5" r="4.5" /><path d="M3.5 21a8.5 8.5 0 0 1 17 0z" /></svg>
);
const IconLock = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><path d="M7 10V7.5a5 5 0 0 1 10 0V10h.5A2.5 2.5 0 0 1 20 12.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 19.5v-7A2.5 2.5 0 0 1 6.5 10zm2 0h6V7.5a3 3 0 0 0-6 0z" /></svg>
);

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
  if (m.includes('weak') || m.includes('pwned') || m.includes('known to be')) return 'Пароль слишком простой или есть в утёкших базах. Придумай другой.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.';
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Регистрация сейчас закрыта.';
  if (m.includes('not configured') || m.includes('не настроен')) return 'Сервер входа не настроен. Попробуй демо-режим.';
  // Неизвестная ошибка: по-русски, а английский текст — в консоль для отладки.
  if (message) console.warn('Auth error:', message);
  return 'Что-то пошло не так. Попробуй ещё раз.';
}

// initialMode="newPassword" — пришёл по ссылке из письма о сбросе пароля.
export default function AuthScreen({ initialMode = 'signin', onBack = null }) {
  const { signIn, signUp, enterDemoMode, isConfigured, sendPasswordReset, updatePassword, cancelRecovery } = useAuth();
  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup' | 'reset' | 'newPassword'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const isSignup = mode === 'signup';
  const isReset = mode === 'reset';
  const isNewPassword = mode === 'newPassword';
  // Заголовок, реплика Гира и кнопка — под каждый режим.
  const TEXT = {
    signin: ['Вход', 'Привет! Серия и уровень ждут тебя.', 'Войти'],
    signup: ['Регистрация', 'Аккаунт сохранит прогресс на всех устройствах.', 'Создать аккаунт'],
    reset: ['Сброс пароля', 'Пришлю на почту ссылку для нового пароля.', 'Отправить ссылку'],
    newPassword: ['Новый пароль', 'Придумай новый пароль, и сразу пущу внутрь.', 'Сохранить пароль'],
  }[mode];
  const tabs = mode === 'signin' || mode === 'signup';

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
    // Свой скролл: на телефоне html/body зафиксированы (index.css), и без него
    // клавиатура или сообщение об ошибке отрезали нижние кнопки формы.
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden neu-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-full flex flex-col">
        <header className="flex items-center justify-between py-5">
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-full neu-raised-sm">
            <img src="/icon/logo-mark.png" alt="" className="h-5 w-auto" draggable="false" />
            <span className="text-sm font-semibold tracking-[0.2em]">WINFINITY</span>
          </div>
          {onBack && (
            <button type="button" onClick={onBack} className="px-4 py-2 rounded-full text-sm font-semibold neu-btn">
              Что это такое?
            </button>
          )}
        </header>

        <main className="flex-1 flex items-center justify-center pb-16">
          <div className="w-full max-w-sm">
            {/* Гир встречает: реплика меняется вместе с режимом */}
            <div className="flex items-end gap-3 mb-5 px-1">
              <Mascot mood={mode === 'signin' ? 'hi' : 'hint'} className="w-14 h-14 flex-shrink-0" />
              <p className="mb-2 px-3.5 py-2 rounded-2xl rounded-bl-md text-sm neu-raised-sm">{TEXT[1]}</p>
            </div>

            <div className="rounded-[28px] neu-raised p-6 sm:p-8">
              {tabs ? (
                <div className="grid grid-cols-2 gap-1 p-1.5 mb-7 rounded-full neu-pressed" role="tablist" aria-label="Вход или регистрация">
                  {[['signin', 'Вход'], ['signup', 'Регистрация']].map(([key, label]) => (
                    <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => switchMode(key)}
                      className={`py-2 rounded-full text-sm font-semibold transition-shadow ${mode === key ? 'neu-raised-sm' : 'neu-muted hover:opacity-80'}`}>
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <h1 className="text-2xl font-bold mb-6">{TEXT[0]}</h1>
              )}
              {tabs && <h1 className="sr-only">{TEXT[0]}</h1>}

              <form onSubmit={handleSubmit} className="space-y-5">
                {!isNewPassword && (
                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-semibold neu-muted mb-2 pl-4">Email</label>
                    <div className="relative">
                      <IconUser className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 neu-muted" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="neu-input w-full h-12 pl-11 pr-4 text-[15px]"
                        autoComplete="email"
                      />
                    </div>
                  </div>
                )}

                {!isReset && (
                  <div>
                    <div className="flex items-baseline justify-between mb-2 px-4">
                      <label htmlFor="auth-password" className="block text-xs font-semibold neu-muted">{isNewPassword ? 'Новый пароль' : 'Пароль'}</label>
                      {mode === 'signin' && (
                        <button type="button" onClick={() => switchMode('reset')} className="text-xs neu-muted hover:underline">
                          Забыл пароль?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <IconLock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 neu-muted" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isSignup || isNewPassword ? 'минимум 6 символов' : ''}
                        className="neu-input w-full h-12 pl-11 pr-24 text-[15px]"
                        autoComplete={isSignup || isNewPassword ? 'new-password' : 'current-password'}
                      />
                      <button type="button" onClick={() => setShowPassword((v) => !v)}
                        className="absolute inset-y-0 right-0 px-4 text-xs font-semibold neu-muted hover:underline"
                        aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}>
                        {showPassword ? 'Скрыть' : 'Показать'}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-sm font-medium text-red-600 neu-pressed rounded-2xl px-4 py-2.5">{error}</p>
                )}
                {info && (
                  <p role="status" className="text-sm font-medium text-emerald-700 neu-pressed rounded-2xl px-4 py-2.5">{info}</p>
                )}

                <button type="submit" disabled={busy}
                  className="w-full h-12 rounded-full font-semibold neu-accent disabled:opacity-60 disabled:cursor-not-allowed">
                  {busy ? 'Секунду…' : TEXT[2]}
                </button>
              </form>

              {isReset && (
                <button type="button" onClick={() => switchMode('signin')} className="mt-5 text-sm font-semibold neu-muted hover:underline">
                  ← Назад ко входу
                </button>
              )}
            </div>

            {isNewPassword && cancelRecovery && (
              <button type="button" onClick={cancelRecovery} className="mt-6 w-full h-12 rounded-full text-sm font-semibold neu-btn">
                Сменю позже
              </button>
            )}

            {tabs && (
              <button type="button" onClick={enterDemoMode} className="mt-6 w-full h-12 rounded-full text-sm font-semibold neu-btn">
                Попробовать без регистрации
              </button>
            )}

            <p className="mt-5 text-center text-xs neu-muted">
              {tabs && 'Без регистрации прогресс хранится на этом устройстве. '}
              <Link to="/privacy" className="underline">Конфиденциальность</Link>
            </p>

            {!isConfigured && (
              <p className="text-[11px] text-amber-700 text-center mt-3 neu-pressed rounded-2xl p-2">
                Облачные аккаунты сейчас недоступны. Можно попробовать без регистрации.
              </p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
