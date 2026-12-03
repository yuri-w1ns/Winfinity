import { useEffect, useRef } from 'react';
import { useAppStore } from '../store/useAppStore';
import { confirmDialog } from '../lib/dialog';
import { showToast } from '../lib/toast';
import { readGuestData, hasGuestData, guestSummary } from '../lib/guestImport';
import { plural } from '../lib/plural';

const skipKey = (userId) => `winfinity_guest_import_skip_${userId}`;

// После входа в аккаунт: если в браузере остался прогресс из демо — предлагаем перенести.
// Отказ запоминаем для этого аккаунта, а сами демо-данные не удаляем (вдруг передумает).
export default function GuestImportPrompt() {
  const user = useAppStore((s) => s.user);
  // Ждём, пока новичок пройдёт гид: иначе окно переноса и гид открывались одновременно.
  const ready = useAppStore((s) => !s.loading && Boolean(s.user) && !s.isLocal && s.onboarded === true);
  const importGuestData = useAppStore((s) => s.importGuestData);
  const asked = useRef(null);

  useEffect(() => {
    if (!ready || !user || asked.current === user.id) return;
    asked.current = user.id;
    let skipped = false;
    try { skipped = localStorage.getItem(skipKey(user.id)) === '1'; } catch { /* приватный режим */ }
    const data = readGuestData();
    if (skipped || !hasGuestData(data)) return;

    const { items, notes, folders } = guestSummary(data);
    const parts = [
      items && `${items} ${plural(items, 'задачу', 'задачи', 'задач')}`,
      folders && `${folders} ${plural(folders, 'папку', 'папки', 'папок')}`,
      notes && `${notes} ${plural(notes, 'заметку', 'заметки', 'заметок')}`,
    ].filter(Boolean).join(', ');

    confirmDialog({
      title: 'Перенести прогресс из демо?',
      message: `В этом браузере остался демо-режим: ${parts}. Перенесу их в аккаунт вместе с настроением и достижениями.\n\nОпыт переносится только за сегодня и вчера: старый опыт база не принимает, это защита от накрутки.`,
      confirmText: 'Перенести',
      cancelText: 'Не нужно',
    }).then(async (yes) => {
      if (!yes) {
        try { localStorage.setItem(skipKey(user.id), '1'); } catch { /* не страшно */ }
        return;
      }
      const res = await importGuestData();
      if (res.ok) showToast({ message: `Перенесено: ${res.items} ${plural(res.items, 'задача', 'задачи', 'задач')}${res.xp ? `, +${res.xp} XP` : ''}` });
    });
  }, [ready, user, importGuestData]);

  return null;
}
