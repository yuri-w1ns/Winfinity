import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/authContext';
import AuthScreen from './components/AuthScreen';
import NotFound from './components/NotFound';
import NeuLoader from './components/neu/NeuLoader';
import { sectionTitle } from './lib/sections';
import PrivacyPage from './components/PrivacyPage';
import Sidebar from './components/Sidebar';
import MainContent from './components/MainContent';
import RightPanel from './components/RightPanel';
import FolderModal from './components/FolderModal';

// Редкие экраны грузятся отдельными файлами только при первом заходе на них —
// главный экран открывается быстрее.
const Calendar = lazy(() => import('./components/Calendar'));
const Ideas = lazy(() => import('./components/Ideas'));
const Settings = lazy(() => import('./components/Settings'));
const AchievementsView = lazy(() => import('./components/AchievementsView'));
const FocusView = lazy(() => import('./components/FocusView'));
const AnalyticsView = lazy(() => import('./components/AnalyticsView'));
const ChatView = lazy(() => import('./components/ChatView'));
const FriendsView = lazy(() => import('./components/FriendsView'));
// Отложенный вариант лендинга грузим отдельно: его стили не должны попадать на остальные страницы.
const LandingV1 = lazy(() => import('./components/landing-v1/LandingV1'));
// Лендинг нужен только новичкам без входа: отдельный чанк, чтобы не тянуть его
// в основной бандл тем, кто уже пользуется приложением.
const Landing = lazy(() => import('./components/Landing'));
const landingFallback = (
  <div className="min-h-screen flex items-center justify-center neu-surface"><NeuLoader /></div>
);
import NotificationToast from './components/NotificationToast';
import MobileBottomNav from './components/MobileBottomNav';
import MobileProfileModal from './components/MobileProfileModal';
import { useProfile } from './hooks/useProfile';
import { useTaskData } from './hooks/useTaskData';
import { useFolders } from './hooks/useFolders';
import { useGamification } from './hooks/useGamification';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useAchievements } from './hooks/useAchievements';
import { usePomodoroTicker } from './hooks/usePomodoroTicker';
import { useFocusAmbient } from './hooks/useFocusAmbient';
import { useHotkeys } from './hooks/useHotkeys';
import { useAppStore, effectiveBackground } from './store/useAppStore';
import { useResolvedTheme } from './hooks/useResolvedTheme';
import SyncErrorBanner from './components/SyncErrorBanner';
import AppBackground from './components/shell/AppBackground';
import { DailyMoodPrompt } from './components/tasks/MoodCheckIn';
import AwayReport from './components/AwayReport';
import OnboardingGuide from './components/onboarding/OnboardingGuide';
import WindowNotch, { NOTCH_BAND_HEIGHT } from './components/shell/WindowNotch';
import FocusPill from './components/shell/FocusPill';
import { useFocusPillVisible } from './hooks/useFocusPillVisible';
import Avatar, { MiniLevelRing } from './components/ui/Avatar';
import DialogHost from './components/ui/DialogHost';
import ToastHost from './components/ui/ToastHost';
import LevelUpCelebration from './components/LevelUpCelebration';
import StreakCelebration from './components/StreakCelebration';
import GuestImportPrompt from './components/GuestImportPrompt';
import NotifyPrompt from './components/NotifyPrompt';
import WeeklySummary from './components/WeeklySummary';
import { useReminders } from './hooks/useReminders';
import { useFriendEvents } from './hooks/useFriendEvents';
import { confirmDialog } from './lib/dialog';
import { rememberPendingCode, INVITE_PARAM } from './lib/friends';

