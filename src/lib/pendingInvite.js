// Код друга из ссылки-приглашения, пока человек ещё не вошёл.
// Отдельный файл без зависимостей: его берёт лендинг (App.jsx), и он не должен
// тянуть за собой клиент базы и всё, что лежит в friends.js.

export const INVITE_PARAM = 'code';
const PENDING_KEY = 'winfinity_pending_friend';

// Код из ссылки запоминаем до входа: после регистрации человек попадёт сразу к добавлению.
export function rememberPendingCode(code) {
  try { if (code) localStorage.setItem(PENDING_KEY, code); } catch { /* приватный режим */ }
}
// Есть ли код, который ждёт добавления (не забирая его).
export function hasPendingCode() {
  try { return Boolean(localStorage.getItem(PENDING_KEY)); } catch { return false; }
}
export function takePendingCode() {
  try {
    const code = localStorage.getItem(PENDING_KEY);
    localStorage.removeItem(PENDING_KEY);
    return code || '';
  } catch { return ''; }
}
