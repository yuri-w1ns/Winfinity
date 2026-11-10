import { useLocation } from 'react-router-dom';
import { usePomodoroStore } from '../store/usePomodoroStore';

// Показывать ли таймер в шапке: фокус запущен или на паузе, а мы не на экране «Фокус».
export function useFocusPillVisible() {
  const status = usePomodoroStore((s) => s.status);
  const { pathname } = useLocation();
  return status !== 'idle' && pathname !== '/focus';
}
