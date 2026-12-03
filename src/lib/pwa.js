import { showToast } from './toast';

// При самой первой установке sw.js тоже забирает вкладку (clients.claim) и шлёт
// controllerchange. Перезагружать нужно только при обновлении — когда до этого
// страницей уже управлял старый service worker. Иначе первый визит грузился дважды.
// Флаг обновляется: если в этой же вкладке потом выйдет новая версия, «Обновить» сработает.
export function controllerChangeHandler(hadControllerAtStart, reload) {
  let hadController = hadControllerAtStart;
  let reloading = false;
  return () => {
    if (!hadController) { hadController = true; return; }
    if (reloading) return;
    reloading = true;
    reload();
  };
}

// Регистрация service worker и плашка «Вышла новая версия».
// Новая версия скачивается в фоне; включается, только когда человек нажмёт «Обновить»,
// чтобы не перезагружать страницу посреди ввода задачи.
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  navigator.serviceWorker.addEventListener('controllerchange', controllerChangeHandler(
    Boolean(navigator.serviceWorker.controller),
    () => window.location.reload(),
  ));

  const offerUpdate = (worker) => {
    showToast({
      message: 'Вышла новая версия Winfinity',
      actionText: 'Обновить',
      onAction: () => worker.postMessage('SKIP_WAITING'),
      duration: 60_000,
    });
  };

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      // Уже скачана и ждёт (например, вкладка была открыта во время деплоя).
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          // installed + уже есть старый контроллер = это обновление, а не первая установка
          if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
        });
      });
      // Проверяем обновления, когда человек возвращается во вкладку, и раз в полчаса.
      const check = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      setInterval(check, 30 * 60 * 1000);
    } catch {
      // без service worker сайт просто работает как обычный
    }
  });
}
