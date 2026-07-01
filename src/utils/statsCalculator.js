// Расчет уровня на основе общего опыта
export const calculateLevel = (totalXP) => {
  // Формула: level = sqrt(XP / 100)
  // 100 XP = 1 lvl, 400 XP = 2 lvl, 900 XP = 3 lvl и т.д.
  return Math.floor(Math.sqrt(totalXP / 100)) + 1;
};

// XP для следующего уровня
export const getXPForNextLevel = (currentLevel) => {
  return (currentLevel * currentLevel) * 100;
};

// Прогресс до следующего уровня (0-100%)
export const getLevelProgress = (totalXP) => {
  const currentLevel = calculateLevel(totalXP);
  const currentLevelXP = ((currentLevel - 1) * (currentLevel - 1)) * 100;
  const nextLevelXP = getXPForNextLevel(currentLevel);
  const xpInCurrentLevel = totalXP - currentLevelXP;
  const xpNeededForLevel = nextLevelXP - currentLevelXP;

  return Math.min(100, Math.floor((xpInCurrentLevel / xpNeededForLevel) * 100));
};

// Получение звания на основе уровня (Космическая продуктивность)
export const getTitleForLevel = (level) => {
  if (level >= 50) return 'Сверхновая Продуктивности'; // Productivity Supernova
  if (level >= 30) return 'Галактический Архитектор'; // Galactic Architect
  if (level >= 20) return 'Повелитель Орбиты'; // Orbit Master
  if (level >= 15) return 'Командор Звездного Флота'; // Star Fleet Commander
  if (level >= 10) return 'Капитан Крейсера'; // Cruiser Captain
  if (level >= 7) return 'Пилот Гиперпрыжка'; // Hyperspace Pilot
  if (level >= 4) return 'Астронавт Эффективности'; // Efficiency Astronaut
  if (level >= 2) return 'Космический Кадет'; // Space Cadet
  return 'Наблюдатель'; // Observer
};

// Расчет статов на основе выполненных задач - НОВАЯ ЛОГИКА
export const calculateStats = (tasks, goals, plans) => {
  const allItems = [...tasks, ...goals, ...plans];
  const completed = allItems.filter(item => item.completed);

  // Инициализируем статы
  const stats = {
    health: 0,
    strength: 0,
    mind: 0,
    success: 0
  };

  // Задачи за последние 7 дней (для здоровья)
  const now = Date.now();
  const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);

  // Суммируем бонусы от ВЫПОЛНЕННЫХ задач
  completed.forEach(item => {
    if (!item.statType || !item.statBonus) return; // Пропускаем старые задачи без RPG-полей

    const bonus = item.statBonus || 0;
    const completedDate = new Date(item.completedAt || item.createdAt || now).getTime();
    const isRecent = completedDate > sevenDaysAgo;

    // Добавляем бонус к соответствующему стату
    switch (item.statType) {
      case 'health':
        // Здоровье учитывает только последние 7 дней
        if (isRecent) {
          stats.health += bonus;
        }
        break;
      case 'strength':
        stats.strength += bonus;
        break;
      case 'mind':
        stats.mind += bonus;
        break;
      case 'success':
        stats.success += bonus;
        break;
    }
  });

  // Ограничиваем максимум в 100
  return {
    health: { current: Math.min(100, stats.health), max: 100 },
    strength: { current: Math.min(100, stats.strength), max: 100 },
    mind: { current: Math.min(100, stats.mind), max: 100 },
    success: { current: Math.min(100, stats.success), max: 100 }
  };
};

// Расчет серии (streak) - сколько дней подряд выполнялись задачи
export const calculateStreak = (allItems) => {
  const completed = allItems.filter(item => item.completed && item.completedAt);

  if (completed.length === 0) return 0;

  // Сортируем по дате выполнения (новые первые)
  const sorted = completed.sort((a, b) => {
    const dateA = new Date(a.completedAt).getTime();
    const dateB = new Date(b.completedAt).getTime();
    return dateB - dateA;
  });

  let streak = 0;
  let currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);

  for (let i = 0; i < sorted.length; i++) {
    const itemDate = new Date(sorted[i].completedAt);
    itemDate.setHours(0, 0, 0, 0);

    const diffDays = Math.floor((currentDate - itemDate) / (1000 * 60 * 60 * 24));

    if (diffDays === streak) {
      streak++;
      currentDate = itemDate;
    } else if (diffDays > streak) {
      break;
    }
  }

  return streak;
};

// Расчет опыта за выполнение задачи - используем поле xpReward
export const getXPForTask = (task) => {
  // Приоритет: используем xpReward из задачи
  if (task.xpReward !== undefined) {
    return task.xpReward;
  }

  // Fallback на старую логику (для задач без xpReward)
  let xp = 10; // Базовый XP

  if (task.type === 'goal') xp += 20;
  if (task.type === 'plan') xp += 15;

  if (task.difficulty === 'hard') xp *= 2;
  if (task.difficulty === 'medium') xp *= 1.5;

  return Math.floor(xp);
};

// Получить прогресс выполнения ТОЛЬКО ЗАДАЧ за сегодня
export const getTodayProgress = (tasks, goals, plans) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTime = today.getTime();

  // Фильтруем ТОЛЬКО задачи (tasks), созданные сегодня
  const todayTasks = tasks.filter(task => {
    if (!task.createdAt) return false;
    const taskDate = new Date(task.createdAt);
    taskDate.setHours(0, 0, 0, 0);
    return taskDate.getTime() === todayTime;
  });

  const completed = todayTasks.filter(task => task.completed).length;
  const total = todayTasks.length;

  return {
    completed,
    total: total || 0,
    percentage: total > 0 ? Math.floor((completed / total) * 100) : 0
  };
};
