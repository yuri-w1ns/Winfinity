import { useEffect, lazy, Suspense } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/authContext';
import AuthScreen from './components/AuthScreen';
import NeuLoader from './components/neu/NeuLoader';
import PrivacyPage from './components/PrivacyPage';
import { APP_PATHS } from './lib/sections';
import { rememberPendingCode, INVITE_PARAM } from './lib/pendingInvite';

// Само приложение (сайдбар, задачи, папки, хуки данных) — отдельный файл, который
// грузится только после входа. Гость на лендинге не качает код, который ему не нужен.
const AppShell = lazy(() => import('./AppShell'));
// 404 для гостя нужна редко — отдельным файлом (в нём рисунок Гира).
const NotFound = lazy(() => import('./components/NotFound'));
// Отложенный вариант лендинга грузим отдельно: его стили не должны попадать на остальные страницы.
const LandingV1 = lazy(() => import('./components/landing-v1/LandingV1'));
// Лендинг нужен только новичкам без входа: отдельный чанк, чтобы не тянуть его
// в основной бандл тем, кто уже пользуется приложением.
const Landing = lazy(() => import('./components/Landing'));
const landingFallback = (
  <div className="min-h-screen flex items-center justify-center neu-surface"><NeuLoader /></div>
);

// App — тонкий «привратник»: решает, что показать в зависимости от авторизации.
// Пока идёт проверка — загрузка; не вошёл — экран входа; вошёл — приложение.
// Входил ли кто-то на этом устройстве. Новичку показываем приветственную страницу.
const HAD_ACCOUNT_KEY = 'winfinity_had_account';
const hadAccount = () => { try { return localStorage.getItem(HAD_ACCOUNT_KEY) === '1'; } catch { return false; } };
const markHadAccount = () => { try { localStorage.setItem(HAD_ACCOUNT_KEY, '1'); } catch { /* приватный режим */ } };

function App() {
  const { user, loading, recovery, authIntent, openAuth, enterDemoMode } = useAuth();
  const { pathname, search, hash } = useLocation();
  const go = useNavigate();

  // Данные пользователя в хранилище загружает само приложение (AppShell): хранилище
  // тянет за собой клиент базы и логику синхронизации, лендингу они не нужны.
  useEffect(() => {
    if (user) markHadAccount();
  }, [user]);

  // «/friends/» и «/friends» — один адрес. Без этого слэш на конце давал 404.
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return <Navigate replace to={`${pathname.replace(/\/+$/, '') || '/'}${search}${hash}`} />;
  }

  // Страница конфиденциальности доступна всем, даже без входа.
  if (pathname === '/privacy') return <PrivacyPage />;

  // Лендинг по прямой ссылке: открывается всегда, даже если ты уже входил на этом устройстве.
  // /welcome/v1 — отложенный вариант «цветные главы», оставлен для сравнения.
  if (pathname === '/welcome' || pathname === '/welcome/v1') {
    const leave = (fn) => () => { go('/'); if (!user) fn(); };
    const props = { onSignup: leave(() => openAuth('signup')), onSignin: leave(() => openAuth('signin')), onDemo: leave(enterDemoMode) };
    if (pathname === '/welcome/v1') return <Suspense fallback={null}><LandingV1 {...props} /></Suspense>;
    return <Suspense fallback={landingFallback}><Landing {...props} /></Suspense>;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center neu-surface">
        <NeuLoader />
      </div>
    );
  }

  if (!user) {
    // Опечатка в адресе у гостя: честная 404, а не форма входа (раньше любая
    // ссылка открывала вход, будто страница существует).
    if (!APP_PATHS.includes(pathname)) {
      return <div className="min-h-screen flex items-center justify-center p-4 neu-surface"><Suspense fallback={<NeuLoader />}><NotFound /></Suspense></div>;
    }
    // Пришёл по ссылке друга, но ещё не вошёл: запомним код, добавим после входа.
    if (pathname === '/friends') rememberPendingCode(new URLSearchParams(search).get(INVITE_PARAM));
    // Кто уже входил на этом устройстве, сразу видит форму входа; новичок — приветственную страницу.
    if (!authIntent && !hadAccount()) {
      return <Suspense fallback={landingFallback}><Landing onSignup={() => openAuth('signup')} onSignin={() => openAuth('signin')} onDemo={enterDemoMode} /></Suspense>;
    }
    return <AuthScreen key={authIntent || 'signin'} initialMode={authIntent || 'signin'} onBack={hadAccount() ? null : () => openAuth(null)} />;
  }
  // Открыл ссылку из письма «сбросить пароль»: сначала новый пароль, потом приложение.
  if (recovery) return <AuthScreen initialMode="newPassword" />;

  return <Suspense fallback={landingFallback}><AppShell /></Suspense>;
}

export default App;
