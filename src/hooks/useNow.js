import { useEffect, useState } from 'react';

// Текущее время, обновляется раз в intervalMs, пока active = true.
// Нужен экранам, которые показывают обратный отсчёт.
export function useNow(intervalMs = 1000, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);
  return now;
}
