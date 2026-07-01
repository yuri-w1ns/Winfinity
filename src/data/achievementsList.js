
// SVG Icons for Achievements
const Icons = {
    flag: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 21v-8a2 2 0 012-2h10a2 2 0 012 2v8m2-2h-2m2 4h-2m-2-4h-2m2 4h-2m-2-4h-2m0 0l-2-2m2 2l-2 2m2-2h-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2m-6 4h4m-4 4h4m-4 4h4m-4-12h4m-4 4h4" /><path stroke-linecap="round" stroke-linejoin="round" d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /></svg>`,
    run: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>`, // Using Zap for "Action/Speed"
    star: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>`,
    medal: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`, // Check badge
    fire: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /><path stroke-linecap="round" stroke-linejoin="round" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" /></svg>`,
    calendar: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>`,
    calendarCheck: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>`,
    brain: `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>`
};

export const ACHIEVEMENTS = [
    {
        id: 'first_blood',
        title: 'Первый шаг',
        description: 'Выполните свою первую задачу',
        icon: Icons.flag,
        condition: (stats) => stats.totalCompleted >= 1
    },
    {
        id: 'warming_up',
        title: 'Разогрев',
        description: 'Выполните 10 задач',
        icon: Icons.run,
        condition: (stats) => stats.totalCompleted >= 10
    },
    {
        id: 'level_5',
        title: 'Пятилетка',
        description: 'Достигните 5 уровня',
        icon: Icons.star,
        condition: (stats) => stats.level >= 5
    },
    {
        id: 'level_10',
        title: 'Серьезный уровень',
        description: 'Достигните 10 уровня',
        icon: Icons.medal,
        condition: (stats) => stats.level >= 10
    },
    {
        id: 'high_productivity',
        title: 'Монстр продуктивности',
        description: 'Выполните 10 задач за один день',
        icon: Icons.fire,
        condition: (stats) => stats.completedToday >= 10
    },
    {
        id: 'streak_3',
        title: 'Постоянство',
        description: 'Держите серию 3 дня подряд',
        icon: Icons.calendar,
        condition: (stats) => stats.weekStreak >= 3 // weekStreak в данном случае это дни
    },
    {
        id: 'streak_7',
        title: 'Недельный марафон',
        description: 'Держите серию 7 дней подряд',
        icon: Icons.calendarCheck,
        condition: (stats) => stats.weekStreak >= 7
    },
    {
        id: 'mind_master',
        title: 'Мыслитель',
        description: 'Наберите 50 очков Разума',
        icon: Icons.brain,
        condition: (stats) => stats.mind.current >= 50
    }
];
