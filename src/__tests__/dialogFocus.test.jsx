// @vitest-environment jsdom
// P0-7: в опасном окне фокус на «Отмене» — случайный Enter не стирает данные.
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import DialogHost from '../components/ui/DialogHost';
import { confirmDialog, useDialogStore } from '../lib/dialog';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;
const mount = async () => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<DialogHost />));
};

afterEach(async () => {
  await act(async () => useDialogStore.getState().close());
  await act(async () => root.unmount());
  container.remove();
});

describe('фокус в окне подтверждения', () => {
  it('опасное действие: фокус на «Отмена»', async () => {
    await mount();
    await act(async () => { confirmDialog({ title: 'Стереть всё?', danger: true, confirmText: 'Стереть' }); });
    expect(document.activeElement?.textContent).toBe('Отмена');
  });
  it('обычное подтверждение: фокус на «Да»', async () => {
    await mount();
    await act(async () => { confirmDialog({ title: 'Выйти?', confirmText: 'Выйти' }); });
    expect(document.activeElement?.textContent).toBe('Выйти');
  });
});
