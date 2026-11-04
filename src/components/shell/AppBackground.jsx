import { useEffect, useState } from 'react';
import { DEFAULT_BACKGROUND, DEFAULT_BACKGROUND_BLUR } from '../../store/useAppStore';

const PHONE_QUERY = '(max-width: 767px)';

function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => window.matchMedia?.(PHONE_QUERY).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(PHONE_QUERY);
    if (!mq) return undefined;
    const onChange = (e) => setIsPhone(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isPhone;
}

// Фон приложения. Пока картинка не скачалась (или профиль ещё грузится),
// виден нейтральный градиент, а картинка плавно проявляется поверх.
// Фон по умолчанию: на телефоне — только размытая копия на 8 КБ (под стеклянными
// карточками резкость не видна, а грузится мгновенно); на компьютере та же копия
// служит заглушкой, пока качается чёткая картинка.
export default function AppBackground({ image }) {
  const isPhone = useIsPhone();
  const isDefault = image === DEFAULT_BACKGROUND;
  const sharp = isDefault && isPhone ? null : image;
  const [loadedUrl, setLoadedUrl] = useState(null);

  useEffect(() => {
    if (!sharp) return undefined;
    let cancelled = false;
    const img = new Image();
    img.onload = () => { if (!cancelled) setLoadedUrl(sharp); };
    // Битая ссылка: всё равно показываем, чтобы было как раньше (просто пусто).
    img.onerror = img.onload;
    img.src = sharp;
    return () => { cancelled = true; };
  }, [sharp]);

  const layer = 'fixed inset-0 bg-cover bg-center bg-no-repeat';
  // JSON.stringify экранирует кавычки: URL из настроек не сломает CSS.
  const bg = (url) => ({ backgroundImage: `url(${JSON.stringify(url)})` });

  return (
    <>
      <div className="fixed inset-0 bg-gradient-to-br from-slate-300 via-sky-200 to-indigo-300" />
      {isDefault && <div className={layer} style={bg(DEFAULT_BACKGROUND_BLUR)} />}
      {sharp && (
        <div
          className={`${layer} transition-opacity duration-500 ${loadedUrl === sharp ? 'opacity-100' : 'opacity-0'}`}
          style={bg(sharp)}
        />
      )}
    </>
  );
}
