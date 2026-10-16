import { useState } from 'react';
import { createPortal } from 'react-dom';
import { MOOD_LEVELS, ENERGY_LEVELS, MOOD_NOTE_MAX_LENGTH } from '../../data/moods';

function Scale({ levels, value, onPick, label, big }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex justify-between gap-1.5">
      {levels.map((l) => (
        <button
          key={l.value}
          type="button"
          role="radio"
          aria-checked={value === l.value}
          title={l.label}
          onClick={() => onPick(l.value)}
          className={`flex-1 flex flex-col items-center gap-1 rounded-2xl transition-all active:scale-90 ${big ? 'py-2.5 text-3xl' : 'py-1.5 text-xl'} ${
            value === l.value ? 'bg-purple-100 ring-2 ring-purple-400' : 'bg-white/70 hover:bg-white grayscale-[40%] hover:grayscale-0'
          }`}
        >
          <span>{l.emoji}</span>
          {big && <span className="text-[10px] font-medium text-gray-500">{l.label}</span>}
        </button>
      ))}
    </div>
  );
}

// Окно «Как ты сегодня?»: настроение обязательно, энергия и комментарий — по желанию.
// initial — уже сохранённая запись за сегодня (если открыли, чтобы изменить).
export default function MoodModal({ initial, onSave, onClose }) {
  const [mood, setMood] = useState(initial?.mood ?? null);
  const [energy, setEnergy] = useState(initial?.energy ?? null);
  const [note, setNote] = useState(initial?.note ?? '');

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Настроение"
        className="w-full max-w-md p-5 sm:p-6 rounded-3xl bg-white/95 shadow-2xl border border-white animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold text-gray-800">{initial ? 'Настроение сегодня' : 'Как ты сегодня?'}</h3>
        <p className="text-sm text-gray-500 mt-0.5 mb-4">Займёт 5 секунд. По отметкам аналитика покажет, что тебе помогает.</p>

        <Scale levels={MOOD_LEVELS} value={mood} onPick={setMood} label="Настроение" big />

        <p className="text-xs font-semibold text-gray-500 mt-4 mb-1.5">Энергия <span className="font-normal text-gray-400">(необязательно)</span></p>
        <Scale levels={ENERGY_LEVELS} value={energy} onPick={(v) => setEnergy(v === energy ? null : v)} label="Энергия" />

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, MOOD_NOTE_MAX_LENGTH))}
          rows={2}
          placeholder="Что повлияло на настроение? (необязательно)"
          className="w-full mt-4 px-3 py-2 rounded-xl bg-white border border-gray-200 text-sm text-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-purple-300"
        />

        <div className="flex gap-2 mt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl bg-gray-100 text-gray-600 font-medium hover:bg-gray-200 transition-colors"
          >
            {initial ? 'Отмена' : 'Позже'}
          </button>
          <button
            type="button"
            disabled={!mood}
            onClick={() => onSave({ mood, energy, note: note.trim() })}
            className="flex-1 px-4 py-2.5 rounded-xl bg-purple-600 text-white font-semibold hover:bg-purple-700 disabled:opacity-40 transition-colors"
          >
            Сохранить
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
