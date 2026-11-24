import { useEffect } from 'react';
import { usePomodoroStore } from '../store/usePomodoroStore';
import { useAmbientStore, isAmbientOn } from '../store/useAmbientStore';
import { AMBIENT_SOUNDS } from '../data/ambient';
import { startAmbient, stopAmbient, setAmbientVolume } from '../lib/ambient';

// Фон играет, пока идёт фокус (на паузе, в перерыве и после конца — тишина)
// или пока человек сам слушает его в плеере.
// Подключён в App, поэтому звук не пропадает, если уйти с экрана «Фокус».
export function useFocusAmbient() {
  const focusing = usePomodoroStore((s) => s.phase === 'work' && s.status === 'running');
  const playing = useAmbientStore((s) => isAmbientOn(s, focusing));
  const muted = useAmbientStore((s) => s.muted);
  const unmute = useAmbientStore((s) => s.unmute);
  const sound = useAmbientStore((s) => s.sound);
  const volume = useAmbientStore((s) => s.volume);

  useEffect(() => { setAmbientVolume(volume); }, [volume]);

  // Пауза из плеера действует до конца этой сессии фокуса.
  useEffect(() => { if (!focusing && muted) unmute(); }, [focusing, muted, unmute]);

  useEffect(() => {
    const entry = AMBIENT_SOUNDS.find((s) => s.id === sound);
    if (!playing || !entry || entry.id === 'off') {
      stopAmbient();
      return;
    }
    startAmbient(entry.id, entry.src);
  }, [playing, sound]);

  useEffect(() => () => stopAmbient(), []);
}
