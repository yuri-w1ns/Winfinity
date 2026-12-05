import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// Общее модальное окно: затемнение, закрытие по Esc и клику мимо окна,
// фокус внутрь окна при открытии и обратно на кнопку при закрытии.
// Раньше каждая модалка повторяла это сама, и Esc работал не везде.
//
// className — вид самого окна (размер, фон, скругление), он у модалок разный.
// align="bottom" — на телефоне окно выезжает снизу, с sm — по центру.
// Открытые окна по порядку. Окно поверх окна (например, «Закрыть без сохранения?»
// над заметкой): Esc и Tab обрабатывает только верхнее. Раньше Esc ловили оба,
// и закрывалось сразу два окна (или нижнее снова спрашивало подтверждение).
const modalStack = [];
const isTopModal = (panel) => modalStack[modalStack.length - 1] === panel;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({ onClose, label, className = '', align = 'center', children }) {
  const panelRef = useRef(null);
  // Закрываем, только если нажали И отпустили мышь на затемнении:
  // иначе выделение текста в поле, отпущенное за краем окна, закрывало бы его.
  const pressedOnOverlay = useRef(false);
  // onClose обычно новая функция на каждый рендер: держим её в ref,
  // чтобы эффект ниже сработал один раз и не дёргал фокус при каждом вводе.
  const onCloseRef = useRef(onClose);
  // Что было в фокусе до открытия (до autoFocus полей внутри) — туда вернём фокус.
  const previousFocus = useRef(document.activeElement);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    const previous = previousFocus.current;
    const panel = panelRef.current;
    modalStack.push(panel);
    // Фокус в окно, если внутри ещё ничего не сфокусировано: autoFocus у поля важнее,
    // а React ставит его позже этого эффекта, поэтому проверяем в следующем кадре.
    const frame = requestAnimationFrame(() => {
      if (panel && !panel.contains(document.activeElement)) panel.focus();
    });
    const onKey = (e) => {
      if (!isTopModal(panel)) return;
      // defaultPrevented — Esc уже обработало поле внутри (например, отмена переименования).
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        onCloseRef.current?.();
        return;
      }
      // Tab не выпускает фокус за окно: иначе с клавиатуры можно было уйти
      // к кнопкам страницы под затемнением.
      if (e.key === 'Tab' && panel) {
        const focusable = [...panel.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (!focusable.length) { e.preventDefault(); panel.focus(); return; }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const inside = panel.contains(document.activeElement);
        if (e.shiftKey && (document.activeElement === first || !inside || document.activeElement === panel)) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
          e.preventDefault(); first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
      const at = modalStack.lastIndexOf(panel);
      if (at !== -1) modalStack.splice(at, 1);
      // Возвращаем фокус, только когда окно правда закрылось (в StrictMode React
      // «снимает» эффект понарошку, а окно остаётся на месте).
      requestAnimationFrame(() => {
        if (panel?.isConnected) return;
        if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
      });
    };
  }, []);

  // Шторка снизу на телефоне прилегает к краям экрана, окно по центру — с отступом.
  const position = align === 'bottom' ? 'items-end sm:items-center p-0 sm:p-6' : 'items-center p-4 sm:p-6';
  // Своя анимация окна (например, выезд шторки) заменяет стандартную.
  const animation = className.includes('animate-') ? '' : 'animate-modal-in';

  return createPortal(
    <div
      className={`fixed inset-0 z-[9999] bg-black/45 backdrop-blur-md flex justify-center ${position} animate-fade-in`}
      onMouseDown={(e) => { pressedOnOverlay.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        if (pressedOnOverlay.current && e.target === e.currentTarget) onClose?.();
        pressedOnOverlay.current = false;
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`outline-none ${animation} ${className}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
