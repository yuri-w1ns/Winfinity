import { create } from 'zustand';

// Свои окна вместо window.confirm / alert / prompt: те выглядят как браузер,
// а не как приложение, и блокируют вкладку.
//
//   if (await confirmDialog({ title: 'Удалить папку?', danger: true })) { ... }
//   await alertDialog({ title: 'Не получилось', message: err.message });
//
// requireText — человек должен вписать это слово, чтобы кнопка ожила (удаление аккаунта).

export const useDialogStore = create((set) => ({
  dialog: null, // { kind, title, message, confirmText, cancelText, danger, requireText, resolve }
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null }),
}));

function show(kind, options) {
  return new Promise((resolve) => {
    const prev = useDialogStore.getState().dialog;
    prev?.resolve(false); // новое окно вытесняет старое: старое считается «отменой»
    useDialogStore.getState().open({ kind, ...options, resolve });
  });
}

export const confirmDialog = (options) => show('confirm', options);
export const alertDialog = (options) => show('alert', options);
