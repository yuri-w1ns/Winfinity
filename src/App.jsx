import { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/authContext';
import AuthScreen from './components/AuthScreen';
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
import { useAppStore } from './store/useAppStore';
import SyncErrorBanner from './components/SyncErrorBanner';

const getInitials = (name) => {
  if (!name || typeof name !== 'string') return 'W';
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed[0].toUpperCase() : 'W';
};

// AppShell — само приложение. Монтируется ТОЛЬКО когда пользователь вошёл,
// поэтому все хуки данных всегда выполняются в стабильном порядке.
function AppShell() {
  // Нужна кнопка выхода и информация о пользователе
  const { signOut, user } = useAuth();
  const [isMobileProfileOpen, setIsMobileProfileOpen] = useState(false);
  const [isMobileFoldersOpen, setIsMobileFoldersOpen] = useState(false);

  // Роутинг: текущий раздел теперь живёт в адресной строке.
  const location = useLocation();
  const navigate = useNavigate();

  // Sidebar подсвечивает активную кнопку по имени раздела — выводим его из URL.
  // '/' -> 'tasks', '/calendar' -> 'calendar' и т.д.
  const activeView = location.pathname === '/' ? 'tasks' : location.pathname.slice(1);

  // Переход в раздел = смена адреса. Так работают «назад/вперёд» и ссылки.
  const handleViewChange = (view) => navigate(view === 'tasks' ? '/' : `/${view}`);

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
    plans,
    setPlans,
    handleToggleTask,
    handleToggleTaskInFolder,
    handleRemoveFromFolder,
    handleAddSubtask,
    handleToggleSubtask,
    handleEditSubtask,
    handleDeleteSubtask
  } = useTaskData();

  const {
    folders,
    openedFolder,
    isEditingFolder,
    editedFolderName,
    editedFolderIcon,
    setEditedFolderName,
    setEditedFolderIcon,
    handleAddFolder,
    handleFolderClick,
    handleCloseFolder,
    handleStartEditFolder,
    handleSaveFolder,
    handleCancelEditFolder,
    handleDeleteFolder
  } = useFolders();

  const { userStats } = useGamification(tasks, goals, plans, totalXP, userName);

  // Achievements Hook (привязан к пользователю)
  const { unlockedAchievements, newlyUnlocked, clearNotification, allAchievements } = useAchievements(userStats, user?.id);

  // Таймер помодоро идёт и засчитывает фокус на любой странице.
  usePomodoroTicker();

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
            plans={plans}
            setPlans={setPlans}
            activeView={activeView}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onToggleTask={handleToggleTask}
            onAddSubtask={handleAddSubtask}
            onToggleSubtask={handleToggleSubtask}
                onDeleteSubtask={handleDeleteSubtask}
          />
        }
      />
      <Route path="/focus" element={<FocusView />} />
      <Route path="/analytics" element={<AnalyticsView />} />
      <Route path="/chat" element={<ChatView />} />
      <Route path="/calendar" element={<Calendar userId={user?.id} />} />
      <Route path="/ideas" element={<Ideas userId={user?.id} />} />
      <Route
        path="/settings"
        element={
          <Settings
            onClose={() => navigate('/')}
            userStats={userStats}
            userName={userName}
            setUserName={setUserName}
            userEmail={user?.email}
            backgroundImage={backgroundImage}
            setBackgroundImage={setBackgroundImage}
            userAvatar={userAvatar}
            setUserAvatar={setUserAvatar}
          />
        }
      />

      <Route
        path="/achievements"
        element={
          <AchievementsView
            achievements={allAchievements}
            unlockedIds={unlockedAchievements}
            onClose={() => navigate('/')}
          />
        }
      />
      {/* Фолбэк: любой неизвестный путь -> главная */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  return (
    <div className="min-h-screen relative flex items-center justify-center overflow-hidden">
      {/* Background Image. JSON.stringify экранирует кавычки: URL из настроек не сломает CSS. */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat transition-all duration-500"
        style={{ backgroundImage: `url(${JSON.stringify(backgroundImage)})` }}
      />

      {/* Overlay */}
      <div className="fixed inset-0 bg-black/10" />

      {/* Gradient Overlay */}
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(10,186,181,0.08)_0%,transparent_50%),radial-gradient(circle_at_80%_80%,rgba(102,126,234,0.08)_0%,transparent_50%)] pointer-events-none" />

      {/* Main Window */}
      <div className="relative z-10 w-full h-[100dvh] md:w-[94vw] md:h-[90vh] lg:w-[90vw] lg:h-[85vh] md:max-w-[1400px] md:rounded-[32px] md:shadow-2xl flex flex-col overflow-hidden">
        <div className="h-full flex flex-col overflow-hidden md:rounded-[32px]">
          {/* Desktop Header */}
          <div className="hidden md:flex relative items-center h-14 px-5 rounded-t-[32px] border-t border-l border-r border-gray-300/30 bg-white/30 backdrop-blur-[22px] backdrop-saturate-[150%] flex-shrink-0">
            {/* Кнопки-«светофор» macOS */}
            <div className="flex items-center gap-2">
              <button
                onClick={signOut}
                title="Выйти из аккаунта"
                className="group w-3 h-3 rounded-full bg-red-500 hover:bg-red-600 transition-colors shadow-sm flex items-center justify-center"
              >
                <svg className="w-2 h-2 text-red-950/70 opacity-0 group-hover:opacity-100 transition-opacity" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
                  <path d="M2.5 2.5l5 5M7.5 2.5l-5 5" />
                </svg>
              </button>
              <div className="w-3 h-3 rounded-full bg-yellow-500 shadow-sm" />
              <div className="w-3 h-3 rounded-full bg-green-500 shadow-sm" />
            </div>

            {/* Dynamic Island по центру */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="flex items-center gap-3 px-7 py-2.5 rounded-full bg-white/55 backdrop-blur-md backdrop-saturate-[180%] shadow-[0_4px_16px_rgba(0,0,0,0.08)] ring-1 ring-white/50">
                <span className="w-2 h-2 rounded-full bg-[#0ABAB5] shadow-[0_0_8px_rgba(10,186,181,0.9)]" />
                <span className="text-base font-semibold tracking-[0.2em] text-gray-700">WINFINITY</span>
              </div>
            </div>
          </div>

          {/* Mobile Header */}
          <div className="md:hidden relative flex items-center justify-between h-14 px-4 border-b border-gray-300/30 bg-white/40 backdrop-blur-xl flex-shrink-0 z-20">
            <button
              type="button"
              onClick={() => setIsMobileProfileOpen(true)}
              className="flex items-center gap-1.5 p-1 rounded-full bg-white/60 hover:bg-white/80 border border-white/70 shadow-xs transition-transform active:scale-95"
              title="Профиль и характеристики"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center overflow-hidden text-xs font-bold text-white shadow-xs">
                {userAvatar ? (
                  <img src={userAvatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  getInitials(userName)
                )}
              </div>
              <span className="text-[11px] font-bold text-purple-700 pr-1">
                {userStats?.level || 1} LVL
              </span>
            </button>

            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/60 backdrop-blur-md shadow-xs border border-white/60">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0ABAB5] shadow-[0_0_6px_rgba(10,186,181,0.9)]" />
              <span className="text-xs font-semibold tracking-[0.15em] text-gray-700">WINFINITY</span>
            </div>

            {showRightPanel ? (
              <button
                type="button"
                onClick={() => setIsMobileFoldersOpen(true)}
                className="relative flex items-center justify-center w-9 h-9 rounded-full bg-white/60 hover:bg-white/80 border border-white/70 text-gray-700 active:scale-95 transition-transform"
                title="Папки"
              >
                <span className="text-base">📁</span>
                {folders && folders.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-purple-600 text-[9px] font-bold text-white flex items-center justify-center shadow-xs">
                    {folders.length}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={signOut}
                className="flex items-center justify-center w-9 h-9 rounded-full bg-white/60 hover:bg-red-50 hover:text-red-600 border border-white/70 text-gray-500 active:scale-95 transition-all"
                title="Выйти"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            )}
          </div>

          {/* Main Content Area */}
          <div className="flex flex-1 overflow-hidden md:rounded-b-[32px] md:border-r md:border-l border-gray-300/30">
            <Sidebar
              userStats={userStats}
              userAvatar={userAvatar}
              activeView={activeView}
              onViewChange={handleViewChange}
            />

            <div className="flex-1 flex overflow-hidden bg-white/25 backdrop-blur-[22px] backdrop-saturate-[150%]">
              <div key={location.pathname} className="flex-1 flex animate-fade-in overflow-hidden">
                <Suspense fallback={<div className="flex-1" />}>
                  {content}
                </Suspense>
              </div>

              {/* Desktop Right Panel */}
              {showRightPanel && (
                <div
                  className="hidden md:flex relative h-full"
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
                    <div className="flex items-center bg-white/30 backdrop-blur-sm rounded-l-xl py-4 px-1 border border-r-0 border-gray-300/30 shadow-lg hover:bg-white/40 transition-all cursor-pointer">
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
        onSignOut={signOut}
      />

      {/* Модалка открытой папки */}
      <FolderModal
        openedFolder={openedFolder}
        tasks={tasks}
        goals={goals}
        plans={plans}
        isEditingFolder={isEditingFolder}
        editedFolderName={editedFolderName}
        editedFolderIcon={editedFolderIcon}
        setEditedFolderName={setEditedFolderName}
        setEditedFolderIcon={setEditedFolderIcon}
        handleSaveFolder={handleSaveFolder}
        handleCancelEditFolder={handleCancelEditFolder}
        handleStartEditFolder={handleStartEditFolder}
        handleDeleteFolder={handleDeleteFolder}
        handleCloseFolder={handleCloseFolder}
        handleToggleTaskInFolder={handleToggleTaskInFolder}
        handleRemoveFromFolder={handleRemoveFromFolder}
        onToggleSubtask={handleToggleSubtask}
        onAddSubtask={handleAddSubtask}
        onEditSubtask={handleEditSubtask}
        onDeleteSubtask={handleDeleteSubtask}
      />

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
function App() {
  const { user, loading } = useAuth();
  const loadData = useAppStore((s) => s.load);

  // Пользователь сменился (вход, выход, гость) — загружаем его данные в хранилище.
  useEffect(() => {
    loadData(user);
  }, [user, loadData]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-cyan-100 via-blue-100 to-indigo-200">
        <div className="flex items-center gap-3 px-6 py-2.5 rounded-full bg-white/60 backdrop-blur-md ring-1 ring-white/50 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-[#0ABAB5] animate-pulse" />
          <span className="text-sm font-medium text-gray-600">Загрузка…</span>
        </div>
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  return <AppShell />;
}

export default App;
