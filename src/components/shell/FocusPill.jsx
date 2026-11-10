import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { usePomodoroStore } from '../../store/usePomodoroStore';
import { useNow } from '../../hooks/useNow';
import { formatTimer } from '../../lib/focusAlerts';

// Таймер в шапке, как Dynamic Island: если фокус идёт, а ты ушёл в другой раздел,
// время тикает сверху на любой странице. Нажал на время — вернулся в «Фокус».
export default function FocusPill({ compact = false }) {
  const navigate = useNavigate();
  const { status, phase, start, pause, remaining } = usePomodoroStore(
    useShallow((s) => ({ status: s.status, phase: s.phase, start: s.start, pause: s.pause, remaining: s.remaining })),
  );
  const running = status === 'running';
  const now = useNow(1000, running);
  const isWork = phase === 'work';

  return (
    <span className={`pointer-events-auto inline-flex items-center gap-1 rounded-full animate-fade-in ${compact ? 'text-[11px]' : 'text-xs'}`}>
      <button
        type="button"
        onClick={() => navigate('/focus')}
        title="Открыть фокус"
        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold tabular-nums transition-colors ${
          isWork ? 'bg-brand-500/15 text-brand-700 hover:bg-brand-500/25' : 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${isWork ? 'bg-brand-500' : 'bg-emerald-500'} ${running ? 'animate-pulse' : ''}`} />
        {formatTimer(remaining(now))}
        {!running && <span className="font-medium opacity-70">пауза</span>}
      </button>
      <button
        type="button"
        onClick={() => (running ? pause() : start())}
        aria-label={running ? 'Пауза' : 'Продолжить'}
        className="w-5 h-5 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-800 hover:bg-white/60 transition-colors"
      >
        {running ? (
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2" /><rect x="14" y="5" width="4" height="14" rx="1.2" /></svg>
        ) : (
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>
        )}
      </button>
    </span>
  );
}
