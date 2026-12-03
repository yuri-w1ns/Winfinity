import { create } from 'zustand';
import { supabase } from '../lib/supabaseClient';
import {
  itemToRow, rowToItem, folderToRow, rowToFolder, syncCollection,
  completionToRow, rowToCompletion, moodToRow, rowToMood,
  rowToEvent, noteToRow, rowToNote, dbFeatures, sortNotesByPosition,
} from '../lib/dbSync';
import {
  legacyKeys, legacyEventsToList, legacyNotesToList, legacyAchievementsToList, mergeById,
} from '../lib/legacyLocal';
import { completionForItem, findMissedHabitPenalties } from '../lib/completions';
import { readJSON, writeJSON, GUEST_KEYS } from '../lib/localStore';
import { capXP } from '../lib/gameRules';
import { eventToTask } from '../lib/itemLogic';
import { readGuestData, importableCompletions } from '../lib/guestImport';
import { createSyncQueue, throwOnError } from '../lib/syncQueue';

// ============================================================
//  Единое хранилище данных приложения (Zustand).
//
//  Зачем: раньше задачи, папки и профиль жили в трёх хуках с useState,
//  а чтобы сеттер знал «прошлое» значение, рядом держали копии в useRef.
//  Хранилище даёт get() — всегда актуальное состояние, без рефов, — и
//  любой компонент может взять нужное напрямую, без прокидывания пропсов.
//
//  Правило: UI обновляется сразу (оптимистично), а база догоняет в фоне.
//  Если запись в базу упала — кладём текст ошибки в syncError,
//  и пользователь видит плашку (SyncErrorBanner), а не тихую потерю данных.
// ============================================================

// Фон по умолчанию лежит у нас (public/bg): webp ~270 КБ, а для телефона и как
// заглушка на время загрузки — заранее размытая копия на 8 КБ.
// «-v1» в имени: при замене картинки меняем номер, и браузер скачает новую,
// хотя старую мы разрешили кешировать навсегда (vercel.json).
export const DEFAULT_BACKGROUND = '/bg/marble-v1.webp';
export const DEFAULT_BACKGROUND_BLUR = '/bg/marble-blur-v1.webp';
// Фон по умолчанию для тёмной темы — третий из готовых («Космос 2»).
export const DEFAULT_DARK_BACKGROUND = '/bg/bg_2.jpg';
// backgroundImage: null — профиль ещё грузится (показываем нейтральный градиент),
// '' — фон не выбран сам, и тогда он следует за темой; иначе — выбранная картинка.
export const effectiveBackground = (image, theme) => {
  if (image == null) return null;
  return image || (theme === 'dark' ? DEFAULT_DARK_BACKGROUND : DEFAULT_BACKGROUND);
};
// Прежний фон по умолчанию остаётся среди готовых.
export const GRADIENT_BACKGROUND = 'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1920&q=70';

// Ключ коллекции в хранилище -> значение колонки type в базе.
export const ITEM_TYPES = { tasks: 'task', goals: 'goal' };

const emptyData = {
  tasks: [],
  goals: [],
  folders: [],
  completions: [], // журнал выполнений (основа привычек, характеристик и аналитики)
  moods: [], // настроение по дням: { day, mood 1..5, energy 1..5, note }
  notes: [], // идеи: { id, title, content, createdAt }
  achievements: [], // id открытых достижений
  // Отчёт «пока тебя не было»: штрафы за пропущенные привычки, начисленные при входе.
  // Показываем его, а не снимаем опыт молча. null — показывать нечего.
  awayReport: null,
  userName: '',
  totalXP: 0,
  userAvatar: null,
  // null = «ещё не знаем»: пока профиль грузится, рисуем нейтральный фон,
  // а не дефолтную картинку, которая потом резко сменится на свою.
  backgroundImage: null,
  // Гид для новичка пройден? null — ещё не знаем (идёт загрузка), false — показать гид.
  onboarded: null,
  // Гид показали в этой сессии: окно настроения сегодня уже не открываем, хватит окон.
  guideShownNow: false,
};

