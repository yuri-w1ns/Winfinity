import { useState } from 'react';
import { setAccent, setStyle, setTheme } from '../../lib/appearance';
import { IconCheck } from '../Icons';
import { STAT_META } from './shared';

// Живой пример тем: слева выбираешь, справа тот же экран приложения меняется.
// «Оставить так» сохраняет выбор в этом браузере: приложение откроется в нём же.

const STYLE_OPTS = [['glass', 'Стекло'], ['neu', 'Неоморфизм']];
const THEME_OPTS = [['light', 'Светлая'], ['dark', 'Тёмная']];
const ACCENT_OPTS = [['teal', 'Бирюза', '#0abab5'], ['violet', 'Фиолетовый', '#6d4fe0']];

const LOOK = {
  'glass-light': { img: '/bg/marble-v1.webp', bg: '#cfd8e3', card: 'rgb(255 255 255 / 0.62)', ink: '#1f2937', soft: '#4b5563', border: '1px solid rgb(255 255 255 / 0.7)', blur: 'blur(18px)', shadow: '0 8px 30px rgb(0 0 0 / 0.08)', track: 'rgb(0 0 0 / 0.08)' },
  'glass-dark': { img: '/bg/bg_2.jpg', bg: '#1a1f2b', card: 'rgb(18 22 30 / 0.58)', ink: '#eef1f6', soft: '#b5bdca', border: '1px solid rgb(255 255 255 / 0.1)', blur: 'blur(18px)', shadow: '0 8px 30px rgb(0 0 0 / 0.3)', track: 'rgb(255 255 255 / 0.12)' },
  'neu-light': { bg: '#e6ebf3', card: '#e6ebf3', ink: '#3e4a60', soft: '#5f6a80', border: '0', blur: 'none', shadow: '8px 8px 18px #c2cad8, -8px -8px 18px #ffffff', track: '#d3dae6', inset: 'inset 3px 3px 6px #c2cad8, inset -3px -3px 6px #ffffff' },
  'neu-dark': { bg: '#252a35', card: '#252a35', ink: '#d5dbe6', soft: '#9ea8ba', border: '0', blur: 'none', shadow: '8px 8px 18px #181b23, -8px -8px 18px #2f3542', track: '#1e222b', inset: 'inset 3px 3px 6px #181b23, inset -3px -3px 6px #2f3542' },
};

function Choice({ label, options, value, onChange }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd role="group" aria-label={label}>
        {options.map(([id, name, swatch]) => (
          <button key={id} type="button" className="lp-chip" aria-pressed={value === id} onClick={() => onChange(id)}>
            {swatch && <span className="lp-sw" style={{ background: swatch }} />}{name}
          </button>
        ))}
      </dd>
    </div>
  );
}

function Preview({ style, theme, accent }) {
  const L = LOOK[`${style}-${theme}`];
  const a = ACCENT_OPTS.find(([id]) => id === accent)[2];
  const card = { background: L.card, border: L.border, backdropFilter: L.blur, WebkitBackdropFilter: L.blur, boxShadow: L.shadow, color: L.ink }; // taste-skill-ignore: тени и стекло — это сам продукт
  const tasks = [['Зарядка 10 минут', true], ['Английский 20 минут', true], ['Доделать бит', false]];
  return (
    <div data-ui className="ui-preview" style={{ background: L.bg, color: L.ink }} aria-label="Как выглядит приложение с этой темой">
      <img className="ui-pv-bg" src="/bg/marble-v1.webp" alt="" style={{ opacity: L.img === '/bg/marble-v1.webp' ? 1 : 0 }} />
      <img className="ui-pv-bg" src="/bg/bg_2.jpg" alt="" loading="lazy" style={{ opacity: L.img === '/bg/bg_2.jpg' ? 1 : 0 }} />
      <div className="ui-pv-head">
        <span><small style={{ color: L.soft }}>Пятница</small><b>Сегодня</b></span>
        <span className="ui-pv-avatar" style={{ boxShadow: L.inset || L.shadow }}><img src="/icon/avatar-axolotl.webp" alt="" />{/* taste-skill-ignore: тень темы приложения */}</span>
      </div>
      <div className="ui-pv-card ui-pv-lvlcard" style={card}>
        <span className="ui-pv-badge" style={{ background: a }}><small>ур.</small>8</span>
        <span className="ui-pv-lvl">
          <b>68 / 100 XP</b>
          <span className="ui-pv-track" style={{ background: L.track, boxShadow: L.inset }}><i style={{ width: '68%', background: a }} /></span>
        </span>
      </div>
      <ul className="ui-pv-card ui-pv-tasks" style={card}>
        {tasks.map(([t, on]) => (
          <li key={t}>
            <span className="ui-pv-check" style={on ? { background: a, color: '#fff' } : { boxShadow: L.inset, border: L.inset ? 0 : `2px solid ${L.soft}` }}>
              {on && <IconCheck className="w-3.5 h-3.5" />}
            </span>
            <span style={on ? { color: L.soft, textDecoration: 'line-through' } : undefined}>{t}</span>
          </li>
        ))}
      </ul>
      <div className="ui-pv-card ui-pv-stats" style={card}>
        {Object.entries(STAT_META).map(([id, s], i) => (
          <span key={id}>
            <small style={{ color: L.soft }}>{s.name}</small>
            <span className="ui-pv-track" style={{ background: L.track, boxShadow: L.inset }}><i style={{ width: `${[64, 48, 76, 55][i]}%`, background: s.color }} /></span>
          </span>
        ))}
      </div>
      <span className="ui-pv-fab" style={{ background: a }} aria-hidden="true">+ Новое дело</span>
    </div>
  );
}

export default function ThemeLab() {
  const [style, setS] = useState('glass');
  const [theme, setT] = useState('light');
  const [accent, setA] = useState('teal');
  const [saved, setSaved] = useState(false);
  const pick = (fn) => (v) => { fn(v); setSaved(false); };
  const keep = () => { setStyle(style); setTheme(theme); setAccent(accent); setSaved(true); };

  return (
    <section id="themes" className="lp-themes" aria-labelledby="themes-h">
      <div className="lp-th-in">
        <dl className="lp-th-groups" data-r>
          <Choice label="Стиль" options={STYLE_OPTS} value={style} onChange={pick(setS)} />
          <Choice label="Тема" options={THEME_OPTS} value={theme} onChange={pick(setT)} />
          <Choice label="Акцент" options={ACCENT_OPTS} value={accent} onChange={pick(setA)} />
        </dl>
        <p className="lp-th-note" data-r style={{ '--d': 1 }}>
          Восемь сочетаний, и это только начало: свой фон, своя аватарка, свой порядок блоков.
        </p>
        <div className="lp-th-keep" data-r style={{ '--d': 2 }}>
          <button type="button" className="lp-btn lp-btn--paper" onClick={keep}>{saved ? 'Сохранено' : 'Оставить так'}</button>
          <span aria-live="polite" className="lp-s">{saved ? 'Приложение откроется в этой теме.' : ''}</span>
        </div>
        <h2 id="themes-h" className="lp-l lp-th-word">Твоя тема,<span className="sr-only"> твои правила</span></h2>
      </div>
      <div className="lp-th-out">
        <div data-r><Preview style={style} theme={theme} accent={accent} /></div>
        <p className="lp-l lp-th-word" aria-hidden="true">твои правила</p>
      </div>
    </section>
  );
}
