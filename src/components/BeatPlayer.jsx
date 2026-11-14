import { useShallow } from 'zustand/react/shallow';
import { useAmbientStore } from '../store/useAmbientStore';
import { usePomodoroStore } from '../store/usePomodoroStore';
import { PLAYER_TRACKS, stepTrack } from '../data/ambient';

const IconPlay = (p) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10.2-6.5a1 1 0 0 0 0-1.7L9.53 4.65A1 1 0 0 0 8 5.5z" /></svg>;
const IconPause = (p) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><rect x="6.5" y="5" width="4" height="14" rx="1.2" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" /></svg>;
const IconPrev = (p) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}><path d="M11.5 7.2v9.6a.8.8 0 0 1-1.25.66L3.6 12.66a.8.8 0 0 1 0-1.32l6.65-4.8a.8.8 0 0 1 1.25.66zm9 0v9.6a.8.8 0 0 1-1.25.66l-6.65-4.8a.8.8 0 0 1 0-1.32l6.65-4.8a.8.8 0 0 1 1.25.66z" /></svg>;
const IconNext = (p) => <IconPrev {...p} style={{ transform: 'scaleX(-1)' }} />;

const art = (t) => {
  const [a, b, c] = t?.art || ['#e5e7eb', '#9ca3af', '#4b5563'];
  return { background: `radial-gradient(circle at 30% 25%, ${a}, ${b} 48%, ${c})` };
};

// Плеер фона для фокуса в неоморфизме: обложка-диск, трек, ◀◀ ▶ ▶▶, громкость и список.
// Выбранный трек сам играет во время фокуса; ▶ — послушать прямо сейчас.
export default function BeatPlayer() {
  const { sound, volume, preview, setSound, setVolume, setPreview } = useAmbientStore(useShallow((s) => ({
    sound: s.sound, volume: s.volume, preview: s.preview, setSound: s.setSound, setVolume: s.setVolume, setPreview: s.setPreview,
  })));
  const focusing = usePomodoroStore((s) => s.phase === 'work' && s.status === 'running');
  const track = PLAYER_TRACKS.find((t) => t.id === sound) || null;
  const playing = Boolean(track) && (preview || focusing);

  const toggle = () => {
    if (!track) { setSound(PLAYER_TRACKS[0].id); setPreview(true); return; }
    setPreview(!playing);
  };
  const step = (dir) => setSound(stepTrack(PLAYER_TRACKS, sound, dir));

  return (
    <section className="neu-surface rounded-[28px] p-5" aria-label="Фон для фокуса">
      <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-center neu-muted">Фон для фокуса</p>

      {/* Диск: крутится, пока играет */}
      <div className="mt-4 mx-auto w-36 h-36 rounded-full neu-raised p-2.5">
        <div
          className={`w-full h-full rounded-full ${playing ? 'animate-[spin_9s_linear_infinite] motion-reduce:animate-none' : ''}`}
          style={art(track)}
          aria-hidden="true"
        >
          <div className="w-full h-full rounded-full flex items-center justify-center" style={{ background: 'radial-gradient(circle, transparent 0 14%, rgb(0 0 0 / 0.12) 15%, transparent 16%), repeating-radial-gradient(circle, rgb(255 255 255 / 0.07) 0 1px, transparent 1px 5px), radial-gradient(circle at 70% 75%, rgb(0 0 0 / 0.18), transparent 60%)' }}>
            <span className="w-5 h-5 rounded-full neu-pressed" />
          </div>
        </div>
      </div>

      <div className="mt-4 text-center" aria-live="polite">
        <p className="text-lg font-bold truncate">{track ? track.name : 'Тишина'}</p>
        <p className="text-xs neu-muted">
          {track ? `${track.artist} · ${playing ? (focusing ? 'играет в фокусе' : 'играет') : 'включится в фокусе'}` : 'Выбери трек или нажми ▶'}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-center gap-5">
        <button type="button" onClick={() => step(-1)} className="w-12 h-12 rounded-full neu-btn flex items-center justify-center" aria-label="Предыдущий трек">
          <IconPrev className="w-5 h-5" />
        </button>
        <button type="button" onClick={toggle} className="w-16 h-16 rounded-full neu-accent flex items-center justify-center" aria-label={playing ? 'Пауза' : 'Слушать'}>
          {playing ? <IconPause className="w-6 h-6" /> : <IconPlay className="w-6 h-6 translate-x-0.5" />}
        </button>
        <button type="button" onClick={() => step(1)} className="w-12 h-12 rounded-full neu-btn flex items-center justify-center" aria-label="Следующий трек">
          <IconNext className="w-5 h-5" />
        </button>
      </div>

      <label className="mt-5 flex items-center gap-3 text-xs neu-muted">
        <span className="w-16">Громкость</span>
        <input
          type="range" min="0" max="1" step="0.05" value={volume}
          onChange={(e) => setVolume(e.target.value)}
          className="neu-range flex-1"
          style={{ '--fill': `${volume * 100}%` }}
          aria-label="Громкость фона"
        />
      </label>

      <ul className="mt-5 space-y-1.5">
        {PLAYER_TRACKS.map((t) => {
          const active = t.id === sound;
          return (
            <li key={t.id}>
              <button type="button" onClick={() => setSound(active ? 'off' : t.id)} aria-pressed={active}
                className={`w-full flex items-center gap-3 pl-2 pr-3 py-2 rounded-2xl text-left transition-shadow ${active ? 'neu-pressed' : ''}`}>
                <span className="w-9 h-9 rounded-full flex-shrink-0 neu-raised-sm p-1"><span className="block w-full h-full rounded-full" style={art(t)} /></span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold truncate">{t.name}</span>
                  <span className="block text-[11px] neu-muted">{t.artist}</span>
                </span>
                <span className="text-[11px] font-semibold neu-muted">{active ? 'выбран' : ''}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[11px] text-center neu-muted">Нажми на выбранный трек ещё раз, чтобы фокус шёл в тишине.</p>
    </section>
  );
}