// Кэш профиля в браузере: при следующем заходе свой фон, аватар и имя
// показываются сразу, ещё до ответа базы.
const profileCacheKey = (userId) => `winfinity_profile_cache_${userId}`;
// Большие картинки в data URL (если Storage не сработал) в кэш не кладём:
// localStorage маленький, около 5 МБ на сайт.
const MAX_CACHED_IMAGE_LENGTH = 300_000;
const cacheableImage = (value) =>
  typeof value === 'string' && value.length <= MAX_CACHED_IMAGE_LENGTH ? value : null;

function writeProfileCache(userId, profile) {
  if (!userId) return;
  writeJSON(profileCacheKey(userId), {
    userName: profile.userName,
    totalXP: profile.totalXP,
    userAvatar: cacheableImage(profile.userAvatar),
    backgroundImage: cacheableImage(profile.backgroundImage),
  });
}

function readProfileCache(userId) {
  const cached = readJSON(profileCacheKey(userId), null);
  if (!cached || typeof cached !== 'object') return {};
  const result = {};
  if (typeof cached.userName === 'string' && cached.userName) result.userName = cached.userName;
  if (Number.isFinite(cached.totalXP)) result.totalXP = cached.totalXP;
  if (typeof cached.userAvatar === 'string') result.userAvatar = cached.userAvatar;
  if (typeof cached.backgroundImage === 'string') result.backgroundImage = cached.backgroundImage;
  return result;
}

// Порядок папок пока хранится локально (в базе нет колонки порядка).
const folderOrderKey = (userId) => `winfinity_folder_order_${userId}`;
// Порядок идей (закреп и перетаскивание) — так же локально.
const noteOrderKey = (userId) => `winfinity_note_order_${userId}`;

// Supabase отдаёт максимум 1000 строк за запрос — забираем всё постранично.
async function fetchAll(buildQuery, pageSize = 1000) {
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) return { data: rows, error };
    rows.push(...data);
    if (data.length < pageSize) return { data: rows, error: null };
  }
}

// Гость, у которого ещё нет журнала (данные до этапа 3): переносим выполненные
// разовые задачи в журнал, опыт при этом не трогаем — он уже начислен.
function migrateGuestCompletions(items) {
  return items
    .filter((i) => i.completed)
    .map((i) => completionForItem(i, new Date(i.completedAt || i.createdAt || Date.now())));
}

// unknown — куда ставить то, чего нет в сохранённом порядке (новое с другого устройства).
const sortBySavedOrder = (folders, order, unknown = Infinity) => {
  if (!Array.isArray(order)) return folders;
  const pos = (id) => {
    const i = order.indexOf(id);
    return i === -1 ? unknown : i;
  };
  return [...folders].sort((a, b) => pos(a.id) - pos(b.id));
};

// Первый найденный старый ключ localStorage с данными (см. legacyKeys).
const readLegacy = (keys) => {
  for (const key of keys) {
    const value = readJSON(key, null);
    if (value != null) return value;
  }
  return null;
};
const removeKeys = (keys) => keys.forEach((key) => localStorage.removeItem(key));

const objectsOnly = (list) => (Array.isArray(list) ? list.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) : []);

// Очередь фоновых записей (повторы, парковка при обрыве связи) — см. lib/syncQueue.js.
// Состояние очереди отражаем в сторе: syncError и syncPending видит плашка.
let setRef = () => {};
const syncQueue = createSyncQueue({
  onState: ({ pending, error }) => setRef({
    syncPending: pending,
    ...(error !== undefined ? { syncError: error } : {}),
  }),
});
export const hasUnsavedChanges = () => syncQueue.hasUnsaved();
// Подписка вешается один раз за жизнь страницы.
let syncListeners = false;
function listenForReconnect() {
  if (syncListeners || typeof window === 'undefined') return;
  syncListeners = true;
  // Сеть вернулась — сразу дозаписываем.
  window.addEventListener('online', () => syncQueue.retry());
  // И на всякий случай раз в 30 секунд, пока есть что дозаписать.
  setInterval(() => { if (syncQueue.pendingCount()) syncQueue.retry(); }, 30000);
  // Закрыть вкладку с несохранёнными изменениями — браузер переспросит.
  window.addEventListener('beforeunload', (e) => {
    if (!syncQueue.hasUnsaved()) return;
    e.preventDefault();
    e.returnValue = '';
  });
}

