import { useState } from 'react';
import { guessDeed, SIZES, STAT_IDS } from '../../lib/deedGuess';
import { IconCheck } from '../Icons';
import { STAT_META } from './shared';

// Живая глава: пишешь любое дело, страница отвечает, что оно качает,
// и вся глава перекрашивается в цвет этой характеристики.

const FIELD = {
  health: ['#ff4f64', '#0b0b0c'],
  strength: ['#ffb21e', '#0b0b0c'],
  mind: ['#2f5bff', '#ffffff'],
  success: ['#19c37d', '#0b0b0c'],
  none: ['#0b0b0c', '#ffffff'],
};
const TEXT = { health: '#c4163a', strength: '#8f5200', mind: '#2448d6', success: '#0b7343' };
const EXAMPLES = ['Тренировка в зале', 'Прочитать 20 страниц', 'Доделать бит', 'Стакан воды утром'];
const BASE = { health: 18, strength: 24, mind: 31, success: 27 };

export default function DeedLab() {
  const [text, setText] = useState('Пробежка 5 км');
  const [manual, setManual] = useState(null);
  const guess = guessDeed(text);
  const stat = manual || guess.stat;
  const [bg, ink] = FIELD[stat || 'none'];
  const meta = stat ? STAT_META[stat] : null;
  const Icon = meta?.icon;
  const before = stat ? BASE[stat] : 0;
  const after = Math.min(100, before + guess.xp);

  const fill = (v) => { setText(v); setManual(null); };

  return (
    <section id="deeds" className="lp-deed" style={{ '--field': bg, '--field-ink': ink }} aria-labelledby="deed-h">
      <h2 id="deed-h" className="lp-m" data-r>Напиши любое дело, и увидишь, что оно качает</h2>
      <label className="sr-only" htmlFor="deed-input">Твоё дело</label>
      <input
        id="deed-input" data-ui className="lp-deed-input selectable" value={text} maxLength={48}
        onChange={(e) => { setText(e.target.value); setManual(null); }}
        placeholder="Например, пробежка" autoComplete="off" spellCheck="false"
      />

      <div className="lp-deed-out" aria-live="polite">
        <div data-ui className="ui-card ui-deed">
          <div className="ui-deed-row">
            <span className="ui-check" style={meta ? { background: meta.color, borderColor: meta.color } : undefined}>
              {meta && <IconCheck className="w-3.5 h-3.5" />}
            </span>
            <span className="ui-task-title">{text.trim() || 'Новое дело'}</span>
            <b>+{guess.xp} XP</b>
          </div>
          <div className="ui-deed-meta">
            <span>{SIZES[guess.size].label}</span>
            {meta ? (
              <span className="ui-deed-stat" style={{ color: TEXT[stat] }}><Icon className="w-4 h-4" />{meta.name} {before} → {after}</span>
            ) : (
              <span>Не угадали. Выбери сам:</span>
            )}
          </div>
          <div className="ui-deed-pick" role="group" aria-label="Характеристика дела">
            {STAT_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={stat === id} onClick={() => setManual(id)}
                style={stat === id ? { background: STAT_META[id].color, color: id === 'mind' ? '#fff' : '#0b0b0c' } : undefined}>
                {STAT_META[id].name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lp-examples" role="group" aria-label="Примеры дел">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="lp-link" onClick={() => fill(ex)}>{ex}</button>
        ))}
      </div>
    </section>
  );
}
