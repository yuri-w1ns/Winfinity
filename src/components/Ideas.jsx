import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createId } from '../utils/id';
import { useAppStore } from '../store/useAppStore';
import Modal from './ui/Modal';
import { showToast } from '../lib/toast';
import { confirmDialog } from '../lib/dialog';

// Идеи живут в общем хранилище: у гостя — в браузере, у аккаунта — в базе
// (порядок карточек у аккаунта пока хранится в браузере, как порядок папок).
//
// Как в Google Keep: карточки одной высоты, по клику заметка открывается целиком,
// карточку можно перетащить на другое место (мышью сразу, пальцем — долгим нажатием),
// кнопка с булавкой поднимает заметку на первое место.

const CARD = 'rounded-2xl sm:rounded-3xl border border-white/90 shadow-[0_8px_32px_rgba(0,0,0,0.08)]';
const HEIGHT = 'h-44 sm:h-56';
const LONG_PRESS_MS = 350; // столько держать палец, чтобы взять карточку
const MOVE_SLOP = 8;       // на столько пикселей можно сдвинуть палец/мышь, пока это ещё «клик»

const formatDate = (iso) => new Date(iso).toLocaleDateString('ru-RU');

function NoteBody({ note }) {
  return (
    <>
      <h3 className="text-base sm:text-lg font-semibold text-gray-800 leading-snug line-clamp-2 pr-16 [overflow-wrap:anywhere]">
        {note.title}
      </h3>
      {/* Длинный текст плавно растворяется внизу: карточки остаются одной высоты */}
      <p className="mt-2 flex-1 min-h-0 overflow-hidden text-sm text-gray-600 leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] [mask-image:linear-gradient(to_bottom,black_65%,transparent)]">
        {note.content}
      </p>
      <p className="mt-2 text-xs text-gray-500">{formatDate(note.createdAt)}</p>
    </>
  );
}

function NoteEditor({ note, onSave, onDelete, onClose }) {
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  // Хватает заголовка: короткую мысль не обязательно расписывать.
  const valid = Boolean(title.trim());
  // Двойной клик по «Сохранить» не должен создать две одинаковые заметки.
  const savedRef = useRef(false);
  const dirty = title !== (note?.title ?? '') || content !== (note?.content ?? '');
  // Клик мимо окна или Esc не должен молча выбрасывать набранный текст.
  const requestClose = async () => {
    if (dirty && !(await confirmDialog({
      title: 'Закрыть без сохранения?',
      message: 'Изменения в заметке пропадут.',
      confirmText: 'Закрыть',
      danger: true,
    }))) return;
    onClose();
  };
  return (
    <Modal
      onClose={requestClose}
      label={note ? 'Заметка' : 'Новая заметка'}
      className="w-full max-w-2xl max-h-[90dvh] flex flex-col p-5 sm:p-7 bg-white/[0.97] rounded-3xl border border-white shadow-[0_25px_70px_rgba(0,0,0,0.3)]"
    >
      <input
        type="text"
        placeholder="Заголовок"
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full py-1 text-xl font-semibold text-gray-800 bg-transparent focus:outline-none placeholder:text-gray-400"
        autoFocus={!note}
      />
      <textarea
        placeholder="Текст заметки"
        value={content}
        maxLength={20000}
        onChange={(e) => setContent(e.target.value)}
        className="mt-3 w-full flex-1 min-h-[40dvh] text-[15px] leading-relaxed text-gray-700 bg-transparent focus:outline-none placeholder:text-gray-400 resize-none custom-scrollbar"
        autoFocus={Boolean(note)}
      />
      <div className="flex items-center gap-2 mt-4">
        {note && (
          <button
            type="button"
            onClick={onDelete}
            className="px-4 py-2.5 text-sm font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
          >
            Удалить
          </button>
        )}
        <div className="flex-1" />
        <button
          type="button"
          onClick={requestClose}
          className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
        >
          Отмена
        </button>
        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            if (savedRef.current) return;
            savedRef.current = true;
            onSave(title.trim(), content);
          }}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:bg-gray-200 disabled:text-gray-400 rounded-xl transition-colors"
        >
          Сохранить
        </button>
      </div>
    </Modal>
  );
}

