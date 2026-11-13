// Название раздела по адресу: показываем его под логотипом в шапке,
// вместо отдельных заголовков на каждой странице.
const SECTION_TITLES = {
  '/': 'Главная',
  '/focus': 'Фокус',
  '/calendar': 'Календарь',
  '/analytics': 'Аналитика',
  '/chat': 'Наставник Гир',
  '/ideas': 'Идеи и заметки',
  '/achievements': 'Журнал героя',
  '/friends': 'Друзья',
  '/settings': 'Настройки',
};

export const sectionTitle = (pathname) => SECTION_TITLES[pathname] ?? '';
