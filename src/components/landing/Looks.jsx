import { useState } from 'react';
import { AvatarLevel, TaskRow, Notch, Split } from './kit';
import { gainXp } from './motion';

// Темы: переключатели перекрашивают ВСЮ страницу, новая тема раскрывается кругом от кнопки
// (переключатель темы thirtysixstudio и «стекло в светлой и тёмной теме» Henning Tillmann на Awwwards).
// «Оставить так» сохраняет выбор, и приложение откроется в нём же.

const GROUPS = [
  { key: 'style', label: 'Стиль', options: [['glass', 'Стекло'], ['neu', 'Неоморфизм']] },
  { key: 'theme', label: 'Тема', options: [['light', 'Светлая'], ['dark', 'Тёмная']] },
  { key: 'accent', label: 'Акцент', options: [['teal', 'Бирюза'], ['violet', 'Фиолетовый']] },
];
const COMBOS = [['glass', 'light'], ['glass', 'dark'], ['neu', 'light'], ['neu', 'dark']];
const NAMES = { glass: 'Стекло', neu: 'Неоморфизм', light: 'светлая', dark: 'тёмная' };

function Mini() {
  return (
    <span className="k-window lp-mini">
      <span className="k-dots"><i /><i /><i /></span>
      <Notch />
      <span className="lp-mini-row"><AvatarLevel level={4} progress={0.6} size={58} /><TaskRow emoji="💧" title="Вода утром" xp={10} compact /></span>
      <TaskRow emoji="📚" title="20 страниц" xp={20} done compact />
    </span>
  );
}

export default function Looks({ look, onChange, onKeep }) {
  const [saved, setSaved] = useState(false);
  const pick = (patch, e) => { setSaved(false); onChange(patch, e); gainXp(`look-${Object.keys(patch)[0]}`, 10, 'Сменил вид'); };
  return (
    <section id="looks" className="lp-looks" data-mood="looks" aria-labelledby="looks-h">
      <div className="k-window lp-looks-in">
        <span className="k-dots" aria-hidden="true"><i /><i /><i /></span>
        <div className="lp-looks-copy">
          <h2 id="looks-h" className="lp-h2" data-r><Split text="Оформи под себя" /></h2>
          <p className="lp-lead" data-r="blur" style={{ '--d': 1 }}>Восемь сочетаний стиля, темы и акцента. Нажимай: вся эта страница сейчас перекрасится, как перекрасится приложение.</p>
          <div className="lp-dock" data-r style={{ '--d': 2 }}>
            {GROUPS.map((g) => (
              <div key={g.key} className="lp-dock-row" role="group" aria-label={g.label}>
                <span className="lp-dock-label">{g.label}</span>
                <span className="k-seg lp-seg">
                  {g.options.map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={look[g.key] === id} className={look[g.key] === id ? 'is-on' : ''}
                      onClick={(e) => pick({ [g.key]: id }, e)}>
                      {g.key === 'accent' && <i className={`lp-swatch lp-swatch--${id}`} aria-hidden="true" />}{label}
                    </button>
                  ))}
                </span>
              </div>
            ))}
          </div>
          <div className="lp-keep" data-r style={{ '--d': 3 }}>
            <button type="button" className="lp-btn" onClick={() => { onKeep(); setSaved(true); }}>Оставить так</button>
            <span className="lp-small" aria-live="polite">{saved ? 'Сохранено. Приложение откроется в этом оформлении.' : 'Всё это можно поменять потом в настройках.'}</span>
          </div>
        </div>
        <div className="lp-thumbs">
          {COMBOS.map(([s, t]) => {
            const on = look.style === s && look.theme === t;
            return (
              <button key={`${s}-${t}`} type="button" className={`lp-thumb ${on ? 'is-on' : ''}`} data-s={s} data-t={t} data-a={look.accent}
                aria-pressed={on} onClick={(e) => pick({ style: s, theme: t }, e)}>
                <span className="lp-thumb-bg" aria-hidden="true" />
                <span aria-hidden="true"><Mini /></span>
                <span className="lp-thumb-name">{NAMES[s]}, {NAMES[t]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
