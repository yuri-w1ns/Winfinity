import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store/useAppStore';
import Mascot, { MASCOT_NAME } from './Mascot';

// Гид для новичка: несколько шагов поверх настоящего интерфейса.
// Нужный элемент подсвечивается «прожектором», рядом карточка с Гиром.
// Элементы помечены атрибутом data-guide (табы, квесты, кнопка «+», и т.д.).
// Если элемента на экране нет (узкий экран, свёрнутый сайдбар), шаг
// показывается карточкой по центру, без подсветки.

const STEPS = [
  {
    mood: 'hi',
    title: `Привет! Я ${MASCOT_NAME}`,
    text: 'Здесь твои дела превращаются в RPG: задачи дают опыт, а персонаж растёт вместе с тобой. Покажу главное, это займёт минуту.',
  },
  {
    target: 'tabs',
    mood: 'hint',
    title: 'Задачи, цели и планы',
    text: 'Задачи — то, что делаешь сегодня или по расписанию (это привычки). Цели — большие результаты. Планы — то, к чему вернёшься позже.',
  },
  {
    target: 'quests',
    mood: 'hint',
    title: 'Квесты дня',
    text: 'Каждый день три небольших задания, два из них на самую слабую характеристику. Закроешь все три — получишь бонус.',
  },
  {
    target: 'add',
    mood: 'hint',
    title: 'Своё дело',
    text: 'Плюс создаёт задачу. Выбери размер (маленькая 10 XP, обычная 20, большая 40) и характеристику, которую она качает.',
  },
  {
    target: 'stats',
    mood: 'hint',
    title: 'Уровень и характеристики',
    text: 'Здоровье, Сила, Разум и Успех растут от дел и понемногу тают без них. Весь опыт копится в уровень.',
    // Тексты для вариантов элемента (атрибут data-guide-hint): на телефоне это
    // кнопка с аватаром, при свёрнутой боковой панели — маленький аватар.
    hintText: {
      mobile: 'Нажми на аватар: там уровень и характеристики. Здоровье, Сила, Разум и Успех растут от дел и понемногу тают без них.',
      collapsed: 'Разверни боковую панель стрелкой сверху: там уровень и характеристики. Здоровье, Сила, Разум и Успех растут от дел и понемногу тают без них.',
    },
  },
  {
    target: 'nav',
    mood: 'hint',
    title: 'Остальное здесь',
    text: 'Фокус — таймер помодоро, который тоже даёт опыт. Наставник — ИИ, который посмотрит на твои дела и выдаст задания. Аналитика и Журнал героя покажут прогресс.',
  },
  {
    mood: 'happy',
    title: 'Готово, погнали!',
    text: 'Начни с одной маленькой задачи прямо сейчас. Пройти гид заново можно в настройках.',
    final: true,
  },
];

const PAD = 8; // отступ подсветки вокруг элемента
const GAP = 14; // расстояние от подсветки до карточки
const MOBILE_QUERY = '(max-width: 767px)';

