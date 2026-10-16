import { useEffect, useState } from 'react';

// Фон приложения. Пока картинка не скачалась (или профиль ещё грузится),
// виден нейтральный градиент, а картинка плавно проявляется поверх.
// Так нет «мигания»: сначала чужой дефолтный фон, а потом свой.
export default function AppBackground({ image }) {
  const [loadedUrl, setLoadedUrl] = useState(null);

  useEffect(() => {
    if (!image) return undefined;
    let cancelled = false;
    const img = new Image();
    img.onload = () => { if (!cancelled) setLoadedUrl(image); };
    // Битая ссылка: всё равно показываем, чтобы было как раньше (просто пусто).
    img.onerror = img.onload;
    img.src = image;
    return () => { cancelled = true; };
  }, [image]);

  const visible = Boolean(image) && loadedUrl === image;

  return (
    <>
      <div className="fixed inset-0 bg-gradient-to-br from-slate-300 via-sky-200 to-indigo-300" />
      {image && (
        <div
          className={`fixed inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0'}`}
          // JSON.stringify экранирует кавычки: URL из настроек не сломает CSS.
          style={{ backgroundImage: `url(${JSON.stringify(image)})` }}
        />
      )}
    </>
  );
}