// AppShell — само приложение. Монтируется ТОЛЬКО когда пользователь вошёл,
// поэтому все хуки данных всегда выполняются в стабильном порядке.
function AppShell() {
  // Нужна кнопка выхода и информация о пользователе
  const { signOut, user } = useAuth();
  // Выход с одного случайного тапа раздражает: сначала спрашиваем.
  const confirmSignOut = () => {
    confirmDialog({ title: 'Выйти из аккаунта?', confirmText: 'Выйти' }).then((ok) => ok && signOut());
  };
  const [isMobileProfileOpen, setIsMobileProfileOpen] = useState(false);
  const [isMobileFoldersOpen, setIsMobileFoldersOpen] = useState(false);

  // Роутинг: текущий раздел теперь живёт в адресной строке.
  const location = useLocation();
  const navigate = useNavigate();
  const showFocusPill = useFocusPillVisible();

  // Sidebar подсвечивает активную кнопку по имени раздела — выводим его из URL.
  // '/' -> 'tasks', '/calendar' -> 'calendar' и т.д.
  const activeView = location.pathname === '/' ? 'tasks' : location.pathname.slice(1);

  // Переход в раздел = смена адреса. Так работают «назад/вперёд» и ссылки.
  const handleViewChange = useCallback((view) => navigate(view === 'tasks' ? '/' : `/${view}`), [navigate]);
  useHotkeys({ onViewChange: handleViewChange, isHome: location.pathname === '/' });
  useReminders();
  useFriendEvents();
  const theme = useResolvedTheme();

  // UI-состояние, не связанное с навигацией (правая панель, drag).
  const {
    isRightPanelVisible,
    draggedTaskId,
    handleRightPanelEnter,
    handleRightPanelLeave,
    handleDragStart,
    handleDragEnd
  } = useAppNavigation();

  // Профиль: имя, опыт, аватар, фон — синхронно с базой.
  const {
    userName, setUserName,
    backgroundImage, setBackgroundImage,
    userAvatar, setUserAvatar,
    totalXP,
  } = useProfile();

  // Business Logic Hooks
  const {
    tasks,
    setTasks,
    goals,
    setGoals,
    handleToggleTask,
    handleRemoveFromFolder,
    handleAddSubtask,
    handleToggleSubtask,
    handleEditSubtask,
    handleDeleteSubtask
  } = useTaskData();

  const {
    folders,
    openedFolder,
    handleAddFolder,
    handleFolderClick,
    handleCloseFolder
  } = useFolders();

  const { userStats } = useGamification(tasks, goals, totalXP, userName);

  // Достижения считаются из журнала; тост — о только что полученной ступени.
  const { achievementStates, newlyUnlocked, clearNotification } = useAchievements();

  // Таймер помодоро идёт и засчитывает фокус на любой странице.
  usePomodoroTicker();
  useFocusAmbient();

  // Правая панель (папки) нужна только на главном экране задач.
  const showRightPanel = location.pathname === '/';

  // Каждому адресу — свой экран. Неизвестный адрес перенаправляем на главную.
  const content = (
    <Routes>
      <Route
        path="/"
        element={
          <MainContent
            tasks={tasks}
            setTasks={setTasks}
            goals={goals}
            setGoals={setGoals}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onToggleTask={handleToggleTask}
            onAddSubtask={handleAddSubtask}
            onToggleSubtask={handleToggleSubtask}
            onEditSubtask={handleEditSubtask}
            onDeleteSubtask={handleDeleteSubtask}
          />
        }
      />
      <Route path="/focus" element={<FocusView />} />
      <Route path="/analytics" element={<AnalyticsView />} />
      <Route path="/chat" element={<ChatView />} />
      <Route path="/calendar" element={<Calendar />} />
      <Route path="/ideas" element={<Ideas />} />
      <Route path="/friends" element={<FriendsView />} />
      <Route
        path="/settings"
        element={
          <Settings
            onClose={() => navigate('/')}
            userStats={userStats}
            userName={userName}
            setUserName={setUserName}
            userEmail={user?.email}
            backgroundImage={effectiveBackground(backgroundImage, theme)}
            setBackgroundImage={setBackgroundImage}
            userAvatar={userAvatar}
            setUserAvatar={setUserAvatar}
          />
        }
      />

      <Route
        path="/achievements"
        element={
          <AchievementsView states={achievementStates} />
        }
      />
      {/* Неизвестный адрес: страница 404 с кнопкой домой */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );

  return (
    <div className="min-h-[100dvh] relative flex items-center justify-center overflow-hidden">
      <div className="app-backdrop">
        <AppBackground image={effectiveBackground(backgroundImage, theme)} />
      </div>

      {/* Overlay */}
      <div className="app-backdrop fixed inset-0 bg-black/10 theme-dim" />

      {/* Gradient Overlay */}
      <div className="app-backdrop fixed inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(10,186,181,0.08)_0%,transparent_50%),radial-gradient(circle_at_80%_80%,rgba(102,126,234,0.08)_0%,transparent_50%)] pointer-events-none" />

      {/* Окно. Стекло (размытие фона) — ОДИН слой на всё окно: шапка,
          сайдбар и контент поверх него только чуть подкрашены. Раньше у каждой
          части был свой blur, и фон «преломлялся» тремя разными полосами. */}
      <div className="app-window relative z-10 w-full h-[100dvh] md:w-[94vw] md:h-[90vh] lg:w-[90vw] lg:h-[85vh] md:max-w-[1400px] md:rounded-[32px] md:shadow-2xl flex flex-col overflow-hidden bg-white/25 backdrop-blur-[24px] backdrop-saturate-[160%] md:border md:border-white/30">
        <WindowNotch onSignOut={confirmSignOut} title={sectionTitle(location.pathname)} />
        <div className="h-full flex flex-col overflow-hidden">
          {/* Место под полосу шапки; сама «чёлка» нарисована поверх (WindowNotch) */}
          <div className="hidden md:block flex-shrink-0" style={{ height: NOTCH_BAND_HEIGHT }} />

          {/* Mobile Header: три колонки, крайние одинаковой ширины (1fr), поэтому
              логотип стоит ровно по центру, даже если плашка уровня шире кнопки папок */}
          <div className="md:hidden relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-h-14 pt-[env(safe-area-inset-top)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] border-b border-gray-300/30 bg-white/40 flex-shrink-0 z-20">
            <button
              type="button"
              onClick={() => setIsMobileProfileOpen(true)}
              data-guide="stats"
              data-guide-hint="mobile"
              className="justify-self-start flex items-center gap-1.5 p-1 rounded-full bg-white/60 hover:bg-white/80 border border-white/70 shadow-xs transition-transform active:scale-95"
              title="Профиль и характеристики"
            >
              <MiniLevelRing progress={(userStats?.levelProgress || 0) / 100} size={38}>
                <Avatar src={userAvatar} name={userName} className="w-[30px] h-[30px]" textClassName="text-xs" />
              </MiniLevelRing>
              <span className="text-xs font-bold text-brand-700 pr-1">
                Ур. {userStats?.level || 1}
              </span>
            </button>

            <div className="flex flex-col items-center px-3.5 py-1 rounded-2xl bg-white/60 shadow-xs border border-white/60">
              <div className="flex items-center gap-1.5">
                <img src="/icon/logo-mark.png" alt="" className="h-3.5 w-auto" draggable="false" />
                <span className="text-xs font-semibold tracking-[0.15em] text-gray-700">WINFINITY</span>
              </div>
              {showFocusPill ? (
                <FocusPill compact />
              ) : (
                <span key={location.pathname} className="text-[11px] leading-tight font-semibold text-brand-700 animate-fade-in whitespace-nowrap">
                  {sectionTitle(location.pathname)}
                </span>
              )}
            </div>

            {showRightPanel ? (
              <button
                type="button"
                onClick={() => setIsMobileFoldersOpen(true)}
                className="justify-self-end relative flex items-center justify-center w-11 h-11 rounded-full bg-white/60 hover:bg-white/80 border border-white/70 text-gray-700 active:scale-95 transition-transform"
                title="Папки"
              >
                <span className="text-base">📁</span>
                {folders && folders.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-brand-600 text-[10px] font-bold text-white flex items-center justify-center shadow-xs">
                    {folders.length}
                  </span>
                )}
              </button>
            ) : (
              // Выход — в профиле по аватару, с подтверждением. Колонка остаётся
              // пустой, логотип по центру держит сетка.
              <div aria-hidden="true" />
            )}
          </div>

          {/* Main Content Area */}
          <div className="flex flex-1 overflow-hidden">
            <Sidebar
              userStats={userStats}
              userAvatar={userAvatar}
              activeView={activeView}
              onViewChange={handleViewChange}
            />

            {/* md:pt-14 — отступ под «чёлку», чтобы она не наезжала на табы.
                Справа — такой же отступ, как ширина сайдбара (если хватает места),
                чтобы контент стоял по центру окна, а не по центру того, что осталось. */}
            <div className="flex-1 flex overflow-hidden md:pt-14 relative md:pr-[min(80px,max(0px,calc(100%_-_80px_-_780px)))] md:peer-data-[expanded=true]:pr-[min(256px,max(0px,calc(100%_-_256px_-_780px)))] transition-[padding] duration-300">
              <div key={location.pathname} className="flex-1 flex animate-fade-in overflow-hidden">
                <Suspense fallback={<div className="flex-1" />}>
                  {content}
                </Suspense>
              </div>

              {/* Desktop Right Panel */}
              {showRightPanel && (
                <div
                  className="hidden md:flex absolute right-0 top-0 bottom-0 z-20"
                  onMouseEnter={handleRightPanelEnter}
                  onMouseLeave={handleRightPanelLeave}
                >
                  {/* Индикатор скрытой панели */}
                  <div
                    className={`
                      absolute right-0 top-1/2 -translate-y-1/2 z-10
                      transition-all duration-300
                      ${isRightPanelVisible ? 'opacity-0 pointer-events-none' : 'opacity-100'}
                    `}
                  >
                    <div onClick={handleRightPanelEnter} className="flex items-center bg-white/40 rounded-l-xl py-6 px-1.5 border border-r-0 border-gray-300/30 shadow-lg hover:bg-white/40 transition-all cursor-pointer">
                      <svg
                        className="w-4 h-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </div>
                  </div>

                  {/* Панель */}
                  <div
                    className={`
                      transition-all duration-300 ease-out overflow-hidden
                      ${isRightPanelVisible
                        ? 'w-48 opacity-100'
                        : 'w-0 opacity-0'
                      }
                    `}
                  >
                    <RightPanel
                      onAddFolder={handleAddFolder}
                      onFolderClick={(folderId) => handleFolderClick(folderId, draggedTaskId)}
                      draggedTaskId={draggedTaskId}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Bottom Navigation */}
          <MobileBottomNav
            activeView={activeView}
            onViewChange={handleViewChange}
          />
        </div>
      </div>

      {/* Мобильная шторка папок */}
      {isMobileFoldersOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm md:hidden flex justify-end animate-fade-in"
          onClick={() => setIsMobileFoldersOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-white/95 backdrop-blur-2xl shadow-2xl flex flex-col animate-slide-left"
            onClick={(e) => e.stopPropagation()}
          >
            <RightPanel
              onAddFolder={handleAddFolder}
              onFolderClick={(folderId) => {
                setIsMobileFoldersOpen(false);
                handleFolderClick(folderId, draggedTaskId);
              }}
              draggedTaskId={draggedTaskId}
              onCloseMobile={() => setIsMobileFoldersOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Мобильная модалка профиля со статами */}
      <MobileProfileModal
        isOpen={isMobileProfileOpen}
        onClose={() => setIsMobileProfileOpen(false)}
        userStats={userStats}
        userAvatar={userAvatar}
        onOpenSettings={() => handleViewChange('settings')}
        onSignOut={confirmSignOut}
      />

      {/* Модалка открытой папки */}
      <FolderModal
        key={openedFolder?.id}
        folder={openedFolder}
        onClose={handleCloseFolder}
        tasks={tasks}
        goals={goals}
        onToggleTask={handleToggleTask}
        onRemoveFromFolder={handleRemoveFromFolder}
        onToggleSubtask={handleToggleSubtask}
        onAddSubtask={handleAddSubtask}
        onDeleteSubtask={handleDeleteSubtask}
      />

      {/* Сначала честный отчёт о штрафах за пропуски, потом вопрос про настроение */}
      <AwayReport />
      <DailyMoodPrompt />
      <OnboardingGuide />
      <DialogHost />
      <ToastHost />
      <GuestImportPrompt />
      <NotifyPrompt />
      <WeeklySummary />
      <LevelUpCelebration level={userStats?.level || 1} title={userStats?.title} name={userName} avatar={userAvatar} />
      <StreakCelebration best={userStats?.bestStreak || 0} />

      {/* Ошибка сохранения в базу — показываем, а не теряем данные молча */}
      <SyncErrorBanner />

      {/* Achievement Notification */}
      <NotificationToast
        achievement={newlyUnlocked}
        onClose={clearNotification}
      />
    </div>
  );
}

// App — тонкий «привратник»: решает, что показать в зависимости от авторизации.
// Пока идёт проверка — загрузка; не вошёл — экран входа; вошёл — приложение.
// Входил ли кто-то на этом устройстве. Новичку показываем приветственную страницу.
const HAD_ACCOUNT_KEY = 'winfinity_had_account';
const hadAccount = () => { try { return localStorage.getItem(HAD_ACCOUNT_KEY) === '1'; } catch { return false; } };
const markHadAccount = () => { try { localStorage.setItem(HAD_ACCOUNT_KEY, '1'); } catch { /* приватный режим */ } };

function App() {
  const { user, loading, recovery, authIntent, openAuth, enterDemoMode } = useAuth();
  const loadData = useAppStore((s) => s.load);
  const { pathname, search } = useLocation();
  const go = useNavigate();

  // Пользователь сменился (вход, выход, гость) — загружаем его данные в хранилище.
  useEffect(() => {
    loadData(user);
    if (user) markHadAccount();
  }, [user, loadData]);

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

  return <AppShell />;
}

export default App;
