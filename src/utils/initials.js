// Первая буква имени для аватара-заглушки. Array.from — чтобы эмодзи
// в начале имени не разрезался пополам.
export function getInitials(name) {
  const first = typeof name === 'string' ? Array.from(name.trim())[0] : undefined;
  return first ? first.toUpperCase() : 'W';
}
