import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store/useAppStore';
import Mascot, { MASCOT_NAME } from './Mascot';
import { useAuth } from '../../context/authContext';
import { hasPendingCode } from '../../lib/friends';
import { IconClose } from '../Icons';

// Гид для новичка: несколько шагов поверх настоящего интерфейса.
// Нужный элемент подсвечивается «прожектором», рядом карточка с Гиром.
// Элементы помечены атрибутом data-guide (табы, квесты, кнопка «+», и т.д.).
// Если элемента на экране нет (узкий экран, свёрнутый сайдбар), шаг
// показывается карточкой по центру, без подсветки.

// {name} в тексте заменяется на имя, которое человек ввёл на шаге знакомства.
// route — на какой странице показывать шаг (по умолчанию главная).
const STEPS = [
  {
    mood: 'hi',
    title: `Йо! Я ${MASCOT_NAME}`,
    text: 'Твой напарник по прокачке. Здесь дела превращаются в RPG: сделал задачу, получил опыт, персонаж вырос. Давай сначала познакомимся?',
  },
  {
    mood: 'hint',
    title: 'Как тебя звать?',
    text: 'Буду так обращаться к тебе в чате и в приветствиях. Поменять можно в настройках.',
    askName: true,
  },
  {
    target: 'tabs',
    mood: 'hint',
    title: 'Задачи и цели',
    text: 'Задачи — дела на сегодня, на потом или по расписанию (это привычки). Цели — большие штуки, к которым идёшь неделями.',
  },
  {
    target: 'quests',
    mood: 'hint',
    title: 'Квесты дня',
    text: 'Каждый день я подкидываю три задания, два из них на твою самую слабую характеристику. Закроешь все три — будет бонус.',
  },
  {
    target: 'add',
    mood: 'hint',
    title: 'Своё дело',
    text: 'Плюс создаёт задачу. Выбери размер (маленькая 10 XP, обычная 20, большая 40) и что она качает.',
  },
  {
    target: 'stats',
    mood: 'hint',
    title: 'Уровень и характеристики',
    text: 'Здоровье, Сила, Разум и Успех растут от дел и потихоньку тают, если их забросить. Весь опыт копится в уровень.',
    // Тексты для вариантов элемента (атрибут data-guide-hint): на телефоне это
    // кнопка с аватаром, при свёрнутой боковой панели — маленький аватар.
    hintText: {
      mobile: 'Нажми на аватар: там уровень и характеристики. Здоровье, Сила, Разум и Успех растут от дел и тают, если их забросить.',
      collapsed: 'Разверни боковую панель стрелкой сверху: там уровень и характеристики. Здоровье, Сила, Разум и Успех растут от дел и тают, если их забросить.',
    },
  },
  {
    route: '/focus',
    mood: 'hint',
    title: 'Фокус',
    text: 'Это таймер помодоро, {name}. 25 минут работаешь и никуда не залипаешь, потом 5 минут отдыха. Мозг обожает такие спринты, а я ещё и опыт за них начисляю. Ютуб подождёт!',
  },
  {
    route: '/calendar',
    mood: 'hint',
    title: 'Календарь',
    text: 'Тут весь месяц: на какие дни запланированы задачи и что уже сделано. Удобно, чтобы не держать всё в голове.',
  },
  {
    route: '/analytics',
    mood: 'hint',
    title: 'Аналитика',
    text: 'Графики врать не умеют: сколько сделал, какое было настроение, какая характеристика проседает. Загляни сюда в конце недели.',
  },
  {
    route: '/chat',
    mood: 'happy',
    title: 'А это снова я',
    text: 'В чате я вижу твои задачи, опыт и настроение. Попроси задания на день или разбор недели, задания добавляются в список одной кнопкой.',
    // В демо чат закрыт: не обещаем то, чего за карточкой нет.
    guestText: 'С аккаунтом я отвечаю в чате: вижу твои задачи, опыт и настроение и подкидываю задания на день. Создать аккаунт можно в любой момент, всё сделанное в демо перенесётся.',
  },
  {
    route: '/ideas',
    mood: 'hint',
    title: 'Идеи и заметки',
    text: 'Сбрасывай сюда идеи, пока не улетели. Карточки можно перетаскивать, а важную поднять наверх булавкой.',
  },
  {
    route: '/achievements',
    mood: 'hint',
    title: 'Журнал героя',
    text: 'Все твои победы с датами и цифрами. Пара достижений секретные, их придётся найти самому.',
  },
  {
    mood: 'happy',
    title: 'Готово, {name}, погнали!',
    text: 'Начни с одной маленькой задачи прямо сейчас. Пройти мою экскурсию заново можно в настройках.',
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
  const { show, finish, userName, setUserName } = useAppStore(useShallow((s) => ({
    show: !s.loading && s.onboarded === false,
    finish: s.finishOnboarding,
    userName: s.userName,
    setUserName: s.setUserName,
  })));
  const [nameDraft, setNameDraft] = useState(null); // null — ещё не трогали, показываем текущее имя
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  // Откуда человек пришёл (например, по ссылке-приглашению /friends?code=…):
  // гид водит по страницам, а в конце возвращает туда, а не на главную.
  const returnTo = useRef(null);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState(null);
  const [cardSize, setCardSize] = useState({ w: 0, h: 0 });
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  const cardRef = useRef(null);
  const nextRef = useRef(null);

  const current = STEPS[step];
  const stepRoute = current.route ?? '/';
  // onTasksPage — «гид на нужной странице»: шаг ждёт, пока она откроется.
  const onTasksPage = location.pathname === stepRoute;

  // Запоминаем адрес до первого перехода гида (эффекты идут по порядку).
  useEffect(() => {
    if (!show || returnTo.current !== null) return;
    const here = location.pathname + location.search;
    returnTo.current = here !== '/' ? here : hasPendingCode() ? '/friends' : '/';
  }, [show, location]);

  // Каждый шаг на своей странице: гид сам переходит туда.
  useEffect(() => {
    if (show && !onTasksPage) navigate(stepRoute);
  }, [show, onTasksPage, stepRoute, navigate]);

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
    // На шаге с именем фокус в поле (autoFocus), на остальных — на «Дальше».
    if (show && !current.askName) nextRef.current?.focus();
  }, [show, step, current]);

  const done = useCallback((to) => {
    const target = to || returnTo.current || '/';
    returnTo.current = null;
    finish();
    setStep(0);
    navigate(target);
  }, [finish, navigate]);

  const name = (nameDraft ?? userName ?? '').trim();
  const fill = (str) => str.replace('{name}', name || 'герой');
  const next = () => {
    if (current.askName && name && name !== userName) setUserName(name.slice(0, 50));
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  useEffect(() => {
    if (!show) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') done();
      // В поле имени стрелки двигают курсор, а не листают гид.
      if (e.target instanceof HTMLInputElement) return;
      // Вперёд — как кнопка «Дальше»: с её проверкой имени и сохранением.
      // На последнем шаге стрелка ничего не создаёт.
      if (e.key === 'ArrowRight' && !current.final) nextRef.current?.click();
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(s - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, done, current]);

  if (!show || !onTasksPage) return null;

  const startFirstTask = () => {
    done('/');
    // Открываем то же окно создания, что и кнопка «+».
    setTimeout(() => findTarget('add')?.click(), 0);
  };

  const cardStyle = placeCard(rect, cardSize, isMobile);
  const text = fill(current.hintText?.[rect?.hint] ?? (user?.isDemo && current.guestText) ?? current.text);
  // Шаг на другой странице: затемняем слабее, чтобы страницу было видно за карточкой.
  const pageStep = Boolean(current.route);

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
        <div className={`absolute inset-0 animate-fade-in ${pageStep ? 'bg-slate-900/25' : 'bg-slate-900/55'}`} />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        className="absolute w-[min(360px,calc(100vw-32px))] p-5 rounded-3xl bg-white shadow-2xl border border-white transition-[top,left] duration-300 ease-out"
        style={cardStyle}
      >
        {/* Закрыть гид можно на любом шаге, не только на первом */}
        <button type="button" onClick={() => done()} aria-label="Закрыть гид"
          className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100">
          <IconClose className="w-4 h-4" />
        </button>
        <div className="flex items-start gap-3 pr-6">
          <Mascot key={current.mood} mood={current.mood} className="w-16 h-16 flex-shrink-0" />
          <div className="min-w-0">
            <h3 id="guide-title" className="text-base font-bold text-gray-800">{fill(current.title)}</h3>
            <p className="text-sm text-gray-600 mt-1 leading-relaxed">{text}</p>
          </div>
        </div>

        {current.askName && (
          <form onSubmit={(e) => { e.preventDefault(); if (name) next(); }}>
            <input
              type="text"
              autoFocus
              value={nameDraft ?? userName ?? ''}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={50}
              placeholder="Твоё имя или ник"
              aria-label="Имя"
              className="mt-4 w-full px-4 py-2.5 rounded-xl bg-gray-100 text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </form>
        )}

        <div className="mt-4 flex items-center gap-2">
          <div className="flex gap-1.5 mr-auto" aria-label={`Шаг ${step + 1} из ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <span key={s.title} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-4 bg-brand-500' : 'w-1.5 bg-gray-300'}`} />
            ))}
          </div>
          {current.final ? (
            <>
              <button type="button" onClick={() => done()} className="px-3 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100">
                Позже
              </button>
              <button
                ref={nextRef}
                type="button"
                onClick={startFirstTask}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow"
              >
                Создать задачу
              </button>
            </>
          ) : (
            <>
              {step === 0 ? (
                <button type="button" onClick={() => done()} className="px-3 py-2 rounded-xl text-sm font-medium text-gray-500 hover:bg-gray-100">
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
                onClick={next}
                disabled={current.askName && !name}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:bg-gray-200 disabled:text-gray-400 shadow"
              >
                {step === 0 ? 'Давай' : 'Дальше'}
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
