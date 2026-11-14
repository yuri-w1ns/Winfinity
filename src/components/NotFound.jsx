import { useNavigate } from 'react-router-dom';
import Mascot from './onboarding/Mascot';

// Неизвестный адрес: выдавленные цифры, Гир и одна кнопка домой.
export default function NotFound() {
  const navigate = useNavigate();
  return (
    <section className="w-full neu-surface rounded-[32px] min-h-[70vh] flex flex-col items-center justify-center text-center px-6 py-12" aria-labelledby="nf-title">
      <p className="neu-emboss font-extrabold tracking-tight leading-none text-[96px] sm:text-[160px] select-none" aria-hidden="true">404</p>
      <div className="mt-2 flex items-end gap-3">
        <Mascot mood="hint" className="w-16 h-16 flex-shrink-0" />
        <p className="mb-3 px-4 py-2.5 rounded-2xl rounded-bl-md neu-raised-sm text-sm text-left max-w-xs">
          Я обыскал всё, но такой страницы нет. Наверное, ссылка устарела.
        </p>
      </div>
      <h1 id="nf-title" className="sr-only">Страница не найдена</h1>
      <button type="button" onClick={() => navigate('/', { replace: true })}
        className="mt-8 px-8 py-3.5 rounded-full neu-accent font-semibold">
        На главную
      </button>
    </section>
  );
}
