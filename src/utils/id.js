// Генерация уникальных идентификаторов для сущностей (задачи, папки, заметки...).
//
// Почему не Date.now(): два элемента, созданные в одну миллисекунду, получат
// одинаковый id. crypto.randomUUID() выдаёт гарантированно уникальную строку
// вида "a3f8c2e1-5b9d-4e7a-8c1f-2d6e9b0a4c3f".
//
// Единый источник истины: все id в приложении создаются через эту функцию.
export function createId() {
  // Доступно во всех современных браузерах в защищённом контексте (https и localhost).
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  // Запасной вариант на случай очень старого окружения без crypto.randomUUID.
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
