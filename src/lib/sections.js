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

// Адреса приложения (для гостя без входа: всё остальное — 404, а не форма входа).
export const APP_PATHS = Object.keys(SECTION_TITLES);

export const sectionTitle = (pathname) => SECTION_TITLES[pathname] ?? '';
