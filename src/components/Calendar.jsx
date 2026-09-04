import { useState, useEffect } from 'react';
import { createId } from '../utils/id';

const Calendar = ({ onClose, userId }) => {
  const storageKey = userId ? `winfinity_calendar_events_${userId}` : 'winfinity_calendar_events';
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().getDate());
  const [events, setEvents] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    return saved ? JSON.parse(saved) : {};
  });
  const [editingEvent, setEditingEvent] = useState(null);
  const [newEventText, setNewEventText] = useState('');
  
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(events));
  }, [events, storageKey]);


  const daysInMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0
  ).getDate();
  
  const firstDayOfMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  ).getDay();

  const prevMonthDays = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    0
  ).getDate();

  const monthNames = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];

  const monthNamesRu = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];

  const prevMonth = () => {
    const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    const maxDays = new Date(newDate.getFullYear(), newDate.getMonth() + 1, 0).getDate();
    setCurrentDate(newDate);
    setSelectedDate(prev => Math.min(prev, maxDays));
  };

  const nextMonth = () => {
    const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
    const maxDays = new Date(newDate.getFullYear(), newDate.getMonth() + 1, 0).getDate();
    setCurrentDate(newDate);
    setSelectedDate(prev => Math.min(prev, maxDays));
  };


  const startDay = firstDayOfMonth === 0 ? 0 : firstDayOfMonth;

  const isToday = (day) => {
    const today = new Date();
    return day === today.getDate() && 
           currentDate.getMonth() === today.getMonth() &&
           currentDate.getFullYear() === today.getFullYear();
  };

  const getDateKey = (day) => {
    return `${currentDate.getFullYear()}-${currentDate.getMonth()}-${day}`;
  };

  const addEvent = () => {
    if (newEventText.trim()) {
      const key = getDateKey(selectedDate);
      const newEvent = {
        id: createId(),
        text: newEventText.trim(),
        completed: false
      };
      setEvents(prev => ({
        ...prev,
        [key]: [...(prev[key] || []), newEvent]
      }));
      setNewEventText('');
    }
  };

  const deleteEvent = (eventId) => {
    const key = getDateKey(selectedDate);
    setEvents(prev => ({
      ...prev,
      [key]: prev[key].filter(e => e.id !== eventId)
    }));
  };

  const toggleEvent = (eventId) => {
    const key = getDateKey(selectedDate);
    setEvents(prev => ({
      ...prev,
      [key]: prev[key].map(e => 
        e.id === eventId ? { ...e, completed: !e.completed } : e
      )
    }));
  };

  const startEditing = (event) => {
    setEditingEvent({ ...event });
  };

  const saveEdit = () => {
    if (editingEvent && editingEvent.text.trim()) {
      const key = getDateKey(selectedDate);
      setEvents(prev => ({
        ...prev,
        [key]: prev[key].map(e => 
          e.id === editingEvent.id ? { ...e, text: editingEvent.text.trim() } : e
        )
      }));
      setEditingEvent(null);
    }
  };

  const cancelEdit = () => {
    setEditingEvent(null);
  };

  const selectedDateKey = getDateKey(selectedDate);
  const selectedEvents = events[selectedDateKey] || [];

  // Создаём уникальный ключ для месяца (для анимации)
  const monthKey = `${currentDate.getFullYear()}-${currentDate.getMonth()}`;

  return (
    <div className="flex-1 flex items-center justify-center p-6 overflow-y-auto">
      <div className="flex gap-6 w-full max-w-4xl" style={{ height: '650px' }}>
        
        {/* Calendar Container */}
        <div 
          className="flex-1 h-full flex flex-col"
          style={{
            background: 'rgba(255, 255, 255, 0.75)',
            borderRadius: '24px',
            border: '1px solid rgba(255, 255, 255, 0.8)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
            padding: '32px',
            overflow: 'hidden',
          }}
        >
          {/* Month Navigation */}
          <div className="flex items-center justify-between mb-8 px-2 flex-shrink-0">
            <button 
              onClick={prevMonth}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 transition-all text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            
            {/* Month Title - С АНИМАЦИЕЙ */}
            <div className="overflow-hidden">
              <h2 
                key={`month-${monthKey}`}
                className="text-xl font-semibold text-gray-700 tracking-widest month-animation"
              >
                {monthNames[currentDate.getMonth()]}
              </h2>
            </div>
            
            <button 
              onClick={nextMonth}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 transition-all text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Day Headers */}
          <div className="grid grid-cols-7 gap-2 mb-4 flex-shrink-0">
            {['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].map((day, index) => (
              <div 
                key={day} 
                className={`text-center text-xs font-medium py-2 tracking-wider ${
                  index === 0 || index === 6 ? 'text-pink-300' : 'text-gray-400'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid - С АНИМАЦИЕЙ */}
          <div className="flex-1 overflow-hidden">
            <div 
              key={`grid-${monthKey}`}
              className="grid grid-cols-7 gap-2 h-full calendar-grid-animation"
            >
              {/* Previous month days */}
              {Array.from({ length: startDay }).map((_, i) => (
                <div 
                  key={`prev-${i}`} 
                  className="aspect-square flex items-center justify-center text-sm text-gray-300"
                >
                  {prevMonthDays - startDay + i + 1}
                </div>
              ))}
              
              {/* Current month days */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dayIndex = (startDay + i) % 7;
                const isWeekendDay = dayIndex === 0 || dayIndex === 6;
                const isTodayDate = isToday(day);
                const isSelected = selectedDate === day;
                const dayEvents = events[getDateKey(day)] || [];
                const hasEvents = dayEvents.length > 0;
                const hasIncomplete = dayEvents.some(e => !e.completed);
                
                return (
                  <button 
                    key={day}
                    onClick={() => setSelectedDate(day)}
                    className={`
                      aspect-square flex items-center justify-center text-sm font-medium
                      rounded-full transition-all duration-200 relative
                      ${isTodayDate 
                        ? 'bg-purple-300 text-white shadow-md' 
                        : isSelected
                          ? 'bg-purple-100 text-purple-600'
                          : isWeekendDay 
                            ? 'text-pink-400 hover:bg-pink-50' 
                            : 'text-gray-600 hover:bg-gray-100'
                      }
                    `}
                  >
                    {day}
                    {hasEvents && (
                      <span className={`absolute bottom-1 w-1.5 h-1.5 rounded-full ${
                        hasIncomplete ? 'bg-purple-400' : 'bg-green-400'
                      }`}></span>
                    )}
                  </button>
                );
              })}
              
              {/* Next month days */}
              {Array.from({ length: Math.max(0, 42 - startDay - daysInMonth) }).map((_, i) => (
                <div 
                  key={`next-${i}`} 
                  className={`aspect-square flex items-center justify-center text-sm ${
                    (startDay + daysInMonth + i) % 7 === 0 || (startDay + daysInMonth + i) % 7 === 6
                      ? 'text-pink-200'
                      : 'text-gray-300'
                  }`}
                >
                  {String(i + 1).padStart(2, '0')}
                </div>
              ))}
            </div>
          </div>

          {/* Year indicator - С АНИМАЦИЕЙ */}
          <div className="mt-4 text-center flex-shrink-0 overflow-hidden">
            <span 
              key={`year-${monthKey}`}
              className="text-gray-400 text-sm tracking-wider year-animation inline-block"
            >
              {currentDate.getFullYear()}
            </span>
          </div>
        </div>

        {/* Events Panel */}
        <div 
          className="w-80 h-full flex flex-col"
          style={{
            background: 'rgba(255, 255, 255, 0.85)',
            borderRadius: '24px',
            border: '1px solid rgba(255, 255, 255, 0.9)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
            padding: '32px',
            overflow: 'hidden',
          }}
        >
          {/* Selected Date Header */}
          <div className="text-center mb-6 pb-6 border-b border-gray-100 flex-shrink-0 overflow-hidden">
            <div 
              key={`date-${selectedDate}`}
              className="date-animation"
            >
              <div className="text-5xl font-light text-gray-700 mb-2">
                {selectedDate}
              </div>
              <div className="text-sm text-gray-400">
                {monthNamesRu[currentDate.getMonth()]} {currentDate.getFullYear()}
              </div>
            </div>
          </div>

          {/* Events Section Title */}
          <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-4 flex-shrink-0">
            События
          </h3>

          {/* Events List Wrapper */}
          <div className="flex-1 mb-4 overflow-hidden">
            <div className="h-full overflow-y-auto pr-1 custom-scrollbar">
              <div 
                key={`events-${selectedDate}`}
                className="events-container"
              >
                {selectedEvents.length > 0 ? (
                  <div className="space-y-2">
                    {selectedEvents.map((event, index) => (
                      <div 
                        key={event.id}
                        className={`group p-3 rounded-xl border transition-all event-item ${
                          event.completed 
                            ? 'bg-green-50 border-green-100' 
                            : 'bg-white border-gray-100 hover:border-purple-200'
                        }`}
                        style={{
                          animationDelay: `${index * 0.05}s`
                        }}
                      >
                        {editingEvent?.id === event.id ? (
                          /* Режим редактирования */
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editingEvent.text}
                              onChange={(e) => setEditingEvent({ ...editingEvent, text: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEdit();
                                if (e.key === 'Escape') cancelEdit();
                              }}
                              className="w-full px-2 py-1 text-sm border border-purple-200 rounded-lg focus:outline-none focus:border-purple-400"
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button 
                                onClick={saveEdit}
                                className="flex-1 py-1.5 text-xs font-medium bg-purple-100 text-purple-600 rounded-lg hover:bg-purple-200 transition-all"
                              >
                                Сохранить
                              </button>
                              <button 
                                onClick={cancelEdit}
                                className="flex-1 py-1.5 text-xs font-medium bg-gray-100 text-gray-500 rounded-lg hover:bg-gray-200 transition-all"
                              >
                                Отмена
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* Обычный режим */
                          <div className="flex items-start gap-2.5">
                            {/* Checkbox */}
                            <button 
                              onClick={() => toggleEvent(event.id)}
                              className={`w-5 h-5 mt-0.5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                                event.completed 
                                  ? 'bg-green-400 border-green-400' 
                                  : 'border-gray-300 hover:border-purple-400 hover:scale-110'
                              }`}
                            >
                              {event.completed && (
                                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </button>
                            
                            {/* Text */}
                            <span className={`flex-1 text-sm leading-relaxed ${
                              event.completed ? 'text-gray-400 line-through' : 'text-gray-700'
                            }`}>
                              {event.text}
                            </span>
                            
                            {/* Actions */}
                            <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button 
                                onClick={() => startEditing(event)}
                                className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-purple-500 hover:bg-purple-50 rounded-lg transition-all"
                                title="Редактировать"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                              </button>
                              <button 
                                onClick={() => deleteEvent(event.id)}
                                className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                title="Удалить"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-300 text-sm empty-state">
                    Нет событий
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Add Event Input */}
          <div className="pt-4 border-t border-gray-100 space-y-3 flex-shrink-0">
            <input
              type="text"
              value={newEventText}
              onChange={(e) => setNewEventText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addEvent()}
              placeholder="Новое событие..."
              className="w-full px-4 py-3 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-purple-300 focus:bg-white transition-all placeholder:text-gray-400"
            />
            <button 
              onClick={addEvent}
              disabled={!newEventText.trim()}
              className="w-full py-3 bg-gradient-to-r from-purple-200 to-purple-300 hover:from-purple-300 hover:to-purple-400 disabled:from-gray-100 disabled:to-gray-100 disabled:text-gray-300 text-purple-700 font-medium text-sm rounded-xl transition-all duration-200 shadow-sm hover:shadow-md disabled:shadow-none"
            >
              Добавить событие
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #9ca3af;
        }

        /* Анимация названия месяца */
        .month-animation {
          animation: monthFadeIn 0.4s ease-out forwards;
        }

        @keyframes monthFadeIn {
          0% {
            opacity: 0;
            transform: translateY(-15px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Анимация сетки календаря */
        .calendar-grid-animation {
          animation: gridFadeIn 0.4s ease-out forwards;
        }

        @keyframes gridFadeIn {
          0% {
            opacity: 0;
            transform: scale(0.95);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }

        /* Анимация года */
        .year-animation {
          animation: yearFadeIn 0.4s ease-out forwards;
        }

        @keyframes yearFadeIn {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Анимация для даты */
        .date-animation {
          animation: dateFadeIn 0.4s ease-out forwards;
        }

        @keyframes dateFadeIn {
          0% {
            opacity: 0;
            transform: translateY(-12px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Анимация для контейнера событий */
        .events-container {
          animation: containerFadeIn 0.3s ease-out forwards;
        }

        @keyframes containerFadeIn {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }

        /* Анимация для каждого события */
        .events-container .event-item {
          opacity: 0;
          animation: eventSlideIn 0.35s ease-out forwards;
        }

        @keyframes eventSlideIn {
          0% {
            opacity: 0;
            transform: translateY(12px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Анимация для пустого состояния */
        .events-container .empty-state {
          animation: emptyFadeIn 0.4s ease-out forwards;
        }

        @keyframes emptyFadeIn {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
};

export default Calendar;
