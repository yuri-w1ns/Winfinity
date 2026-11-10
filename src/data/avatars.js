// Аватарки. Стартовые доступны всем, наградные открываются уровнями:
// одна новая на каждом уровне со 2-го по 14-й — опыт есть на что копить.
export const STARTER_AVATARS = [
  '/icon/avatar-axolotl.webp',
  '/icon/avatar-monster.webp',
  '/icon/avatar-chameleon.webp',
  '/icon/logo-alien.png',
  '/icon/logo-bear.png',
  '/icon/logo-ares.png',
  '/icon/logo-wins.png',
];

export const REWARD_AVATARS = [
  { level: 2, src: '/icon/avatar-fox.webp', name: 'Лис' },
  { level: 3, src: '/icon/avatar-panda.webp', name: 'Панда' },
  { level: 4, src: '/icon/avatar-redpanda.webp', name: 'Красная панда' },
  { level: 5, src: '/icon/avatar-pug.webp', name: 'Мопс' },
  { level: 6, src: '/icon/avatar-owl.webp', name: 'Сова' },
  { level: 7, src: '/icon/avatar-robot.webp', name: 'Робот' },
  { level: 8, src: '/icon/avatar-monkey.webp', name: 'Обезьяна' },
  { level: 9, src: '/icon/avatar-lion.webp', name: 'Лев' },
  { level: 10, src: '/icon/avatar-sloth.webp', name: 'Ленивец' },
  { level: 11, src: '/icon/avatar-dino.webp', name: 'Дракончик' },
  { level: 12, src: '/icon/avatar-frog.webp', name: 'Лягушонок' },
  { level: 13, src: '/icon/avatar-octo.webp', name: 'Осьминожка' },
  { level: 14, src: '/icon/avatar-dino-hoodie.webp', name: 'Дино в худи' },
];

// Какая аватарка открывается ровно на этом уровне (для праздника нового уровня).
export const rewardForLevel = (level) => REWARD_AVATARS.find((a) => a.level === level) || null;
