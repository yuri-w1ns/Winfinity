import { useState } from 'react';
import { useAuth } from '../context/authContext';
import { useResolvedTheme } from '../hooks/useResolvedTheme';
import { DEFAULT_BACKGROUND_BLUR, DEFAULT_DARK_BACKGROUND } from '../store/useAppStore';
import Mascot from './onboarding/Mascot';

const glassStyle = { background: 'rgb(var(--white) / 0.72)' };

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
  const [showPassword, setShowPassword] = useState(false);
  const theme = useResolvedTheme();
  const bg = theme === 'dark' ? DEFAULT_DARK_BACKGROUND : DEFAULT_BACKGROUND_BLUR;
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
    <div className="min-h-screen relative overflow-x-hidden text-gray-800">
      <div className="fixed inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${bg})` }} aria-hidden="true" />
      <div className="fixed inset-0 bg-gray-50/55" aria-hidden="true" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 min-h-screen flex flex-col">
        <header className="flex items-center justify-between py-5">
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-full border border-white/60 backdrop-blur-md" style={glassStyle}>
            <img src="/icon/logo-mark.png" alt="" className="h-5 w-auto" draggable="false" />
            <span className="text-sm font-semibold tracking-[0.2em] text-gray-700">WINFINITY</span>
          </div>
          {onBack && (
            <button type="button" onClick={onBack}
              className="px-4 py-2 rounded-full text-sm font-semibold text-gray-700 border border-white/60 backdrop-blur-md hover:text-gray-900" style={glassStyle}>
              Что это такое?
            </button>
          )}
        </header>

        <main className="flex-1 flex items-center justify-center pb-16">
          <div className="w-full max-w-sm">
            {/* Гир встречает: реплика меняется вместе с режимом */}
            <div className="flex items-end gap-3 mb-3 px-1">
              <Mascot mood={mode === 'signin' ? 'hi' : 'hint'} className="w-14 h-14 flex-shrink-0" />
              <p className="mb-2 px-3.5 py-2 rounded-2xl rounded-bl-md text-sm text-gray-700 border border-white/60 backdrop-blur-md" style={glassStyle}>
                {TEXT[1]}
              </p>
            </div>

            <div className="rounded-3xl border border-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.08)] backdrop-blur-xl p-6 sm:p-7" style={glassStyle}>
              {tabs ? (
                <div className="grid grid-cols-2 p-1 mb-6 rounded-xl bg-gray-900/5" role="tablist" aria-label="Вход или регистрация">
                  {[['signin', 'Вход'], ['signup', 'Регистрация']].map(([key, label]) => (
                    <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => switchMode(key)}
                      className={`py-2 rounded-lg text-sm font-semibold transition-colors ${mode === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <h1 className="text-xl font-bold text-gray-900 mb-5">{TEXT[0]}</h1>
              )}
              {tabs && <h1 className="sr-only">{TEXT[0]}</h1>}

              <form onSubmit={handleSubmit} className="space-y-4">
                {!isNewPassword && (
                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-medium text-gray-600 mb-1.5">Email</label>
                    <input
                      id="auth-email"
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
                      <label htmlFor="auth-password" className="block text-xs font-medium text-gray-600">{isNewPassword ? 'Новый пароль' : 'Пароль'}</label>
                      {mode === 'signin' && (
                        <button type="button" onClick={() => switchMode('reset')} className="text-xs text-gray-500 hover:text-brand-700 hover:underline">
                          Забыл пароль?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isSignup || isNewPassword ? 'минимум 6 символов' : ''}
                        className="glass-input w-full pr-20"
                        autoComplete={isSignup || isNewPassword ? 'new-password' : 'current-password'}
                      />
                      <button type="button" onClick={() => setShowPassword((v) => !v)}
                        className="absolute inset-y-0 right-0 px-3 text-xs font-medium text-gray-500 hover:text-gray-800"
                        aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}>
                        {showPassword ? 'Скрыть' : 'Показать'}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-sm text-red-600 bg-red-100/60 border border-red-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}
                {info && (
                  <p role="status" className="text-sm text-emerald-700 bg-emerald-100/60 border border-emerald-200 rounded-xl px-3 py-2">
                    {info}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-xl font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-lg shadow-brand-600/25 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {busy ? 'Секунду…' : TEXT[2]}
                </button>
              </form>

              {isReset && (
                <button type="button" onClick={() => switchMode('signin')} className="mt-4 text-sm font-semibold text-brand-700 hover:underline">
                  ← Назад ко входу
                </button>
              )}
            </div>

            {tabs && (
              <button type="button" onClick={enterDemoMode}
                className="mt-4 w-full py-3 rounded-2xl text-sm font-semibold text-gray-700 hover:text-gray-900 border border-white/60 backdrop-blur-md transition-colors" style={glassStyle}>
                Попробовать без регистрации
              </button>
            )}

            <p className="mt-4 text-center text-xs text-gray-500">
              {tabs && 'Без регистрации прогресс хранится на этом устройстве. '}
              <a href="/privacy" className="underline hover:text-gray-700">Конфиденциальность</a>
            </p>

            {!isConfigured && (
              <p className="text-[11px] text-amber-700 text-center mt-3 bg-amber-50/70 p-2 rounded-lg border border-amber-200/50">
                Supabase не настроен: для облака заполни .env.local по .env.example
              </p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
