// Каталог ежедневных квестов. Каждый день система выдаёт 3 из них:
// 2 на самую слабую характеристику и 1 на случайную другую.
// На этапе с ИИ квесты будет подбирать модель, а этот каталог останется запасным.
// id не меняем: по нему квест отмечается в журнале выполнений.
export const QUEST_CATALOG = [
  // ❤️ Здоровье
  { id: 'h_water', statType: 'health', icon: '💧', title: 'Выпить 2 литра воды' },
  { id: 'h_sleep', statType: 'health', icon: '😴', title: 'Лечь спать до 23:30' },
  { id: 'h_walk', statType: 'health', icon: '🚶', title: 'Прогулка 30 минут' },
  { id: 'h_veggies', statType: 'health', icon: '🥗', title: 'Съесть овощи или фрукты' },
  { id: 'h_screen', statType: 'health', icon: '📵', title: 'Час без телефона перед сном' },
  { id: 'h_stretch', statType: 'health', icon: '🧘', title: '10 минут растяжки' },
  // 💪 Сила
  { id: 's_pushups', statType: 'strength', icon: '💪', title: '30 отжиманий за день' },
  { id: 's_squats', statType: 'strength', icon: '🦵', title: '50 приседаний' },
  { id: 's_plank', statType: 'strength', icon: '⏱️', title: 'Планка 2 минуты суммарно' },
  { id: 's_workout', statType: 'strength', icon: '🏋️', title: 'Тренировка 20+ минут' },
  { id: 's_stairs', statType: 'strength', icon: '🪜', title: 'Подняться по лестнице вместо лифта' },
  { id: 's_run', statType: 'strength', icon: '🏃', title: 'Пробежка или кардио 15 минут' },
  // 🧠 Разум
  { id: 'm_read', statType: 'mind', icon: '📚', title: 'Прочитать 10 страниц' },
  { id: 'm_learn', statType: 'mind', icon: '🎓', title: '30 минут учёбы без отвлечений' },
  { id: 'm_english', statType: 'mind', icon: '🇬🇧', title: '15 минут английского' },
  { id: 'm_journal', statType: 'mind', icon: '✍️', title: 'Записать 3 мысли за день' },
  { id: 'm_nofeed', statType: 'mind', icon: '🚫', title: 'Не открывать ленту соцсетей до обеда' },
  { id: 'm_code', statType: 'mind', icon: '💻', title: 'Разобрать один кусок кода до конца' },
  // 🌟 Успех
  { id: 'u_hardest', statType: 'success', icon: '🎯', title: 'Сделать самую сложную задачу первой' },
  { id: 'u_plan', statType: 'success', icon: '🗓️', title: 'Спланировать завтрашний день' },
  { id: 'u_deepwork', statType: 'success', icon: '🔥', title: '45 минут глубокой работы' },
  { id: 'u_inbox', statType: 'success', icon: '📥', title: 'Разобрать входящие и заметки' },
  { id: 'u_project', statType: 'success', icon: '🚀', title: 'Шаг в личном проекте' },
  { id: 'u_finish', statType: 'success', icon: '✅', title: 'Закончить одно отложенное дело' },
].map((q) => ({ statBonus: 3, xp: 15, ...q }));
