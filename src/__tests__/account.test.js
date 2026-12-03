// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls = [];
const bucket = {
  list: vi.fn(async () => ({ data: [{ name: 'avatar-1.png' }, { name: 'background-2.jpg' }] })),
  remove: vi.fn(async (paths) => { calls.push(['remove', paths]); return {}; }),
};
const supabase = {
  storage: { from: () => bucket },
  rpc: vi.fn(async (name) => { calls.push(['rpc', name]); return { error: null }; }),
  auth: { signOut: vi.fn(async () => { calls.push(['signOut']); return {}; }) },
};
vi.mock('../lib/supabaseClient', () => ({ supabase, isSupabaseConfigured: true }));
const { deleteAccount } = await import('../lib/resetData');

describe('удаление аккаунта', () => {
  beforeEach(() => { calls.length = 0; localStorage.clear(); });

  it('сначала файлы, потом аккаунт, потом выход и чистка браузера', async () => {
    localStorage.setItem('winfinity_folder_order_u1', '[]');
    await deleteAccount({ id: 'u1' });
    expect(calls).toEqual([
      ['remove', ['u1/avatar-1.png', 'u1/background-2.jpg']],
      ['rpc', 'delete_my_account'],
      ['signOut'],
    ]);
    expect(localStorage.getItem('winfinity_folder_order_u1')).toBeNull();
  });

  it('файлы не удалились — аккаунт не удаляем (фото осталось бы по публичной ссылке)', async () => {
    bucket.remove.mockResolvedValueOnce({ error: { message: 'Storage недоступен' } });
    await expect(deleteAccount({ id: 'u1' })).rejects.toThrow('Storage недоступен');
    expect(calls.some((c) => c[1] === 'delete_my_account')).toBe(false);
  });

  it('гостя не трогает', async () => {
    await deleteAccount({ id: 'g', isDemo: true });
    expect(calls).toEqual([]);
  });

  it('ошибка базы не выходит из аккаунта', async () => {
    supabase.rpc.mockResolvedValueOnce({ error: new Error('нет прав') });
    await expect(deleteAccount({ id: 'u1' })).rejects.toThrow('нет прав');
    expect(calls.some((c) => c[0] === 'signOut')).toBe(false);
  });
});
