// Страница «Конфиденциальность»: открывается и без входа (ссылка с экрана входа).
// Простыми словами: что храним, куда отправляем и как всё удалить.
const SECTIONS = [
  {
    title: 'Что мы храним',
    items: [
      'Email и пароль для входа. Пароль хранится только в виде хеша, его никто не видит.',
      'Твои задачи, цели, привычки, идеи, отметки настроения и историю выполнений.',
      'Имя, фото профиля и фон, если ты их загрузил.',
    ],
  },
  {
    title: 'Где это лежит',
    items: [
      'Данные хранятся в Supabase (база и файлы). Доступ к ним есть только у твоего аккаунта: это проверяет сама база.',
      'В демо-режиме всё лежит только в этом браузере и никуда не отправляется.',
    ],
  },
  {
    title: 'Наставник (ИИ)',
    items: [
      'Когда ты пишешь наставнику, твоё сообщение и краткая сводка (задачи, привычки, настроение за последние дни) отправляются в Google Gemini, чтобы получить ответ.',
      'Если не пишешь наставнику, ничего в ИИ не уходит. «Выводы» в аналитике считаются прямо в приложении.',
    ],
  },
  {
    title: 'Чего мы не делаем',
    items: [
      'Не продаём и не передаём данные рекламщикам.',
      'Не ставим рекламные трекеры.',
    ],
  },
  {
    title: 'Как всё удалить',
    items: [
      '«Настройки» → «Опасная зона» → «Удалить аккаунт». Аккаунт, все данные и загруженные картинки удаляются сразу и навсегда.',
      'Вопросы можно задать через раздел Issues в репозитории проекта на GitHub.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="selectable fixed inset-0 overflow-y-auto bg-gradient-to-br from-cyan-100 via-blue-100 to-indigo-200">
      <div className="max-w-2xl mx-auto px-4 py-10 sm:py-16">
        <a href="/" className="text-sm font-semibold text-brand-500 hover:underline">← В приложение</a>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 mt-4">Конфиденциальность</h1>
        <p className="text-sm text-gray-500 mt-1">Коротко и без юридического языка.</p>
        <div className="mt-6 space-y-4">
          {SECTIONS.map((s) => (
            <section key={s.title} className="p-5 rounded-2xl bg-white/75 border border-white/80 shadow-sm">
              <h2 className="font-semibold text-gray-800 mb-2">{s.title}</h2>
              <ul className="space-y-1.5 text-sm text-gray-600 list-disc pl-5">
                {s.items.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
