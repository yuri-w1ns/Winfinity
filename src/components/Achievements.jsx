const Achievements = ({ tasks, onClose }) => {
  const totalTasks = tasks.reduce((acc, task) => 
    acc + 1 + task.subtasks.length, 0
  );
  
  const completedTasks = tasks.reduce((acc, task) => 
    acc + (task.completed ? 1 : 0) + task.subtasks.filter(s => s.completed).length, 0
  );
  
  const progress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
  
  const achievements = [
    { level: 1, name: 'Новичок', threshold: 10, icon: '🌱', reward: 'Первые шаги' },
    { level: 2, name: 'Энтузиаст', threshold: 25, icon: '⭐', reward: 'Набираешь обороты' },
    { level: 3, name: 'Профессионал', threshold: 50, icon: '💎', reward: 'Половина пути' },
    { level: 4, name: 'Мастер', threshold: 75, icon: '👑', reward: 'Почти у цели' },
    { level: 5, name: 'Легенда', threshold: 100, icon: '🏆', reward: 'Совершенство!' }
  ];

  return (
    <div className="fixed inset-0 z-50 p-5 flex items-center justify-center">
      <div className="glass-card cassette-top w-full max-w-6xl h-full max-h-[90vh] p-12 overflow-y-auto relative">
        <button 
          className="glass-icon-3d absolute top-6 right-6 bg-red-500/10 text-red-500 border-none"
          onClick={onClose}
        >
          <span>✕</span>
        </button>

        <h1 className="text-4xl font-bold mb-8 text-center bg-gradient-to-r from-tiffany to-blue-500 bg-clip-text text-transparent">
          🏆 Достижения
        </h1>

        {/* Progress Section */}
        <div className="glass-card p-8 mb-8">
          <h2 className="text-2xl font-semibold text-gray-800 mb-6">Общий прогресс</h2>
          <div className="flex justify-around mb-8">
            <div className="flex flex-col items-center gap-2">
              <span className="text-5xl font-bold bg-gradient-to-r from-tiffany to-blue-500 bg-clip-text text-transparent">
                {completedTasks}
              </span>
              <span className="text-sm text-gray-600">Выполнено</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-5xl font-bold bg-gradient-to-r from-tiffany to-blue-500 bg-clip-text text-transparent">
                {totalTasks}
              </span>
              <span className="text-sm text-gray-600">Всего</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <span className="text-5xl font-bold bg-gradient-to-r from-tiffany to-blue-500 bg-clip-text text-transparent">
                {progress.toFixed(0)}%
              </span>
              <span className="text-sm text-gray-600">Прогресс</span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="relative">
            <div className="h-10 bg-white/10 rounded-[20px] overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-tiffany to-blue-500 rounded-[20px] relative overflow-hidden transition-all duration-1000"
                style={{ width: `${progress}%` }}
              >
                <div className="absolute top-0 right-0 w-[100px] h-full bg-gradient-to-r from-transparent to-white/50 animate-shimmer" />
              </div>
            </div>
          </div>
        </div>

        {/* Achievements Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {achievements.map(achievement => {
            const isUnlocked = completedTasks >= achievement.threshold;
            const progressToNext = Math.min((completedTasks / achievement.threshold) * 100, 100);

            return (
              <div 
                key={achievement.level}
                className={`glass-card p-8 flex flex-col items-center gap-4 text-center transition-all ${
                  isUnlocked ? 'animate-unlock' : 'opacity-50 grayscale'
                }`}
              >
                <div className="glass-icon-3d large">
                  <span>{achievement.icon}</span>
                </div>
                <h3 className="text-xl font-semibold text-gray-800">{achievement.name}</h3>
                <p className="text-sm text-gray-600">{achievement.reward}</p>
                <div className="w-full space-y-2">
                  <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-tiffany to-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${progressToNext}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-500">
                    {completedTasks}/{achievement.threshold}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Achievements;