const Ideas = () => {
  const notes = useAppStore((s) => s.notes);
  const setNotes = useAppStore((s) => s.setNotes);
  const [editing, setEditing] = useState(null); // null | 'new' | заметка

  // Перетаскивание. order — порядок id, пока карточку тащат (иначе null),
  // drag — где рисовать карточку под пальцем.
  const [order, setOrderState] = useState(null);
  const orderRef = useRef(null); // то же, но без ожидания рендера (нужно в onPointerUp)
  const setOrder = (update) => {
    orderRef.current = typeof update === 'function' ? update(orderRef.current) : update;
    setOrderState(orderRef.current);
  };
  const [drag, setDrag] = useState(null);
  const press = useRef(null);       // нажатие, которое ещё может стать перетаскиванием
  const justDragged = useRef(false); // чтобы отпускание после перетаскивания не открыло заметку

  const byId = new Map(notes.map((n) => [n.id, n]));
  const shown = order ? order.map((id) => byId.get(id)).filter(Boolean) : notes;

  // Пока тащим пальцем, страница не должна прокручиваться.
  useEffect(() => {
    if (!drag) return undefined;
    const stop = (e) => e.preventDefault();
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [drag]);

  const beginDrag = (p) => {
    const rect = p.el.getBoundingClientRect();
    p.started = true;
    setOrder(notes.map((n) => n.id));
    setDrag({ id: p.id, x: p.x, y: p.y, offX: p.x - rect.left, offY: p.y - rect.top, w: rect.width, h: rect.height });
    navigator.vibrate?.(15);
  };

  const onPointerDown = (e, id) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    const p = { id, el: e.currentTarget, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, started: false, touch: e.pointerType !== 'mouse' };
    if (p.touch) p.timer = setTimeout(() => beginDrag(p), LONG_PRESS_MS);
    press.current = p;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const p = press.current;
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const moved = Math.hypot(p.x - p.startX, p.y - p.startY) > MOVE_SLOP;
    if (!p.started) {
      // Палец поехал до долгого нажатия — это прокрутка, а не перетаскивание.
      if (moved && p.touch) { clearTimeout(p.timer); press.current = null; }
      else if (moved) beginDrag(p);
      return;
    }
    setDrag((d) => d && { ...d, x: p.x, y: p.y });
    const target = document.elementFromPoint(p.x, p.y)?.closest('[data-note-id]')?.dataset.noteId;
    if (target && target !== p.id) {
      setOrder((ids) => {
        const next = ids.filter((x) => x !== p.id);
        next.splice(ids.indexOf(target), 0, p.id);
        return next;
      });
    }
  };

  const onPointerUp = () => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    clearTimeout(p.timer);
    if (!p.started) return;
    // Клик после отпускания приходит сразу же; после касания его может не быть вовсе,
    // поэтому флаг живёт ровно до конца этого события.
    justDragged.current = true;
    setTimeout(() => { justDragged.current = false; }, 0);
    const order = orderRef.current;
    setNotes((prev) => {
      const map = new Map(prev.map((n) => [n.id, n]));
      const moved = order.map((id) => map.get(id)).filter(Boolean);
      // Заметки, появившиеся во время перетаскивания (синхронизация), не теряем.
      return [...prev.filter((n) => !order.includes(n.id)), ...moved];
    });
    setOrder(null);
    setDrag(null);
  };

  const open = (note) => {
    if (justDragged.current) return;
    setEditing(note);
  };

  const pinToTop = (id) => setNotes((prev) => [prev.find((n) => n.id === id), ...prev.filter((n) => n.id !== id)]);
  // Удаление с «Отменить»: в заметке может быть много текста.
  const remove = (id) => {
    const index = notes.findIndex((n) => n.id === id);
    if (index === -1) return;
    const removed = notes[index];
    setNotes((prev) => prev.filter((n) => n.id !== id));
    showToast({
      message: 'Заметка удалена',
      actionText: 'Отменить',
      onAction: () => setNotes((prev) => {
        if (prev.some((n) => n.id === id)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      }),
    });
  };

  const save = (title, content) => {
    if (editing === 'new') {
      setNotes((prev) => [{ id: createId(), title, content, createdAt: new Date().toISOString() }, ...prev]);
    } else {
      setNotes((prev) => prev.map((n) => (n.id === editing.id ? { ...n, title, content } : n)));
    }
    setEditing(null);
  };

  const dragged = drag && byId.get(drag.id);

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 custom-scrollbar">
      <div className="w-full max-w-6xl mx-auto">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3 sm:gap-5">
          <button
            type="button"
            onClick={() => setEditing('new')}
            className={`${CARD} ${HEIGHT} card-animation w-full flex flex-col items-center justify-center gap-3 p-4 bg-white/60 hover:bg-white/80 transition-colors`}
          >
            <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-brand-100 flex items-center justify-center">
              <svg className="w-6 h-6 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </span>
            <span className="text-gray-700 font-medium">Новая заметка</span>
          </button>

          {shown.map((note, index) => {
            const isDragged = drag?.id === note.id;
            return (
              <div
                key={note.id}
                data-note-id={note.id}
                role="button"
                tabIndex={0}
                aria-label={`Открыть заметку «${note.title}»`}
                onClick={() => open(note)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setEditing(note); } }}
                onPointerDown={(e) => onPointerDown(e, note.id)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onContextMenu={(e) => { if (press.current?.touch) e.preventDefault(); }}
                className={`${CARD} ${HEIGHT} group relative flex flex-col p-4 sm:p-5 bg-white/85 cursor-pointer select-none [-webkit-touch-callout:none] outline-none focus-visible:ring-2 focus-visible:ring-brand-500 transition-[opacity,box-shadow] duration-200 mouse:hover:shadow-[0_12px_48px_rgba(0,0,0,0.12)] ${
                  isDragged ? 'opacity-30 border-dashed border-gray-400' : ''
                } ${drag ? '' : 'card-animation'}`}
                style={drag ? undefined : { animationDelay: `${Math.min(index + 1, 10) * 0.05}s` }}
              >
                <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex gap-0.5 mouse:opacity-0 mouse:group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                  {index > 0 && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); pinToTop(note.id); }}
                      className="w-9 h-9 flex items-center justify-center text-gray-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                      title="Поднять наверх"
                      aria-label="Поднять наверх"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 17v5" />
                        <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
                      </svg>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); remove(note.id); }}
                    className="w-9 h-9 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title="Удалить"
                    aria-label="Удалить"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
                <NoteBody note={note} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Карточка, которую тащат: едет за курсором/пальцем поверх всего */}
      {dragged && createPortal(
        <div
          className={`${CARD} fixed z-50 flex flex-col p-4 sm:p-5 bg-white pointer-events-none shadow-2xl rotate-2 scale-[1.03]`}
          style={{ left: drag.x - drag.offX, top: drag.y - drag.offY, width: drag.w, height: drag.h }}
          aria-hidden="true"
        >
          <NoteBody note={dragged} />
        </div>,
        document.body,
      )}

      {editing && (
        <NoteEditor
          note={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={save}
          onDelete={() => { remove(editing.id); setEditing(null); }}
        />
      )}
    </div>
  );
};

export default Ideas;
