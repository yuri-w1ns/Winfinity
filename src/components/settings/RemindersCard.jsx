import { useState } from 'react';
import { remindersEnabled, setRemindersEnabled, enableReminders, deliver } from '../../hooks/useReminders';
import { MORNING_HOUR, EVENING_HOUR } from '../../lib/reminders';
import { HOTKEYS_HELP } from '../../hooks/useHotkeys';
import { pushActive, pushSupported, unsubscribePush } from '../../lib/push';

const permissionText = () => {
  if (typeof Notification === 'undefined') return 'Браузер не умеет системные уведомления — напомню внутри сайта.';
  if (Notification.permission === 'denied') return 'Уведомления запрещены в браузере — напомню внутри сайта. Разрешить можно в настройках сайта (значок замка в адресной строке).';
  if (Notification.permission === 'granted') return 'Когда вкладка в фоне, придёт уведомление со звуком Winfinity.';
  return 'Браузер спросит разрешение на уведомления.';
};

export default function RemindersCard({ className, h3 }) {
  const [on, setOn] = useState(remindersEnabled);
  const [push, setPush] = useState(pushActive);

  const toggle = async () => {
    if (on) {
      setRemindersEnabled(false); setOn(false);
      await unsubscribePush(); setPush(false);
      return;
    }
    await enableReminders();
    setOn(true);
    setPush(pushActive());
  };

  // Где работают напоминания: пушем (и при закрытом сайте) или только пока сайт открыт.
  const where = push
    ? 'Приходят, даже когда сайт закрыт.'
    : pushSupported()
      ? 'Пока работают, только когда сайт открыт: войди в аккаунт и разреши уведомления, чтобы приходили всегда.'
      : 'Работают, пока сайт открыт.';

  return (
    <section className={className} aria-label="Напоминания">
      <h3 className={h3}>Напоминания</h3>
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-800">Гир напоминает о делах</p>
          <p className="text-sm text-gray-500 mt-0.5">
            В {MORNING_HOUR}:00 — что на сегодня, в {EVENING_HOUR}:00 — что осталось или что серия под угрозой. {on ? where : ''}
          </p>
          <p className="text-xs text-gray-500 mt-1">{permissionText()}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Напоминания"
          onClick={toggle}
          className={`relative w-12 h-7 rounded-full flex-shrink-0 transition-colors ${on ? 'bg-brand-500' : 'bg-gray-300'}`}
        >
          <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
        </button>
      </div>
      {on && (
        <button
          type="button"
          onClick={() => deliver({ title: 'Гир', body: 'Так будут звучать напоминания' })}
          className="mt-3 text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          Проверить звук
        </button>
      )}

      <div className="hidden md:block mt-6 pt-5 border-t border-gray-200/70">
        <p className="text-sm font-semibold text-gray-800 mb-2">Горячие клавиши</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {HOTKEYS_HELP.map(([k, v]) => (
            <div key={k} className="contents">
              <dt><kbd className="px-1.5 py-0.5 rounded-md bg-gray-100 border border-gray-200 text-xs font-semibold text-gray-700">{k}</kbd></dt>
              <dd className="text-gray-600">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
