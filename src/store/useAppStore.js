import { create } from 'zustand';
import { supabase } from '../lib/supabaseClient';
import {
  itemToRow, rowToItem, folderToRow, rowToFolder, syncCollection,
} from '../lib/dbSync';
import { readJSON, writeJSON, GUEST_KEYS } from '../lib/localStore';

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

const DEFAULT_BACKGROUND = 'https://images.unsplash.com/photo-1557683316-973673baf926';

// Ключ коллекции в хранилище -> значение колонки type в базе.
export const ITEM_TYPES = { tasks: 'task', goals: 'goal', plans: 'plan' };

const emptyData = {
  tasks: [],
  goals: [],
  plans: [],
  folders: [],
  userName: '',
  totalXP: 0,
  userAvatar: null,
  backgroundImage: DEFAULT_BACKGROUND,
};

// Порядок папок пока хранится локально (в базе нет колонки порядка).
const folderOrderKey = (userId) => `winfinity_folder_order_${userId}`;

const sortBySavedOrder = (folders, order) => {
  if (!Array.isArray(order)) return folders;
  const pos = (id) => {
    const i = order.indexOf(id);
    return i === -1 ? Infinity : i;
  };
  return [...folders].sort((a, b) => pos(a.id) - pos(b.id));
};

export const useAppStore = create((set, get) => ({
  ...emptyData,
  user: null,
  isLocal: true,
  loading: false,
  syncError: null,

  clearSyncError: () => set({ syncError: null }),

  // Фоновая запись: ошибку не глотаем, а показываем пользователю.
  runSync: (promise) => {
    promise.catch((err) => {
      console.error('Ошибка синхронизации:', err);
      set({ syncError: err?.message || 'Не удалось сохранить изменения' });
    });
  },

  // ---------- Загрузка при входе / смене пользователя ----------
  load: async (user) => {
    if (!user) {
      set({ ...emptyData, user: null, isLocal: true, loading: false });
      return;
    }
    // Тот же пользователь (Supabase обновил токен и прислал новый объект) — не перезагружаем.
    if (get().user?.id === user.id) {
      set({ user });
      return;
    }
    // Гость (или нет Supabase) — всё живёт только в localStorage.
    const isLocal = !supabase || Boolean(user.isDemo);
    const defaultName = user.email ? user.email.split('@')[0] : 'Герой';
    set({ ...emptyData, user, isLocal, userName: defaultName, loading: true, syncError: null });

    const applyItems = (items) => ({
      tasks: items.filter((i) => i.type === 'task'),
      goals: items.filter((i) => i.type === 'goal'),
      plans: items.filter((i) => i.type === 'plan'),
    });

    if (isLocal) {
      const items = readJSON(GUEST_KEYS.items, []);
      const folders = readJSON(GUEST_KEYS.folders, []);
      const profile = readJSON(GUEST_KEYS.profile, {});
      set({
        ...applyItems(Array.isArray(items) ? items : []),
        folders: Array.isArray(folders) ? folders : [],
        userName: profile.name || defaultName,
        totalXP: Number(profile.total_xp) || 0,
        userAvatar: profile.avatar ?? null,
        backgroundImage: profile.background ?? DEFAULT_BACKGROUND,
        loading: false,
      });
      return;
    }

    const [itemsRes, foldersRes, profileRes] = await Promise.all([
      supabase.from('items').select('*').order('sort_order', { ascending: true }),
      supabase.from('folders').select('*').order('created_at', { ascending: true }),
      supabase.from('profiles').select('name, total_xp, avatar, background').eq('id', user.id).maybeSingle(),
    ]);

    // Пока грузили, пользователь мог выйти или смениться — тогда результат не нужен.
    if (get().user?.id !== user.id) return;

    const error = itemsRes.error || foldersRes.error || profileRes.error;
    const profile = profileRes.data || {};
    set({
      ...applyItems((itemsRes.data || []).map(rowToItem)),
      folders: sortBySavedOrder(
        (foldersRes.data || []).map(rowToFolder),
        readJSON(folderOrderKey(user.id), null),
      ),
      userName: profile.name || defaultName,
      totalXP: profile.total_xp ?? 0,
      userAvatar: profile.avatar ?? null,
      backgroundImage: profile.background ?? DEFAULT_BACKGROUND,
      loading: false,
      syncError: error ? `Не удалось загрузить данные: ${error.message}` : null,
    });
  },

  // ---------- Задачи / цели / планы ----------
  // key: 'tasks' | 'goals' | 'plans'. Принимает значение или функцию (prev) => next,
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
    runSync(syncCollection('items', prev, next, (it) => itemToRow(it, user.id, ITEM_TYPES[key])));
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
    runSync(syncCollection('folders', prev, next, (f) => folderToRow(f, user.id)));
  },

  // ---------- Профиль ----------
  patchProfile: (patch) => {
    const { user, isLocal, runSync } = get();
    if (!user) return;
    if (isLocal) {
      writeJSON(GUEST_KEYS.profile, { ...readJSON(GUEST_KEYS.profile, {}), ...patch });
      return;
    }
    runSync(
      supabase.from('profiles').update(patch).eq('id', user.id)
        .then(({ error }) => { if (error) throw error; }),
    );
  },

  setUserName: (name) => {
    set({ userName: name });
    get().patchProfile({ name });
  },
  setUserAvatar: (avatar) => {
    set({ userAvatar: avatar });
    get().patchProfile({ avatar });
  },
  setBackgroundImage: (background) => {
    set({ backgroundImage: background });
    get().patchProfile({ background });
  },

  // Опыт: в облаке его считает триггер в базе (клиенту писать total_xp запрещено),
  // здесь только мгновенный отклик UI. Гостю сохраняем локально.
  addXP: (delta) => {
    const totalXP = Math.max(0, get().totalXP + delta);
    set({ totalXP });
    if (get().isLocal) get().patchProfile({ total_xp: totalXP });
  },
}));
