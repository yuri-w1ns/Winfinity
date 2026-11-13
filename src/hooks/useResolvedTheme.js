import { useEffect, useState } from 'react';

// Текущая тема на экране ('light' | 'dark'). applyTheme ставит её атрибутом на <html>,
// поэтому просто следим за атрибутом: так видно и смену в настройках, и смену в системе.
export function useResolvedTheme() {
  const read = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}