// Первый видимый элемент с data-guide: у сайдбара и мобильной шапки бывают оба варианта.
function findTarget(name) {
  if (!name) return null;
  for (const el of document.querySelectorAll(`[data-guide="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

export default function OnboardingGuide() {
  const { show, finish } = useAppStore(useShallow((s) => ({
    show: !s.loading && s.onboarded === false,
    finish: s.finishOnboarding,
  })));
  const location = useLocation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState(null);
  const [cardSize, setCardSize] = useState({ w: 0, h: 0 });
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  const cardRef = useRef(null);
  const nextRef = useRef(null);

  const current = STEPS[step];
  const onTasksPage = location.pathname === '/';

  // Все подсветки — на главной: если гид запустили с другой страницы, идём туда.
  useEffect(() => {
    if (show && !onTasksPage) navigate('/');
  }, [show, onTasksPage, navigate]);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Меряем элемент шага и следим за прокруткой и размером окна.
  const measure = useCallback(() => {
    const el = findTarget(current?.target);
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2,
      hint: el.dataset.guideHint,
    });
  }, [current]);

  useLayoutEffect(() => {
    if (!show || !onTasksPage) return undefined;
    findTarget(current?.target)?.scrollIntoView({ block: 'nearest' });
    let frame = requestAnimationFrame(measure);
    // Страница могла ещё дорисоваться (ленивая загрузка, анимация появления).
    const t = setTimeout(measure, 350);
    const onMove = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [show, onTasksPage, current, measure, isMobile]);

  // Размер карточки нужен, чтобы поставить её рядом с подсветкой и не вылезти за экран.
  useEffect(() => {
    const card = cardRef.current;
    if (!show || !onTasksPage || !card) return undefined;
    const ro = new ResizeObserver(() => setCardSize({ w: card.offsetWidth, h: card.offsetHeight }));
    ro.observe(card);
    return () => ro.disconnect();
  }, [show, onTasksPage]);

  useEffect(() => {
    if (show) nextRef.current?.focus();
  }, [show, step]);

  const done = useCallback(() => {
    finish();
    setStep(0);
  }, [finish]);

  useEffect(() => {
    if (!show) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') done();
      if (e.key === 'ArrowRight') setStep((s) => Math.min(s + 1, STEPS.length - 1));
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, done]);

  if (!show || !onTasksPage) return null;

  const startFirstTask = () => {
    done();
    // Открываем то же окно создания, что и кнопка «+».
    setTimeout(() => findTarget('add')?.click(), 0);
  };

  const cardStyle = placeCard(rect, cardSize, isMobile);
  const text = current.hintText?.[rect?.hint] ?? current.text;

  return createPortal(
    <div className="fixed inset-0 z-[10000]" aria-live="polite">
      {/* Затемнение с «дыркой» под нужный элемент; клики по приложению не проходят */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {rect ? (
        <div
          className="absolute rounded-2xl ring-2 ring-white/90 transition-all duration-300 ease-out pointer-events-none"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.55)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-slate-900/55 animate-fade-in" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        className="absolute w-[min(360px,calc(100vw-32px))] p-5 rounded-3xl bg-white shadow-2xl border border-white transition-[top,left] duration-300 ease-out"
        style={cardStyle}
      >
        <div className="flex items-start gap-3">
          <Mascot key={current.mood} mood={current.mood} className="w-16 h-16 flex-shrink-0" />
          <div className="min-w-0">
            <h3 id="guide-title" className="text-base font-bold text-gray-800">{current.title}</h3>
            <p className="text-sm text-gray-600 mt-1 leading-relaxed">{text}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <div className="flex gap-1.5 mr-auto" aria-label={`Шаг ${step + 1} из ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <span key={s.title} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-4 bg-tiffany' : 'w-1.5 bg-gray-300'}`} />
            ))}
          </div>
          {current.final ? (
            <>
              <button type="button" onClick={done} className="px-3 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100">
                Позже
              </button>
              <button
                ref={nextRef}
                type="button"
                onClick={startFirstTask}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 shadow"
              >
                Создать задачу
              </button>
            </>
          ) : (
            <>
              {step === 0 ? (
                <button type="button" onClick={done} className="px-3 py-2 rounded-xl text-sm font-medium text-gray-500 hover:bg-gray-100">
                  Пропустить
                </button>
              ) : (
                <button type="button" onClick={() => setStep(step - 1)} className="px-3 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100">
                  Назад
                </button>
              )}
              <button
                ref={nextRef}
                type="button"
                onClick={() => setStep(step + 1)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 shadow"
              >
                {step === 0 ? 'Показать' : 'Дальше'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Где поставить карточку: рядом с подсветкой, а если места нет — с другой стороны.
// На телефоне — внизу экрана или вверху, если подсвечено что-то внизу.
function placeCard(rect, { w, h }, isMobile) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 16;
  if (!rect) return { top: Math.max(margin, (vh - h) / 2), left: Math.max(margin, (vw - w) / 2) };

  const left = Math.min(Math.max(margin, rect.left + rect.width / 2 - w / 2), vw - w - margin);
  if (isMobile) {
    const targetInLowerHalf = rect.top + rect.height / 2 > vh / 2;
    return {
      left: margin,
      top: targetInLowerHalf ? Math.max(margin, rect.top - GAP - h) : Math.min(vh - h - margin, rect.top + rect.height + GAP),
    };
  }
  const below = rect.top + rect.height + GAP;
  if (below + h <= vh - margin) return { top: below, left };
  const above = rect.top - GAP - h;
  if (above >= margin) return { top: above, left };
  // Высокий элемент (сайдбар): ставим сбоку.
  const side = rect.left + rect.width + GAP + w <= vw - margin ? rect.left + rect.width + GAP : Math.max(margin, rect.left - GAP - w);
  return { top: Math.min(Math.max(margin, rect.top), vh - h - margin), left: side };
}
