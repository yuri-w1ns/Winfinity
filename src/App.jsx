import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import MainContent from './components/MainContent';
import RightPanel from './components/RightPanel';
import Calendar from './components/Calendar';
import Ideas from './components/Ideas';
import Settings from './components/Settings';
import FolderModal from './components/FolderModal';
import AchievementsView from './components/AchievementsView';
import NotificationToast from './components/NotificationToast'; // Added import

import { useLocalStorage } from './hooks/useLocalStorage';
import { useTaskData } from './hooks/useTaskData';
import { useFolders } from './hooks/useFolders';
import { useGamification } from './hooks/useGamification';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useAchievements } from './hooks/useAchievements'; // Added import

function App() {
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

  // Global Settings State
  const [backgroundImage, setBackgroundImage] = useLocalStorage(
    'winfinity_background',
    'https://images.unsplash.com/photo-1557683316-973673baf926'
  );
  const [userAvatar, setUserAvatar] = useLocalStorage('winfinity_avatar', null);
  const [totalXP, setTotalXP] = useLocalStorage('winfinity_totalXP', 450);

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
    handleRemoveFromFolder
  } = useTaskData(setTotalXP);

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
  } = useFolders(setTasks, setGoals, setPlans);

  const { userStats } = useGamification(tasks, goals, plans, totalXP);

  // Achievements Hook
  const { unlockedAchievements, newlyUnlocked, clearNotification, allAchievements } = useAchievements(userStats); // Added hook call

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
            setTotalXP={setTotalXP}
          />
        }
      />
      <Route path="/calendar" element={<Calendar onClose={() => navigate('/')} />} />
      <Route path="/ideas" element={<Ideas onClose={() => navigate('/')} />} />
      <Route
        path="/settings"
        element={
          <Settings
            onClose={() => navigate('/')}
            userStats={userStats}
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
          {/* Header */}
          <div className=" w-full">
            {/* cassette-top relative px-6 py-4 border-b border-gray-300/30 bg-gray-50/30 */}
            <div className="grid grid-cols-3 relative z-20 -mb-[1px] border-r border-l border-gray-300/30 rounded-tl-[32px] rounded-tr-[32px]">
              <div className="w-full h-full items-center justify-start flex gap-2 p-5 mac-window bg-white/40 backdrop-blur-[20px] rounded-tl-[32px] !rounded-tr-none !rounded-b-none border-b-0 border-r-0 relative z-10 !shadow-none">
                <div className="w-3 h-3 rounded-full bg-red-500 hover:bg-red-600 transition-colors cursor-pointer shadow-sm"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500 hover:bg-yellow-600 transition-colors cursor-pointer shadow-sm"></div>
                <div className="w-3 h-3 rounded-full bg-green-500 hover:bg-green-600 transition-colors cursor-pointer shadow-sm"></div>
              </div>

              <div className="w-full h-full relative flex justify-center items-center z-0">
                {/* Левый гладкий мостик */}
                <div className='absolute top-0 bottom-0 left-0 w-[60px] pointer-events-none'>
                  <div
                    className="absolute inset-0 bg-white/60 backdrop-blur-[16px] backdrop-saturate-[150%]"
                    style={{
                      WebkitMaskImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'%3E%3Cpath d='M0,0 C50,0 50,100 100,100 L0,100 Z' fill='black'/%3E%3C/svg%3E")`,
                      WebkitMaskSize: '100% 100%',
                      maskImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'%3E%3Cpath d='M0,0 C50,0 50,100 100,100 L0,100 Z' fill='black'/%3E%3C/svg%3E")`,
                      maskSize: '100% 100%',
                    }}
                  />
                  <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 1 1" style={{ overflow: 'visible' }}>
                    <path d="M 0,0 C 0.5,0 0.5,1 1,1" fill="none" stroke="rgba(209, 213, 219, 0.4)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  </svg>
                </div>

                <div className="text-2xl font-bold tracking-wider text-gray-700 z-20 drop-shadow-sm">
                  WINFINITY
                </div>

                {/* Правый гладкий мостик */}
                <div className='absolute top-0 bottom-0 right-0 w-[60px] pointer-events-none'>
                  <div
                    className="absolute inset-0 bg-white/60 backdrop-blur-[16px] backdrop-saturate-[150%]"
                    style={{
                      WebkitMaskImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'%3E%3Cpath d='M100,0 C50,0 50,100 0,100 L100,100 Z' fill='black'/%3E%3C/svg%3E")`,
                      WebkitMaskSize: '100% 100%',
                      maskImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg' preserveAspectRatio='none'%3E%3Cpath d='M100,0 C50,0 50,100 0,100 L100,100 Z' fill='black'/%3E%3C/svg%3E")`,
                      maskSize: '100% 100%',
                    }}
                  />
                  <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 1 1" style={{ overflow: 'visible' }}>
                    <path d="M 1,0 C 0.5,0 0.5,1 0,1" fill="none" stroke="rgba(209, 213, 219, 0.4)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  </svg>
                </div>
              </div>

              <div className="w-full h-full mac-window !rounded-tl-none rounded-tr-[32px] !rounded-b-none border-b-0 border-l-0 relative z-10 !shadow-none"></div>
            </div>
          </div>

          {/* Main Content Area.
              Матовое стекло на всё тело окна: фон-картинка размывается под
              сайдбаром, контентом и правой панелью единообразно. Раньше здесь
              не было backdrop-blur — поэтому в разделах календаря/настроек фон
              просвечивал резко, а на главной размытие казалось слабым. */}
          <div className="flex flex-1 overflow-hidden rounded-b-[32px] border-r border-l border-gray-300/30 bg-white/25 backdrop-blur-[22px] backdrop-saturate-[150%]">
            <Sidebar
              userStats={userStats}
              userAvatar={userAvatar}
              activeView={activeView}
              onViewChange={handleViewChange}
            />

            {/* Content. key={pathname} перезапускает анимацию появления
                при каждой смене раздела — мягкий fade-in вместо ручной задержки. */}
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
      />

      {/* Achievement Notification */}
      <NotificationToast
        achievement={newlyUnlocked}
        onClose={clearNotification}
      />
    </div>
  );
}

export default App;
