import { supabase } from './supabaseClient';
import { GUEST_KEYS } from './localStore';
import { unsubscribePush } from './push';

// Полный сброс данных текущего пользователя.
// Раньше кнопка делала только localStorage.clear(): облачные задачи оставались
// в базе и возвращались после перезагрузки, хотя UI обещал «удалено навсегда».
export async function resetUserData(user) {
  if (!user) return;

  if (supabase && !user.isDemo) {
    // RPC reset_my_data (supabase/schema.sql) удаляет задачи и папки
    // и обнуляет профиль одним вызовом на стороне базы.
    const { error } = await supabase.rpc('reset_my_data');
    if (error) throw error;
    // Аватарка сброшена — её файл в публичной корзине больше не нужен.
    await removeOwnFiles(user.id).catch(() => {});
  }

  clearLocalData(user);
}

// Локальные данные этого пользователя (и гостя). Сессию входа не трогаем.
function clearLocalData(user) {
  const ownKeys = [
    ...Object.values(GUEST_KEYS),
    `winfinity_folder_order_${user.id}`,
    `winfinity_note_order_${user.id}`,
    // Кеш профиля: без этого старые XP и аватар мелькали после сброса до ответа базы.
    `winfinity_profile_cache_${user.id}`,
    // Старые ключи (до этапа 7), если перенос в базу ещё не прошёл.
    `winfinity_calendar_events_${user.id}`, 'winfinity_calendar_events',
    `winfinity_notes_${user.id}`, 'winfinity_notes',
    `winfinity_achievements_${user.id}`, 'unlockedAchievements',
    'winfinity_pomodoro',
    'winfinity_pomodoro_last_recorded',
  ];
  ownKeys.forEach((key) => { try { localStorage.removeItem(key); } catch { /* приватный режим */ } });
}

// Ключи, которые относятся к удалённому аккаунту, а не к браузеру.
const accountOnlyKeys = (userId) => [
  `winfinity_reminders_${userId}`, 'winfinity_reminders',
  `winfinity_mood_prompt_${userId}`, `winfinity_guest_import_skip_${userId}`,
  'winfinity_duels_seen', 'winfinity_challenges_seen', 'winfinity_league_seen',
  'winfinity_squad_invites_seen', 'winfinity_week_summary_seen', 'winfinity_notify_prompt',
  'winfinity_pending_friend',
];

// Все свои файлы в Storage. list отдаёт не больше страницы — листаем, пока есть.
// strict: ошибка бросается (удаление аккаунта), иначе тихо пропускаем (сброс данных).
async function removeOwnFiles(userId, { strict = false } = {}) {
  const bucket = supabase.storage.from('avatars');
  for (let page = 0; page < 50; page += 1) {
    const { data: files, error: listError } = await bucket.list(userId, { limit: 100 });
    if (listError) {
      if (strict) throw new Error(`Не удалось получить список файлов: ${listError.message}`);
      return;
    }
    if (!files?.length) return;
    const { error } = await bucket.remove(files.map((f) => `${userId}/${f.name}`));
    if (error) {
      if (strict) throw new Error(`Не удалось удалить файлы: ${error.message}`);
      return;
    }
    if (files.length < 100) return;
  }
}

// Полное удаление аккаунта: файлы в Storage, потом сам аккаунт (данные в базе
// удалятся каскадом, см. delete_my_account в schema.sql), потом выход.
export async function deleteAccount(user) {
  if (!supabase || !user || user.isDemo) return;
  // Пуши на этом устройстве больше не нужны (подписка в базе удалится каскадом).
  await unsubscribePush().catch(() => {});
  // Сначала файлы. Корзина avatars публичная: если аккаунт удалить, а файлы
  // оставить, фото продолжало бы открываться по прямой ссылке. Поэтому при
  // ошибке Storage аккаунт НЕ удаляем — человек увидит ошибку и повторит.
  await removeOwnFiles(user.id, { strict: true });

  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  clearLocalData(user);
  // Аккаунта больше нет — его отметки «уже видел», напоминания и подсказки тоже.
  // Память, очередь записей и таймер чистит выход ниже (событие SIGNED_OUT).
  accountOnlyKeys(user.id).forEach((key) => { try { localStorage.removeItem(key); } catch { /* приватный режим */ } });
  // Сессия на сервере уже недействительна, локально её тоже убираем.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
}
