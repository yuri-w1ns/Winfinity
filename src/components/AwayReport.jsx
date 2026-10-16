import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import Modal from './ui/Modal';
import { plural } from '../lib/plural';

const dayWord = (n) => plural(n, 'пропуск', 'пропуска', 'пропусков');

// Окно «Пока тебя не было»: если при входе начислены штрафы за пропущенные
// привычки, говорим об этом честно, а не снимаем опыт молча.
export default function AwayReport() {
  const { report, dismiss } = useAppStore(useShallow((s) => ({ report: s.awayReport, dismiss: s.dismissAwayReport })));
  if (!report) return null;

  const shown = report.habits.slice(0, 4);
  const rest = report.habits.length - shown.length;

  return (
    <Modal onClose={dismiss} label="Пока тебя не было" className="w-full max-w-sm p-6 rounded-3xl bg-white/95 shadow-2xl border border-white">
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
    </Modal>
  );
}
