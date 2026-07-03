import { createClient } from '@supabase/supabase-js';

// Единая точка подключения к Supabase (наш бэкенд + база данных).
// Значения берутся из переменных окружения — реальные ключи НЕ хранятся в коде
// и НЕ попадают в git (см. .env.local и .env.example).
//
// Vite отдаёт в браузер только переменные с префиксом VITE_.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Понятная ошибка, если забыли настроить .env.local (частая проблема новичков).
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Не заданы VITE_SUPABASE_URL и/или VITE_SUPABASE_ANON_KEY. ' +
    'Создай файл .env.local по образцу .env.example и перезапусти dev-сервер.'
  );
}

// anon (публичный) ключ безопасно использовать в браузере: доступ к данным
// ограничивают правила Row Level Security на стороне базы.
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
