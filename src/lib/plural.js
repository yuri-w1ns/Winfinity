// Русское склонение по числу: plural(1, 'дело', 'дела', 'дел') -> 'дело', 5 -> 'дел', 21 -> 'дело'.
export function plural(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
