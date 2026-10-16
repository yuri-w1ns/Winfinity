import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';

const dayWord = (n) => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'пропуск';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'пропуска';
  return 'пропусков';
};

// Окно «Пока тебя не было»: если при входе начислены штрафы за пропущенные
// привычки, говорим об этом честно, а не снимаем опыт молча.
export default function AwayReport() {
  const { report, dismiss } = useAppStore(useShallow((s) => ({ report: s.awayReport, dismiss: s.dismissAwayReport })));
  if (!report) return null;

  const shown = report.habits.slice(0, 4);
  const rest = report.habits.length - shown.length;

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={dismiss}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Пока тебя не было"
        className="w-full max-w-sm p-6 rounded-3xl bg-white/95 shadow-2xl border border-white animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold text-gray-800">Пока тебя не было</h3>
        <p className="text-sm text-gray-600 mt-2">
          Привычки: {report.missed} {dayWord(report.missed)}. За это списано{' '}
          <b className="text-red-600">{Math.abs(report.xp)} XP</b> (половина награды за каждый пропуск).
        </p>
        {shown.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-gray-700">
            {shown.map((title) => <li key={title} className="truncate">• {title}</li>)}
            {rest > 0 && <li className="text-gray-400">и ещё {rest}</li>}
          </ul>
        )}
        <p className="text-xs text-gray-500 mt-3">Штрафы считаются максимум за 7 дней, так что после отпуска лавины не будет.</p>
        <button
          type="button"
          onClick={dismiss}
          autoFocus
          className="w-full mt-5 px-4 py-2.5 rounded-xl bg-purple-600 text-white font-semibold hover:bg-purple-700 transition-colors"
        >
          Понятно, погнали
        </button>
      </div>
    </div>,
    document.body,
  );
}
