import { supabase } from './supabaseClient';
import { GUEST_KEYS } from './localStore';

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

  // Локальные данные этого пользователя (и гостя). Сессию входа не трогаем.
  const ownKeys = [
    ...Object.values(GUEST_KEYS),
    `winfinity_folder_order_${user.id}`,
    `winfinity_calendar_events_${user.id}`,
    `winfinity_notes_${user.id}`,
    `winfinity_achievements_${user.id}`,
    'winfinity_pomodoro',
    'winfinity_pomodoro_last_recorded',
  ];
  ownKeys.forEach((key) => localStorage.removeItem(key));
}
