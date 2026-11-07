import { useState } from 'react';
import { AVATAR_PROMPT_FIELDS, buildAvatarPrompt } from '../../data/avatarPrompt';
import { showToast } from '../../lib/toast';
import Modal from '../ui/Modal';

// «Сгенерируй свою в нашем стиле»: в настройках только тихая кнопка,
// а поля и промпт открываются в окне — чтобы не перетягивать внимание.
export default function AvatarPromptCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700 transition-colors"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" /><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
        </svg>
        Или сгенерируй свою в нашем стиле
      </button>
      {open && <AvatarPromptModal onClose={() => setOpen(false)} />}
    </>
  );
}

function AvatarPromptModal({ onClose }) {
  const [values, setValues] = useState({});
  const filled = Object.fromEntries(
    AVATAR_PROMPT_FIELDS.map((f) => [f.id, values[f.id]?.trim() || f.placeholder]),
  );
  const prompt = buildAvatarPrompt(filled);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      showToast({ message: 'Промпт скопирован, вставь его в Gemini или ChatGPT' });
    } catch {
      showToast({ message: 'Не получилось скопировать, выдели текст вручную' });
    }
  };

  return (
    <Modal
      onClose={onClose}
      label="Своя аватарка"
      align="bottom"
      className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto custom-scrollbar p-5 sm:p-6 bg-white/[0.97] rounded-t-3xl sm:rounded-3xl border border-white shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">Своя аватарка в стиле Winfinity</h3>
          <p className="text-sm text-gray-500 mt-1">
            Впиши персонажа, скопируй промпт и вставь в Gemini или ChatGPT. Готовую картинку загрузи через камеру на аватарке.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="mt-4 grid gap-3">
        {AVATAR_PROMPT_FIELDS.map((f) => (
          <label key={f.id} className="block">
            <span className="block text-xs font-medium text-gray-500 mb-1">{f.label}</span>
            <input
              type="text"
              value={values[f.id] || ''}
              onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
              placeholder={f.placeholder}
              maxLength={80}
              className="w-full px-3 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-400 focus:bg-white transition-all placeholder:text-gray-400"
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={copy}
        title="Нажми, чтобы скопировать"
        className="selectable mt-4 w-full text-left p-3 rounded-xl bg-gray-50 hover:bg-brand-50 border border-dashed border-gray-300 hover:border-brand-300 text-xs text-gray-600 leading-relaxed transition-colors max-h-48 overflow-y-auto custom-scrollbar"
      >
        {prompt}
      </button>
      <button
        type="button"
        onClick={copy}
        className="mt-3 w-full py-2.5 rounded-xl bg-brand-500 text-white text-sm font-semibold hover:bg-brand-600 transition-colors"
      >
        Скопировать промпт
      </button>
    </Modal>
  );
}
