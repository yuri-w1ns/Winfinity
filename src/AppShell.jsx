import { useState, useCallback, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/authContext';
import NotFound from './components/NotFound';
import { sectionTitle } from './lib/sections';
import { setPageTitle } from './lib/pageTitle';
import Sidebar from './components/Sidebar';
import MainContent from './components/MainContent';
import RightPanel from './components/RightPanel';
import FolderModal from './components/FolderModal';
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
import { useGuestTabSync } from './hooks/useGuestTabSync';
import { useFocusAmbient } from './hooks/useFocusAmbient';
import { useHotkeys } from './hooks/useHotkeys';
import { effectiveBackground } from './store/useAppStore';
import { useResolvedTheme } from './hooks/useResolvedTheme';
import SyncErrorBanner from './components/SyncErrorBanner';
import AppBackground from './components/shell/AppBackground';
import { DailyMoodPrompt } from './components/tasks/MoodCheckIn';
import AwayReport from './components/AwayReport';
import OnboardingGuide from './components/onboarding/OnboardingGuide';
import WindowNotch, { NOTCH_BAND_HEIGHT } from './components/shell/WindowNotch';
import FocusPill from './components/shell/FocusPill';
import { useFocusPillVisible } from './hooks/useFocusPillVisible';
import { useLiquidGlass } from './hooks/useLiquidGlass';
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

// Жидкое стекло окна: толстая линза по краю с радугой и лёгкий мат внутри.
// Мат слабее прежнего (7px вместо 24px): за окном должен читаться рисунок обоев,
// иначе карточкам внутри нечего преломлять. Только на компьютере: на телефоне
// окно во весь экран, его краёв не видно.
const WINDOW_GLASS = {
  blurPx: 7,
  saturate: 1.5,
  chroma: 0.3,
  edgeDistance: 0.06,
  edgeIntensity: 0.022,
  rimDistance: 0.35,
  rimIntensity: 0.025,
  rippleEffect: 0,
};
const WINDOW_GLASS_MEDIA = { media: '(min-width: 768px)' };


// AppShell — само приложение. Монтируется ТОЛЬКО когда пользователь вошёл,
// поэтому все хуки данных всегда выполняются в стабильном порядке.
export default function AppShell() {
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
  const windowGlassRef = useLiquidGlass(WINDOW_GLASS, WINDOW_GLASS_MEDIA);

  // Sidebar подсвечивает активную кнопку по имени раздела — выводим его из URL.
  // '/' -> 'tasks', '/calendar' -> 'calendar' и т.д.
  const activeView = location.pathname === '/' ? 'tasks' : location.pathname.slice(1);
  // У каждого раздела свой заголовок вкладки: в истории и закладках видно, что где.
  useEffect(() => {
    setPageTitle(sectionTitle(location.pathname) || 'Страница не найдена');
    return () => setPageTitle(null);
  }, [location.pathname]);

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
  useGuestTabSync();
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
          части был свой blur, и фон «преломлялся» тремя разными полосами.
          В Chrome поверх blur включается жидкое стекло (useLiquidGlass):
          фон гнётся по краю окна, liquid-glass-rim рисует блик кромки,
          а карточки внутри (.liquid-card) преломляют обои своими краями. */}
      <div className="app-window liquid-glass-rim relative z-10 w-full h-[100dvh] md:w-[94vw] md:h-[90vh] lg:w-[90vw] lg:h-[85vh] md:max-w-[1400px] md:rounded-[32px] md:shadow-2xl flex flex-col overflow-hidden md:border md:border-white/30">
        {/* Стекло окна — отдельным слоем ПОД содержимым, а не на самом окне.
            Элемент с backdrop-filter «запирает» фон для всех своих детей: карточки
            внутри видели бы только подкраску окна, а не обои. Слой-сосед этого не делает. */}
        <div ref={windowGlassRef} aria-hidden="true" className="app-window-glass absolute inset-0 -z-10 rounded-[inherit] pointer-events-none bg-white/40 backdrop-blur-[24px] backdrop-saturate-[160%]" />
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
              <span className="text-xs font-bold text-brand-700 pr-1 whitespace-nowrap">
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
                    <button type="button" onClick={handleRightPanelEnter} aria-label="Показать папки" tabIndex={isRightPanelVisible ? -1 : 0} className="flex items-center bg-white/40 rounded-l-xl py-6 px-1.5 border border-r-0 border-gray-300/30 shadow-lg hover:bg-white/40 transition-all cursor-pointer">
                      <svg
                        className="w-4 h-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                  </div>

                  {/* Панель */}
                  {/* Свёрнутая панель не должна ловить Tab и читалки экрана. */}
                  <div
                    inert={!isRightPanelVisible}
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