export const useAppStore = create((set, get) => {
  setRef = set;
  return {
  ...emptyData,
  user: null,
  isLocal: true,
  loading: false,
  syncError: null,
  syncPending: 0, // сколько записей ждут повтора

  clearSyncError: () => set({ syncError: null }),
  // Дождаться, пока все фоновые записи будут обработаны (перед RPC, которые на них опираются).
  waitForSync: () => syncQueue.settle(),
  // Повторить запаркованные записи (кнопка на плашке).
  retrySync: () => syncQueue.retry(),
  dismissAwayReport: () => set({ awayReport: null }),

  // Фоновая запись в базу. Записи идут строго по очереди: иначе отметка
  // «выполнено» могла бы долететь раньше, чем сама только что созданная задача.
  // Временный сбой повторяется, а ошибку очередь показывает пользователю.
  runSync: (write) => {
    listenForReconnect();
    return syncQueue.push(write);
  },

  // ---------- Загрузка при входе / смене пользователя ----------
  load: async (user) => {
    if (!user) {
      syncQueue.reset();
      set({ ...emptyData, user: null, isLocal: true, loading: false });
      return;
    }
    // Тот же пользователь (Supabase обновил токен и прислал новый объект) — не перезагружаем.
    if (get().user?.id === user.id) {
      set({ user });
      return;
    }
    // Другой аккаунт: недописанные записи прошлого не должны уйти под новым входом.
    syncQueue.reset();
    // Гость (или нет Supabase) — всё живёт только в localStorage.
    const isLocal = !supabase || Boolean(user.isDemo);
    const defaultName = user.email ? user.email.split('@')[0] : 'Герой';
    set({
      ...emptyData, user, isLocal, userName: defaultName, loading: true, syncError: null,
      ...(isLocal ? {} : readProfileCache(user.id)),
    });

    // Любая ошибка при загрузке (битые данные в браузере, обрыв сети) раньше
    // оставляла вечный скелетон: loading так и не сбрасывался.
    try {
      const applyItems = (items) => ({
        // Бывшие «Планы» теперь обычные задачи (у гостя тип перепишется при следующем сохранении,
        // в базе — миграцией, этап 11).
        tasks: items.filter((i) => i.type !== 'goal').map((i) => (i.type === 'task' ? i : { ...i, type: 'task' })),
        goals: items.filter((i) => i.type === 'goal'),
      });

      if (isLocal) {
        // В localStorage может лежать что угодно (ручная правка, старая версия):
        // берём только объекты, мусорные элементы отбрасываем.
        const safeItems = objectsOnly(readJSON(GUEST_KEYS.items, []));
        const folders = objectsOnly(readJSON(GUEST_KEYS.folders, []));
        const rawProfile = readJSON(GUEST_KEYS.profile, {});
        const profile = rawProfile && typeof rawProfile === 'object' ? rawProfile : {};
        const moods = objectsOnly(readJSON(GUEST_KEYS.moods, []));
        let completions = readJSON(GUEST_KEYS.completions, null);
        if (Array.isArray(completions)) {
          completions = objectsOnly(completions);
        } else {
          completions = migrateGuestCompletions(safeItems);
          writeJSON(GUEST_KEYS.completions, completions);
        }
        // Календарь, идеи и достижения гостя: новый ключ, а если его нет — старый формат.
        const legacy = legacyKeys(user.id);
        const guestList = (key, legacyKeyList, convert) => {
          const saved = readJSON(key, null);
          if (Array.isArray(saved)) return saved.filter((x) => x != null);
          const converted = convert(readLegacy(legacyKeyList));
          writeJSON(key, converted);
          return converted;
        };
        // Старые события календаря становятся задачами с датой (один раз).
        const oldEvents = guestList(GUEST_KEYS.events, legacy.events, legacyEventsToList);
        let allItems = safeItems;
        if (oldEvents.length) {
          allItems = mergeById(safeItems, oldEvents.map(eventToTask));
          writeJSON(GUEST_KEYS.items, allItems);
          writeJSON(GUEST_KEYS.events, []);
        }
        set({
          ...applyItems(allItems),
          completions,
          notes: guestList(GUEST_KEYS.notes, legacy.notes, legacyNotesToList),
          achievements: guestList(GUEST_KEYS.achievements, legacy.achievements, legacyAchievementsToList),
          moods,
          folders,
          userName: profile.name || defaultName,
          totalXP: Number(profile.total_xp) || 0,
          userAvatar: profile.avatar ?? null,
          backgroundImage: profile.background || '',
          // Гостю, у которого уже есть дела (пришёл до появления гида), гид не навязываем.
          onboarded: Boolean(profile.onboarded_at) || safeItems.length > 0,
          loading: false,
        });
        get().applyMissedHabitPenalties();
        return;
      }

      const [itemsRes, foldersRes, profileRes, completionsRes, moodsRes, eventsRes, notesRes, achievementsRes, notePositionRes] = await Promise.all([
        fetchAll(() => supabase.from('items').select('*').order('sort_order', { ascending: true })),
        supabase.from('folders').select('*').order('created_at', { ascending: true }),
        // '*', а не список колонок: если фронт выкатился раньше миграции базы, запрос не упадёт.
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        fetchAll(() => supabase.from('completions').select('*').order('completed_at', { ascending: true })),
        fetchAll(() => supabase.from('moods').select('*').order('day', { ascending: true })),
        fetchAll(() => supabase.from('calendar_events').select('*').order('created_at', { ascending: true })),
        fetchAll(() => supabase.from('notes').select('*').order('created_at', { ascending: false })),
        supabase.from('achievements').select('achievement_id'),
        // Есть ли в базе колонка порядка заметок (миграция «Этап 14»).
        supabase.from('notes').select('position').limit(1),
      ]);

      // Пока грузили, пользователь мог выйти или смениться — тогда результат не нужен.
      if (get().user?.id !== user.id) return;

      const error = itemsRes.error || foldersRes.error || profileRes.error || completionsRes.error || moodsRes.error
        || eventsRes.error || notesRes.error || achievementsRes.error;
      const profile = profileRes.data || {};
      dbFeatures.notePosition = !notePositionRes?.error;
      const loadedNotes = (notesRes.data || []).map(rowToNote);
      set({
        ...applyItems((itemsRes.data || []).map(rowToItem)),
        completions: (completionsRes.data || []).map(rowToCompletion),
        moods: (moodsRes.data || []).map(rowToMood),
        // Порядок заметок — из базы; пока миграции нет, из этого браузера.
        // Новые заметки без места в порядке — наверх, как свежие.
        notes: dbFeatures.notePosition
          ? sortNotesByPosition(loadedNotes)
          : sortBySavedOrder(loadedNotes, readJSON(noteOrderKey(user.id), null), -1),
        achievements: (achievementsRes.data || []).map((r) => r.achievement_id),
        folders: sortBySavedOrder(
          (foldersRes.data || []).map(rowToFolder),
          readJSON(folderOrderKey(user.id), null),
        ),
        userName: profile.name || defaultName,
        totalXP: profile.total_xp ?? 0,
        userAvatar: profile.avatar ?? null,
        backgroundImage: profile.background || '',
        // Нет колонки (база ещё не обновлена) или ошибка загрузки — гид не показываем.
        onboarded: Boolean(error) || !('onboarded_at' in profile) || Boolean(profile.onboarded_at),
        loading: false,
        syncError: error ? `Не удалось загрузить данные: ${error.message}` : null,
      });
      // Штрафы и перенос старых данных — только по полностью загруженным данным.
      if (!error) {
        get().saveProfileCache();
        get().applyMissedHabitPenalties();
        get().importLegacyLocalData();
        // События, которые база ещё не перенесла (или создала старая вкладка), — в задачи.
        if (eventsRes.data?.length) get().moveEventsToTasks(eventsRes.data.map(rowToEvent));
      }
    } catch (err) {
      console.error('Не удалось загрузить данные:', err);
      if (get().user?.id === user.id) {
        set({ loading: false, onboarded: true, syncError: `Не удалось загрузить данные: ${err?.message || err}` });
      }
    }
  },

  // События календаря -> задачи с датой: добавляем задачи и удаляем события из базы.
  moveEventsToTasks: (events) => {
    const { user, runSync } = get();
    const known = new Set([...get().tasks, ...get().goals].map((i) => i.id));
    const fresh = events.map(eventToTask).filter((t) => t.title && !known.has(t.id));
    if (fresh.length) set({ tasks: [...fresh, ...get().tasks] });
    runSync(async () => {
      if (fresh.length) {
        const { error } = await supabase.from('items').upsert(fresh.map((t) => itemToRow(t, user.id, 'task')));
        if (error) throw new Error(`Перенос событий: ${error.message}`);
      }
      const { error } = await supabase.from('calendar_events').delete().in('id', events.map((e) => e.id));
      if (error) throw new Error(`Перенос событий: ${error.message}`);
    });
  },

  // Разовый перенос календаря, идей и достижений из localStorage в базу.
  // Старые ключи удаляем только после успешной записи.
  importLegacyLocalData: () => {
    const { user, runSync } = get();
    const keys = legacyKeys(user.id);
    const events = legacyEventsToList(readLegacy(keys.events));
    const notes = legacyNotesToList(readLegacy(keys.notes));
    const achievements = legacyAchievementsToList(readLegacy(keys.achievements))
      .filter((id) => !get().achievements.includes(id));
    if (!events.length && !notes.length && !achievements.length) {
      removeKeys([...keys.events, ...keys.notes, ...keys.achievements]);
      return;
    }
    if (events.length) get().moveEventsToTasks(events);
    set({
      notes: mergeById(get().notes, notes),
      achievements: [...get().achievements, ...achievements],
    });
    runSync(async () => {
      const writes = [
        notes.length && supabase.from('notes').upsert(notes.map((n) => noteToRow(n, user.id))),
        achievements.length && supabase.from('achievements').upsert(
          achievements.map((id) => ({ user_id: user.id, achievement_id: id })),
          { onConflict: 'user_id,achievement_id', ignoreDuplicates: true },
        ),
      ].filter(Boolean);
      for (const { error } of await Promise.all(writes)) {
        if (error) throw new Error(`Перенос старых данных: ${error.message}`);
      }
      removeKeys([...keys.events, ...keys.notes, ...keys.achievements]);
    });
  },

  // Перенос демо-прогресса в аккаунт (после явного согласия человека).
  // Порядок важен: сначала папки (на них ссылаются задачи), потом задачи,
  // потом отметки (ссылаются на задачи). Уже существующее по id не трогаем.
  importGuestData: async () => {
    const { user, isLocal } = get();
    if (!user || isLocal || !supabase) return { ok: false };
    const data = readGuestData();
    const known = (list) => new Set(list.map((x) => x.id));
    const fresh = (incoming, existing) => incoming.filter((x) => x && x.id && !known(existing).has(x.id));

    const folders = fresh(data.folders, get().folders);
    const tasks = fresh(data.tasks, get().tasks);
    const goals = fresh(data.goals, get().goals);
    const notes = fresh(data.notes, get().notes);
    const itemIds = new Set([...tasks, ...goals, ...get().tasks, ...get().goals].map((i) => i.id));
    const completions = fresh(importableCompletions(data.completions), get().completions)
      .filter((c) => !c.itemId || itemIds.has(c.itemId));
    const moodDays = new Set(get().moods.map((m) => m.day));
    const moods = data.moods.filter((m) => m?.day && !moodDays.has(m.day));
    const achievements = data.achievements.filter((id) => !get().achievements.includes(id));

    const write = async (table, rows, opts) => {
      if (!rows.length) return;
      const { error } = await supabase.from(table).upsert(rows, opts);
      if (error) throw new Error(`Перенос из демо (${table}): ${error.message}`);
    };
    try {
      await write('folders', folders.map((f) => folderToRow(f, user.id)));
      await write('items', [
        ...tasks.map((t) => itemToRow(t, user.id, 'task')),
        ...goals.map((g) => itemToRow(g, user.id, 'goal')),
      ]);
      await write('notes', notes.map((n) => noteToRow(n, user.id)));
      await write('moods', moods.map((m) => moodToRow(m, user.id)), { onConflict: 'user_id,day', ignoreDuplicates: true });
      await write('achievements', achievements.map((id) => ({ user_id: user.id, achievement_id: id })),
        { onConflict: 'user_id,achievement_id', ignoreDuplicates: true });
      // Отметки по одной: если база отклонит какую-то (правила опыта), остальные всё равно сохранятся.
      const saved = [];
      for (const c of completions) {
        const { error } = await supabase.from('completions').insert(completionToRow(c, user.id));
        if (!error) saved.push(c);
      }
      set({
        folders: [...get().folders, ...folders],
        tasks: [...tasks, ...get().tasks],
        goals: [...goals, ...get().goals],
        notes: [...notes, ...get().notes],
        moods: [...get().moods, ...moods],
        achievements: [...get().achievements, ...achievements],
        completions: [...get().completions, ...saved],
        totalXP: get().totalXP + saved.reduce((sum, c) => sum + (c.xp || 0), 0),
      });
      removeKeys(Object.values(GUEST_KEYS));
      return { ok: true, items: tasks.length + goals.length, xp: saved.reduce((sum, c) => sum + (c.xp || 0), 0) };
    } catch (err) {
      set({ syncError: err.message });
      return { ok: false };
    }
  },

  // Человек отказался переносить демо-данные — больше не спрашиваем.
  discardGuestData: () => removeKeys(Object.values(GUEST_KEYS)),

  // ---------- Задачи и цели ----------
  // key: 'tasks' | 'goals'. Принимает значение или функцию (prev) => next,
  // как обычный setState, поэтому старые компоненты работают без изменений.
  setItems: (key, valueOrFn) => {
    const prev = get()[key];
    const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
    if (next === prev) return;
    set({ [key]: next });

    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      const s = get();
      writeJSON(GUEST_KEYS.items, Object.entries(ITEM_TYPES).flatMap(
        ([k, type]) => s[k].map((i) => ({ ...i, type })),
      ));
      return;
    }
    runSync(() => syncCollection('items', prev, next, (it) => itemToRow(it, user.id, ITEM_TYPES[key])));
  },

  // Применить одну и ту же правку ко всем трём коллекциям
  // (элемент лежит только в одной, в остальных map ничего не поменяет).
  updateAllItems: (fn) => {
    Object.keys(ITEM_TYPES).forEach((key) => {
      get().setItems(key, (prev) => {
        const next = prev.map(fn);
        return next.some((item, i) => item !== prev[i]) ? next : prev;
      });
    });
  },

  // ---------- Журнал выполнений ----------
  // Опыт за запись в облаке начисляет триггер в базе; addXP здесь — мгновенный отклик UI.
  addCompletion: (entry) => {
    // Дневной потолок опыта: сверх него запись есть, но даёт 0 XP. База режет так же.
    const completion = { ...entry, xp: capXP(entry.xp, get().completions, entry.day) };
    set({ completions: [...get().completions, completion] });
    get().addXP(completion.xp);
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.completions, get().completions);
      return;
    }
    runSync(() =>
      supabase.from('completions').insert(completionToRow(completion, user.id))
        // 23505: запись с этим id уже в базе (первая попытка дошла, но ответ потерялся).
        .then((res) => (res.error?.code === '23505' ? null : throwOnError(res))),
    );
  },

  removeCompletion: (completionId) => {
    const completion = get().completions.find((c) => c.id === completionId);
    if (!completion) return;
    set({ completions: get().completions.filter((c) => c.id !== completionId) });
    get().addXP(-completion.xp);
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.completions, get().completions);
      return;
    }
    runSync(() =>
      supabase.from('completions').delete().eq('id', completionId)
        .then(throwOnError),
    );
  },

  // Штрафы за пропущенные дни привычек (правило выбрал пользователь: −½ награды).
  // Вызывается после загрузки. Штраф, уже записанный с другого устройства,
  // база отклонит по уникальному индексу — это не ошибка, пропускаем.
  applyMissedHabitPenalties: () => {
    const s = get();
    const items = [...s.tasks, ...s.goals];
    const penalties = findMissedHabitPenalties(items, s.completions);
    if (!penalties.length) return;

    set({
      completions: [...s.completions, ...penalties],
      awayReport: {
        missed: penalties.length,
        xp: penalties.reduce((sum, p) => sum + p.xp, 0),
        habits: [...new Set(penalties.map((p) => p.title).filter(Boolean))],
      },
    });
    penalties.forEach((p) => get().addXP(p.xp));
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.completions, get().completions);
      return;
    }
    runSync(async () => {
      for (const p of penalties) {
        const { error } = await supabase.from('completions').insert(completionToRow(p, user.id));
        if (error && error.code !== '23505') throw error;
      }
    });
  },

  // ---------- Настроение ----------
  // Одна запись на день: повторная отметка за тот же день перезаписывает её.
  setMood: (mood) => {
    const entry = { ...mood, updatedAt: new Date().toISOString() };
    set({ moods: [...get().moods.filter((m) => m.day !== entry.day), entry].sort((a, b) => a.day.localeCompare(b.day)) });
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.moods, get().moods);
      return;
    }
    runSync(() =>
      supabase.from('moods').upsert(moodToRow(entry, user.id), { onConflict: 'user_id,day' })
        .then(throwOnError),
    );
  },

  // ---------- Идеи ----------
  // Работают как setState: значение или функция (prev) => next. В базу уходит только разница.
  setNotes: (valueOrFn) => {
    const prev = get().notes;
    const raw = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
    if (raw === prev) return;
    // Место в списке хранится в самой заметке: при перестановке меняются
    // position, и синхронизация отправляет в базу только сдвинутые заметки.
    const next = raw.map((n, i) => (n.position === i ? n : { ...n, position: i }));
    get().setSimpleCollection('notes', 'notes', noteToRow, next);
    const { user, isLocal, notes } = get();
    if (user && !isLocal) writeJSON(noteOrderKey(user.id), notes.map((n) => n.id));
  },

  setSimpleCollection: (key, table, toRow, valueOrFn) => {
    const prev = get()[key];
    const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
    if (next === prev) return;
    set({ [key]: next });
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS[key], next);
      return;
    }
    runSync(() => syncCollection(table, prev, next, (x) => toRow(x, user.id)));
  },

  // ---------- Достижения ----------
  // Открытое достижение остаётся навсегда. Повтор с другого устройства база молча пропустит.
  unlockAchievements: (ids) => {
    const fresh = ids.filter((id) => !get().achievements.includes(id));
    if (!fresh.length) return;
    set({ achievements: [...get().achievements, ...fresh] });
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.achievements, get().achievements);
      return;
    }
    runSync(() =>
      supabase.from('achievements')
        .upsert(fresh.map((id) => ({ user_id: user.id, achievement_id: id })), {
          onConflict: 'user_id,achievement_id', ignoreDuplicates: true,
        })
        .then(throwOnError),
    );
  },

  // ---------- Папки ----------
  setFolders: (valueOrFn) => {
    const prev = get().folders;
    const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn;
    if (next === prev) return;
    set({ folders: next });

    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.folders, next);
      return;
    }
    writeJSON(folderOrderKey(user.id), next.map((f) => f.id));
    runSync(() => syncCollection('folders', prev, next, (f) => folderToRow(f, user.id)));
  },

  // ---------- Профиль ----------
  patchProfile: (patch) => {
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.profile, { ...readJSON(GUEST_KEYS.profile, {}), ...patch });
      return;
    }
    runSync(() =>
      supabase.from('profiles').update(patch).eq('id', user.id)
        .then(throwOnError),
    );
  },

  saveProfileCache: () => {
    const s = get();
    if (!s.isLocal) writeProfileCache(s.user?.id, s);
  },

  setUserName: (name) => {
    set({ userName: name });
    get().patchProfile({ name });
    get().saveProfileCache();
  },
  setUserAvatar: (avatar) => {
    set({ userAvatar: avatar });
    get().patchProfile({ avatar });
    get().saveProfileCache();
  },
  // Гид для новичка: пройден или пропущен — больше не показываем, в том числе на других устройствах.
  finishOnboarding: () => {
    set({ onboarded: true, guideShownNow: true });
    get().patchProfile({ onboarded_at: new Date().toISOString() });
  },
  // «Пройти гид заново» из настроек: показываем снова, в базе отметка остаётся до конца гида.
  restartOnboarding: () => set({ onboarded: false }),
  setBackgroundImage: (background) => {
    set({ backgroundImage: background });
    get().patchProfile({ background });
    get().saveProfileCache();
  },

  // Опыт: в облаке его считает триггер в базе (клиенту писать total_xp запрещено),
  // здесь только мгновенный отклик UI. Гостю сохраняем локально.
  addXP: (delta) => {
    const totalXP = Math.max(0, get().totalXP + delta);
    set({ totalXP });
    if (get().isLocal) get().patchProfile({ total_xp: totalXP });
  },
  };
});
