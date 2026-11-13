import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { takeCheers, cheersMessage } from '../lib/friends';
import { showToast } from '../lib/toast';
import { playSound } from '../lib/sounds';

// Огоньки от друзей: забираем при входе и когда возвращаешься во вкладку.
// Не чаще раза в минуту, чтобы не дёргать базу на каждое переключение окон.
export function useCheers() {
  const user = useAppStore((s) => s.user);
  const isLocal = useAppStore((s) => s.isLocal);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || isLocal) return undefined;
    let last = 0;
    let alive = true;
    const check = async () => {
      if (Date.now() - last < 60000) return;
      last = Date.now();
      try {
        const list = await takeCheers();
        if (!alive || !list.length) return;
        playSound('remind');
        showToast({ message: cheersMessage(list), actionText: 'К друзьям', onAction: () => navigate('/friends'), duration: 7000 });
      } catch { /* огоньки не включены в базе или нет сети — молча */ }
    };
    check();
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible); };
  }, [user, isLocal, navigate]);
}
