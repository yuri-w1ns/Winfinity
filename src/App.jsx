import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthProvider';
import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import MainContent from './components/MainContent';
import RightPanel from './components/RightPanel';
import Calendar from './components/Calendar';
import Ideas from './components/Ideas';
import Settings from './components/Settings';
import FolderModal from './components/FolderModal';
import AchievementsView from './components/AchievementsView';
import NotificationToast from './components/NotificationToast'; // Added import

import { useProfile } from './hooks/useProfile';
import { useTaskData } from './hooks/useTaskData';
import { useFolders } from './hooks/useFolders';
import { useGamification } from './hooks/useGamification';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useAchievements } from './hooks/useAchievements'; // Added import

// AppShell — само приложение. Монтируется ТОЛЬКО когда пользователь вошёл,
// поэтому все хуки данных всегда выполняются в стабильном порядке.
function AppShell() {
  // Нужна кнопка выхода и информация о пользователе
  const { signOut, user } = useAuth();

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
    totalXP, setTotalXP,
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
  } = useTaskData(setTotalXP);

  const {
    folders,
    setFolders,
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
  } = useFolders(setTasks, setGoals, setPlans);

  const { userStats } = useGamification(tasks, goals, plans, totalXP, userName);

  // Achievements Hook (привязан к пользователю)
  const { unlockedAchievements, newlyUnlocked, clearNotification, allAchievements } = useAchievements(userStats, user?.id);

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
            onEditSubtask={handleEditSubtask}
            onDeleteSubtask={handleDeleteSubtask}
            setTotalXP={setTotalXP}
          />
        }
      />
      <Route path="/calendar" element={<Calendar onClose={() => navigate('/')} userId={user?.id} />} />
      <Route path="/ideas" element={<Ideas onClose={() => navigate('/')} userId={user?.id} />} />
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
      {/* Background Image */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat transition-all duration-500"
        style={{ backgroundImage: `url('${backgroundImage}')` }}
      />

      {/* Overlay */}
      <div className="fixed inset-0 bg-black/10" />

      {/* Gradient Overlay */}
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(10,186,181,0.08)_0%,transparent_50%),radial-gradient(circle_at_80%_80%,rgba(102,126,234,0.08)_0%,transparent_50%)] pointer-events-none" />

      {/* Main Window */}
      <div className="relative z-10 w-[90vw] h-[85vh] max-w-[1400px] rounded-b-[32px] shadow-xl">
        <div className="h-full flex flex-col overflow-hidden rounded-b-[32px]">
          {/* Header — тонкая стеклянная полоса, сливается с окном.
              По центру плавающая «пилюля» Dynamic Island с названием. */}
          <div className="relative flex items-center h-14 px-5 rounded-t-[32px] border-t border-l border-r border-gray-300/30 bg-white/30 backdrop-blur-[22px] backdrop-saturate-[150%]">
            {/* Кнопки-«светофор» macOS. Красная = выход из аккаунта
                (при наведении показывает крестик, как в macOS). */}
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

            {/* Dynamic Island — плавающая стеклянная пилюля по центру.
                TODO: по клику открыть выбор цвета акцента (индикатор ниже). */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="flex items-center gap-3 px-7 py-2.5 rounded-full bg-white/55 backdrop-blur-md backdrop-saturate-[180%] shadow-[0_4px_16px_rgba(0,0,0,0.08)] ring-1 ring-white/50">
                <span className="w-2 h-2 rounded-full bg-[#0ABAB5] shadow-[0_0_8px_rgba(10,186,181,0.9)]" />
                <span className="text-base font-semibold tracking-[0.2em] text-gray-700">WINFINITY</span>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex flex-1 overflow-hidden rounded-b-[32px] border-r border-l border-gray-300/30">
            <Sidebar
              userStats={userStats}
              userAvatar={userAvatar}
              activeView={activeView}
              onViewChange={handleViewChange}
            />

            {/* Матовое стекло — только на контент и правую панель, НЕ под
                сайдбаром (иначе его собственное стекло пересветляется).
                Фон-картинка размывается единообразно во всех разделах. */}
            <div className="flex-1 flex overflow-hidden bg-white/25 backdrop-blur-[22px] backdrop-saturate-[150%]">
              {/* Content. key={pathname} перезапускает анимацию появления
                  при каждой смене раздела — мягкий fade-in. */}
              <div key={location.pathname} className="flex-1 flex animate-fade-in">
                {content}
              </div>

              {/* Right Panel */}
              {showRightPanel && (
              <div
                className="relative h-full flex"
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
                    folders={folders}
                    setFolders={setFolders}
                    tasks={tasks}
                    setTasks={setTasks}
                    goals={goals}
                    setGoals={setGoals}
                    plans={plans}
                    setPlans={setPlans}
                    onAddFolder={handleAddFolder}
                    onFolderClick={(folderId) => handleFolderClick(folderId, draggedTaskId)}
                    draggedTaskId={draggedTaskId}
                  />
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>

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
