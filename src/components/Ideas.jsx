import { useState, useEffect } from 'react';
import { createId } from '../utils/id';

const Ideas = ({ onClose, userId }) => {
  const storageKey = userId ? `winfinity_notes_${userId}` : 'winfinity_notes';
  const [notes, setNotes] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    return saved ? JSON.parse(saved).map(note => ({
      ...note,
      createdAt: new Date(note.createdAt)
    })) : [];
  });
  const [editingNote, setEditingNote] = useState(null);
  const [isCreatingNote, setIsCreatingNote] = useState(false);
  const [newNote, setNewNote] = useState({ title: '', content: '' });

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(notes));
  }, [notes, storageKey]);


  const addNote = () => {
    if (newNote.title.trim() && newNote.content.trim()) {
      setNotes([{
        id: createId(),
        ...newNote,
        createdAt: new Date()
      }, ...notes]);
      setNewNote({ title: '', content: '' });
      setIsCreatingNote(false);
    }
  };

  const deleteNote = (id) => {
    setNotes(notes.filter(note => note.id !== id));
  };

  const startEditing = (note) => {
    setEditingNote({ ...note });
  };

  const saveEdit = () => {
    if (editingNote && editingNote.title.trim() && editingNote.content.trim()) {
      setNotes(notes.map(note => 
        note.id === editingNote.id ? editingNote : note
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          
          {/* Add Note Card - ПЕРВАЯ КАРТОЧКА */}
          {!isCreatingNote ? (
            <div 
              key="add-card"
              className="card-animation"
              style={{
                background: 'rgba(255, 255, 255, 0.75)',
                borderRadius: '24px',
                border: '1px solid rgba(255, 255, 255, 0.8)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                padding: '32px',
                minHeight: '320px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
              }}
              onClick={() => setIsCreatingNote(true)}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 12px 48px rgba(0, 0, 0, 0.12)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.08)';
              }}
            >
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-purple-100 flex items-center justify-center">
                  <svg className="w-8 h-8 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <p className="text-gray-600 font-medium">Добавить заметку</p>
              </div>
            </div>
          ) : (
            /* Creating Note Card */
            <div 
              key="creating-card"
              className="card-animation"
              style={{
                background: 'rgba(255, 255, 255, 0.85)',
                borderRadius: '24px',
                border: '1px solid rgba(255, 255, 255, 0.9)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                padding: '32px',
                minHeight: '320px',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <input
                type="text"
                placeholder="Заголовок..."
                value={newNote.title}
                onChange={(e) => setNewNote({ ...newNote, title: e.target.value })}
                className="w-full mb-4 px-0 py-2 text-xl font-semibold bg-transparent border-none focus:outline-none placeholder:text-gray-300"
                autoFocus
              />
              <textarea
                placeholder="Контент"
                value={newNote.content}
                onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
                className="w-full flex-1 px-0 py-2 text-sm bg-transparent border-none focus:outline-none placeholder:text-gray-400 resize-none"
                rows={6}
              />
              <div className="flex gap-2 mt-4">
                <button 
                  onClick={addNote}
                  disabled={!newNote.title.trim() || !newNote.content.trim()}
                  className="flex-1 py-2.5 bg-gradient-to-r from-purple-200 to-purple-300 hover:from-purple-300 hover:to-purple-400 disabled:from-gray-100 disabled:to-gray-100 disabled:text-gray-300 text-purple-700 font-medium text-sm rounded-xl transition-all duration-200 shadow-sm hover:shadow-md disabled:shadow-none"
                >
                  Сохранить
                </button>
                <button 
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
              className="card-animation group"
              style={{
                background: 'rgba(255, 255, 255, 0.85)',
                borderRadius: '24px',
                border: '1px solid rgba(255, 255, 255, 0.9)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                padding: '32px',
                minHeight: '320px',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
                transition: 'all 0.3s ease',
                animationDelay: `${(index + 1) * 0.1}s`
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 12px 48px rgba(0, 0, 0, 0.12)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.08)';
              }}
            >
              {editingNote?.id === note.id ? (
                /* Editing Mode */
                <div className="flex flex-col h-full">
                  <input
                    type="text"
                    value={editingNote.title}
                    onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })}
                    className="w-full mb-4 px-0 py-2 text-xl font-semibold bg-transparent border-none focus:outline-none"
                    autoFocus
                  />
                  <textarea
                    value={editingNote.content}
                    onChange={(e) => setEditingNote({ ...editingNote, content: e.target.value })}
                    className="w-full flex-1 px-0 py-2 text-sm bg-transparent border-none focus:outline-none resize-none"
                    rows={6}
                  />
                  <div className="flex gap-2 mt-4">
                    <button 
                      onClick={saveEdit}
                      className="flex-1 py-2 text-sm font-medium bg-purple-100 text-purple-600 rounded-lg hover:bg-purple-200 transition-all"
                    >
                      Сохранить
                    </button>
                    <button 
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
                  <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => startEditing(note)}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 rounded-lg transition-all"
                      title="Редактировать"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                    </button>
                    <button 
                      onClick={() => deleteNote(note.id)}
                      className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      title="Удалить"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>

                  {/* Content */}
                  <div className="flex-1 flex flex-col">
                    <h3 className="text-xl font-semibold text-gray-700 mb-4 pr-16 leading-tight">
                      {note.title}
                    </h3>
                    <p className="text-sm text-gray-600 leading-relaxed flex-1">
                      {note.content}
                    </p>
                  </div>

                  {/* Date */}
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span>{note.createdAt.toLocaleDateString('ru-RU')}</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <style jsx>{`
        .card-animation {
          opacity: 0;
          animation: cardFadeIn 0.5s ease-out forwards;
        }

        @keyframes cardFadeIn {
          0% {
            opacity: 0;
            transform: translateY(20px) scale(0.95);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </div>
  );
};

export default Ideas;
