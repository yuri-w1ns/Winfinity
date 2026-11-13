import { useEffect } from 'react';
import { alertDialog } from '../lib/dialog';

// Вкладки по цифрам — в том же порядке, что и кнопки в сайдбаре.
const VIEWS = ['tasks', 'focus', 'analytics', 'chat', 'calendar', 'ideas', 'achievements', 'friends', 'settings'];

export const HOTKEYS_HELP = [
  ['N', 'Новая задача'],
  ['/', 'Поиск'],
  ['1 – 9', 'Вкладки: главная, фокус, аналитика, наставник, календарь, идеи, журнал, друзья, настройки'],
  ['Esc', 'Закрыть окно, очистить поиск'],
  ['?', 'Эта подсказка'],
];

// Человек печатает в поле или открыто окно — клавиши не перехватываем.
function isTyping(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

// Горячие клавиши на компе. На телефоне клавиатуры нет — хук просто молчит.
export function useHotkeys({ onViewChange, isHome }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;

      const key = e.key.toLowerCase();
      if (key === 'n' || key === 'т') { // «т» — та же клавиша в русской раскладке
        e.preventDefault();
        if (!isHome) onViewChange('tasks');
        // Кнопка «+» появляется после перехода — даём React дорисовать.
        setTimeout(() => document.querySelector('[data-guide="add"]')?.click(), isHome ? 0 : 80);
      } else if (key === '/' || key === '.') {
        const input = document.querySelector('[data-hotkey="search"]');
        if (input) { e.preventDefault(); input.focus(); }
      } else if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        onViewChange(VIEWS[Number(e.key) - 1]);
      } else if (e.key === '?') {
        e.preventDefault();
        alertDialog({
          title: 'Горячие клавиши',
          message: HOTKEYS_HELP.map(([k, v]) => `${k}  —  ${v}`).join('\n'),
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onViewChange, isHome]);
}
