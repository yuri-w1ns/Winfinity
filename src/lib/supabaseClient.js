import { createClient } from '@supabase/supabase-js';

// Единая точка подключения к Supabase (наш бэкенд + база данных).
// Значения берутся из переменных окружения — реальные ключи НЕ хранятся в коде
// и НЕ попадают в git (см. .env.local и .env.example).
//
// Vite отдаёт в браузер только переменные с префиксом VITE_.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Проверяем, настроены ли реальные ключи Supabase
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('ТВОЙ-ПРОЕКТ') &&
  !supabaseAnonKey.includes('твой_публичный')
);

if (!isSupabaseConfigured) {
  console.warn(
    'Supabase не настроен или содержит шаблонные ключи. ' +
    'Создайте .env.local на основе .env.example для подключения облачной базы данных.'
  );
}

// anon (публичный) ключ безопасно использовать в браузере: доступ к данным
// ограничивают правила Row Level Security на стороне базы.
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

