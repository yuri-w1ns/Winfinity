import { useEffect } from 'react';
import { usePomodoroStore } from '../store/usePomodoroStore';
import { useAmbientStore } from '../store/useAmbientStore';
import { AMBIENT_SOUNDS } from '../data/ambient';
import { startAmbient, stopAmbient, setAmbientVolume } from '../lib/ambient';

// Фон играет, пока идёт фокус (на паузе, в перерыве и после конца — тишина)
// или пока человек сам слушает его в плеере.
// Подключён в App, поэтому звук не пропадает, если уйти с экрана «Фокус».
export function useFocusAmbient() {
  const focusing = usePomodoroStore((s) => s.phase === 'work' && s.status === 'running');
  const preview = useAmbientStore((s) => s.preview);
  const playing = focusing || preview;
  const sound = useAmbientStore((s) => s.sound);
  const volume = useAmbientStore((s) => s.volume);

  useEffect(() => { setAmbientVolume(volume); }, [volume]);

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
