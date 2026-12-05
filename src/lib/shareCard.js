import { parseDay } from './gameRules';
import { plural } from './plural';

// Картинка итогов недели для сторис (1080×1920). Рисуем на canvas, без библиотек.
const W = 1080;
const H = 1920;
export const SHARE_URL = 'winfinity-w1ns.vercel.app';

const fmt = (day) => parseDay(day).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Строки статистики для картинки. Чистая функция — проверяется тестом.
export function shareLines(s, friends) {
  const lines = [
    [String(s.done), plural(s.done, 'дело сделано', 'дела сделано', 'дел сделано')],
    [`${s.activeDays} из 7`, 'дней в деле'],
  ];
  if (s.focusMinutes > 0) lines.push([`${s.focusMinutes} мин`, 'глубокого фокуса']);
  if (friends?.friends > 0) lines.push([`${friends.place}-е из ${friends.friends + 1}`, 'в рейтинге друзей']);
  else if (s.bestDay) lines.push([`+${s.bestDay.xp} XP`, `лучший день — ${s.bestDay.name}`]);
  return lines.slice(0, 4);
}

export async function drawWeekCard(s, { name = '', friends = null } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  try { await document.fonts?.ready; } catch { /* шрифт по умолчанию тоже подойдёт */ }
  const font = (weight, size) => `${weight} ${size}px Onest, -apple-system, 'Segoe UI', sans-serif`;

  // Фон: фирменная бирюза в глубокий тёмный.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0ABAB5');
  bg.addColorStop(0.55, '#0A6764');
  bg.addColorStop(1, '#0F1720');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.12, 0, W * 0.85, H * 0.12, 700);
  glow.addColorStop(0, 'rgba(255,255,255,0.22)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(600, 40);
  ctx.letterSpacing = '12px';
  ctx.fillText('WINFINITY', 96, 170);
  ctx.letterSpacing = '0px';

  ctx.font = font(500, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`Итоги недели · ${fmt(s.start)} – ${fmt(s.end)}`, 96, 400);
  if (name) {
    ctx.font = font(700, 64);
    ctx.fillStyle = '#fff';
    ctx.fillText(name.slice(0, 22), 96, 490);
  }

  ctx.font = font(800, 220);
  ctx.fillStyle = '#fff';
  ctx.fillText(`+${s.xp}`, 88, 760);
  ctx.font = font(700, 72);
  ctx.fillStyle = '#FCD34D';
  ctx.fillText('XP за неделю', 96, 860);

  // Карточки статистики.
  shareLines(s, friends).forEach(([value, label], i) => {
    const y = 960 + i * 190;
    roundRect(ctx, 96, y, W - 192, 160, 40);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = font(800, 68);
    ctx.fillText(value, 146, y + 103);
    ctx.font = font(500, 40);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.textAlign = 'right';
    ctx.fillText(label, W - 146, y + 98);
    ctx.textAlign = 'left';
  });

  ctx.font = font(600, 44);
  ctx.fillStyle = '#fff';
  ctx.fillText('Прокачивай себя вместе со мной', 96, H - 200);
  ctx.font = font(500, 40);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(SHARE_URL, 96, H - 135);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

// Поделиться картинкой (телефон) или скачать её (компьютер).
// → 'shared' | 'downloaded' | 'cancelled'
export async function shareWeekCard(s, opts) {
  const blob = await drawWeekCard(s, opts);
  if (!blob) throw new Error('canvas_failed');
  const file = new File([blob], `winfinity-${s.start}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `Моя неделя в Winfinity: +${s.xp} XP. ${SHARE_URL}` });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  // Медленный телефон может не успеть начать скачивание за секунду — ждём с запасом.
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
}
