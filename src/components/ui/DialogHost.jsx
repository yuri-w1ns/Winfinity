import { useState } from 'react';
import { useDialogStore } from '../../lib/dialog';
import Modal from './Modal';

// Одно место на всё приложение, где рисуются окна из lib/dialog.js.
export default function DialogHost() {
  const dialog = useDialogStore((s) => s.dialog);
  if (!dialog) return null;
  // key: новое окно — новое состояние поля ввода
  return <Dialog key={dialog.title + (dialog.message || '')} dialog={dialog} />;
}

function Dialog({ dialog }) {
  const close = useDialogStore((s) => s.close);
  const [typed, setTyped] = useState('');
  const { kind, title, message, danger, requireText } = dialog;
  const confirmText = dialog.confirmText || (kind === 'alert' ? 'Понятно' : 'Да');
  const cancelText = dialog.cancelText || 'Отмена';
  const blocked = requireText && typed.trim().toUpperCase() !== requireText.toUpperCase();

  const answer = (value) => {
    close();
    dialog.resolve(value);
  };

  return (
    <Modal
      onClose={() => answer(false)}
      label={title}
      className="w-full max-w-sm p-6 rounded-3xl bg-white/[0.97] border border-white shadow-[0_25px_70px_rgba(0,0,0,0.3)]"
    >
      <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
      {message && <p className="mt-2 text-sm text-gray-600 leading-relaxed whitespace-pre-line">{message}</p>}
      {requireText && (
        <input
          type="text"
          autoFocus
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={requireText}
          aria-label={`Впиши ${requireText}`}
          className="mt-4 w-full px-4 py-2.5 rounded-xl bg-gray-100 text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-400"
        />
      )}
      <div className="mt-6 flex justify-end gap-2">
        {kind === 'confirm' && (
          <button
            type="button"
            // В опасном окне фокус на «Отмене»: случайный Enter не должен стереть данные.
            autoFocus={danger && !requireText}
            onClick={() => answer(false)}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
          >
            {cancelText}
          </button>
        )}
        <button
          type="button"
          autoFocus={!requireText && !(danger && kind === 'confirm')}
          disabled={blocked}
          onClick={() => answer(true)}
          className={`px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors disabled:bg-gray-200 disabled:text-gray-400 ${
            danger ? 'bg-red-500 hover:bg-red-500/85' : 'bg-brand-600 hover:bg-brand-700'
          }`}
        >
          {confirmText}
        </button>
      </div>
    </Modal>
  );
}
