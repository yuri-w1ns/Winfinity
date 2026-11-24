// Адрес подписки на пуши должен вести к настоящему сервису пушей браузера.
// Тот же список проверяет база (is_push_endpoint в supabase/schema.sql, этап 19):
// без проверки сервер слал бы подписанные запросы на любой вписанный адрес.
const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)\//;

export const isPushEndpoint = (url) => typeof url === 'string' && url.length <= 1000 && PUSH_HOSTS.test(url);
