import { useState } from 'react';
import { createId } from '../utils/id';
import { useAppStore } from '../store/useAppStore';

// Идеи живут в общем хранилище: у гостя — в браузере, у аккаунта — в базе.
const Ideas = () => {
  const notes = useAppStore((s) => s.notes);
  const setNotes = useAppStore((s) => s.setNotes);
  const [editingNote, setEditingNote] = useState(null);
  const [isCreatingNote, setIsCreatingNote] = useState(false);
  const [newNote, setNewNote] = useState({ title: '', content: '' });
  const [expandedId, setExpandedId] = useState(null);


  const addNote = () => {
    if (newNote.title.trim() && newNote.content.trim()) {
      setNotes([{
        id: createId(),
        title: newNote.title.trim(),
        content: newNote.content,
        createdAt: new Date().toISOString()
      }, ...notes]);
      setNewNote({ title: '', content: '' });
      setIsCreatingNote(false);
    }
  };

  const deleteNote = (id) => {
    setNotes(prev => prev.filter(note => note.id !== id));
  };

  const startEditing = (note) => {
    setEditingNote({ ...note });
  };

  const saveEdit = () => {
    if (editingNote && editingNote.title.trim() && editingNote.content.trim()) {
      setNotes(prev => prev.map(note =>
        note.id === editingNote.id ? { ...editingNote, title: editingNote.title.trim() } : note
      ));
      setEditingNote(null);
    }
  };

  const cancelEdit = () => {
    setEditingNote(null);
  };

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 custom-scrollbar">
      <div className="w-full max-w-6xl mx-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-4 sm:mb-8">
          <h2 className="text-xl sm:text-2xl font-semibold text-gray-700 flex items-center gap-2 sm:gap-3">
            <span className="text-2xl sm:text-3xl">💡</span>
            Идеи и заметки
          </h2>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3 sm:gap-6">
          
          {/* Add Note Card - ПЕРВАЯ КАРТОЧКА */}
          {!isCreatingNote ? (
            <button
              type="button"
              key="add-card"
              className="card-animation w-full flex sm:flex-col items-center sm:justify-center gap-3 p-4 sm:p-6 min-h-14 sm:min-h-[220px] text-left sm:text-center bg-white/75 border border-white/80 rounded-2xl sm:rounded-3xl shadow-[0_8px_32px_rgba(0,0,0,0.08)] transition-[transform,box-shadow] duration-300 mouse:hover:-translate-y-1 mouse:hover:shadow-[0_12px_48px_rgba(0,0,0,0.12)]"
              onClick={() => setIsCreatingNote(true)}
            >
                <span className="w-10 h-10 sm:w-16 sm:h-16 flex-shrink-0 rounded-full bg-purple-100 flex items-center justify-center">
                  <svg className="w-5 h-5 sm:w-8 sm:h-8 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </span>
                <span className="text-gray-600 font-medium">Добавить заметку</span>
            </button>
          ) : (
            /* Creating Note Card */
            <div
              key="creating-card"
              className="card-animation flex flex-col p-4 sm:p-6 sm:min-h-[220px] bg-white/85 border border-white/90 rounded-2xl sm:rounded-3xl shadow-[0_8px_32px_rgba(0,0,0,0.08)]"
            >
              <input
                type="text"
                placeholder="Заголовок..."
                value={newNote.title}
                maxLength={200}
                onChange={(e) => setNewNote({ ...newNote, title: e.target.value })}
                className="w-full mb-4 px-0 py-2 text-xl font-semibold bg-transparent border-none focus:outline-none placeholder:text-gray-300"
                autoFocus
              />
              <textarea
                placeholder="Контент"
                value={newNote.content}
                maxLength={20000}
                onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
                className="w-full flex-1 px-0 py-2 text-sm bg-transparent border-none focus:outline-none placeholder:text-gray-400 resize-none"
                rows={6}
              />
              <div className="flex gap-2 mt-4">
                <button type="button" 
                  onClick={addNote}
                  disabled={!newNote.title.trim() || !newNote.content.trim()}
                  className="flex-1 py-2.5 bg-gradient-to-r from-purple-200 to-purple-300 hover:from-purple-300 hover:to-purple-400 disabled:from-gray-100 disabled:to-gray-100 disabled:text-gray-300 text-purple-700 font-medium text-sm rounded-xl transition-all duration-200 shadow-sm hover:shadow-md disabled:shadow-none"
                >
                  Сохранить
                </button>
                <button type="button" 
                  onClick={() => {
                    setIsCreatingNote(false);
                    setNewNote({ title: '', content: '' });
                  }}
                  className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-medium text-sm rounded-xl transition-all"
                >
                  Отмена
                </button>
              </div>
            </div>
          )}

          {/* Notes Cards */}
          {notes.map((note, index) => (
            <div
              key={note.id}
              className="card-animation group relative flex flex-col p-4 sm:p-6 sm:min-h-[220px] bg-white/85 border border-white/90 rounded-2xl sm:rounded-3xl shadow-[0_8px_32px_rgba(0,0,0,0.08)] transition-[transform,box-shadow] duration-300 mouse:hover:-translate-y-1 mouse:hover:shadow-[0_12px_48px_rgba(0,0,0,0.12)]"
              style={{ animationDelay: `${(index + 1) * 0.1}s` }}
            >
              {editingNote?.id === note.id ? (
                /* Editing Mode */
                <div className="flex flex-col h-full">
                  <input
                    type="text"
                    value={editingNote.title}
                    maxLength={200}
                    onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })}
                    className="w-full mb-4 px-0 py-2 text-xl font-semibold bg-transparent border-none focus:outline-none"
                    autoFocus
                  />
                  <textarea
                    value={editingNote.content}
                    maxLength={20000}
                    onChange={(e) => setEditingNote({ ...editingNote, content: e.target.value })}
                    className="w-full flex-1 px-0 py-2 text-sm bg-transparent border-none focus:outline-none resize-none"
                    rows={6}
                  />
                  <div className="flex gap-2 mt-4">
                    <button type="button" 
                      onClick={saveEdit}
                      className="flex-1 py-2 text-sm font-medium bg-purple-100 text-purple-600 rounded-lg hover:bg-purple-200 transition-all"
                    >
                      Сохранить
                    </button>
                    <button type="button" 
                      onClick={cancelEdit}
                      className="flex-1 py-2 text-sm font-medium bg-gray-100 text-gray-500 rounded-lg hover:bg-gray-200 transition-all"
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              ) : (
                /* View Mode */
                <>
                  {/* Action Buttons */}
                  <div className="absolute top-2 right-2 sm:top-4 sm:right-4 flex gap-1 mouse:opacity-0 mouse:group-hover:opacity-100 transition-opacity">
                    <button type="button" 
                      onClick={() => startEditing(note)}
                      className="w-10 h-10 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 rounded-lg transition-all"
                      title="Редактировать"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                    <button type="button" 
                      onClick={() => deleteNote(note.id)}
                      className="w-10 h-10 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      title="Удалить"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>

                  {/* Content */}
                  <div className="flex-1 flex flex-col">
                    <h3 className="text-lg sm:text-xl font-semibold text-gray-700 mb-2 sm:mb-4 pr-20 leading-tight [overflow-wrap:anywhere]">
                      {note.title}
                    </h3>
                    {/* Длинную заметку показываем первыми строками, по тапу целиком */}
                    <p
                      onClick={() => setExpandedId(expandedId === note.id ? null : note.id)}
                      className={`text-sm text-gray-600 leading-relaxed flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] cursor-pointer ${
                        expandedId === note.id ? '' : 'line-clamp-6'
                      }`}
                    >
                      {note.content}
                    </p>
                  </div>

                  {/* Date */}
                  <div className="mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span>{new Date(note.createdAt).toLocaleDateString('ru-RU')}</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};

export default Ideas;
