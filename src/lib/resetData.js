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
  ownKeys.forEach((key) => localStorage.removeItem(key));
}

// Полное удаление аккаунта: файлы в Storage, потом сам аккаунт (данные в базе
// удалятся каскадом, см. delete_my_account в schema.sql), потом выход.
export async function deleteAccount(user) {
  if (!supabase || !user || user.isDemo) return;
  // Пуши на этом устройстве больше не нужны (подписка в базе удалится каскадом).
  await unsubscribePush().catch(() => {});
  // Все свои файлы: list отдаёт не больше страницы, поэтому листаем, пока есть.
  const bucket = supabase.storage.from('avatars');
  for (let page = 0; page < 50; page += 1) {
    const { data: files } = await bucket.list(user.id, { limit: 100 });
    if (!files?.length) break;
    const { error } = await bucket.remove(files.map((f) => `${user.id}/${f.name}`));
    if (error || files.length < 100) break; // последняя страница или удалить не вышло
  }

  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  clearLocalData(user);
  // Сессия на сервере уже недействительна, локально её тоже убираем.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
}
