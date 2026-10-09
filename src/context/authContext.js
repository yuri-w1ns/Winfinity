import { createContext, useContext } from 'react';

// React Context — способ раздать данные (кто вошёл) всему дереву компонентов
// без прокидывания пропсов через все уровни.
// Лежит отдельно от AuthProvider.jsx: Fast Refresh в Vite требует, чтобы
// файл с компонентом экспортировал только компоненты.
export const AuthContext = createContext(null);

// Удобный хук: любой компонент вызывает useAuth() и получает { user, signIn, ... }.
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth должен использоваться внутри <AuthProvider>');
  return ctx;
}
