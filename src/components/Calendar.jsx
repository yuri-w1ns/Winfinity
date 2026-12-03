import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../store/useAppStore';
import { useTaskData } from '../hooks/useTaskData';
import { createItem } from '../lib/itemLogic';
import { TITLE_MAX_LENGTH, isHabit, isDueOn, localDay } from '../lib/gameRules';
import { STATS } from '../data/stats';
import { isDone, isFocus, isDoneOn } from '../lib/completions';
import { showToast } from '../lib/toast';

const STAT_HEX = Object.fromEntries(STATS.map((st) => [st.id, st.hex]));

// Календарь показывает обычные задачи, у которых есть дата (dueDate 'YYYY-MM-DD').
// Отдельных «событий» больше нет: дело в календаре — та же задача, она даёт опыт
// и видна во вкладке «Задачи». Внутри компонента задача выглядит как событие
// { id, day, text, completed }, чтобы не переписывать разметку.
const Calendar = () => {
  const { tasks, completions, setItems } = useAppStore(
    useShallow((s) => ({ tasks: s.tasks, completions: s.completions, setItems: s.setItems })),
  );
  const [newStat, setNewStat] = useState('success');
  const { handleToggleTask } = useTaskData();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().getDate());
  const [editingEvent, setEditingEvent] = useState(null);
  const [newEventText, setNewEventText] = useState('');

  // Для отрисовки удобнее словарь «день -> задачи этого дня».
  const events = useMemo(() => {
    const byDay = {};
    for (const t of tasks) {
      if (!t.dueDate) continue;
      (byDay[t.dueDate] ||= []).push({ id: t.id, day: t.dueDate, text: t.title, completed: Boolean(t.completed) });
    }
    return byDay;
  }, [tasks]);

  // Что сделано в этот день: по точке на каждую прокачанную характеристику
  // (выполненные задачи, квесты и фокус-сессии из журнала).
  const doneStats = useMemo(() => {
    const byDay = {};
    for (const c of completions) {
      if (!(isDone(c) || isFocus(c)) || !c.statType || !STAT_HEX[c.statType]) continue;
      (byDay[c.day] ||= new Set()).add(c.statType);
    }
    return byDay;
  }, [completions]);

  const setTasks = (fn) => setItems('tasks', fn);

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


  // Неделя с понедельника: сколько клеток прошлого месяца перед 1-м числом.
  const startDay = (firstDayOfMonth + 6) % 7;

  const isToday = (day) => {
    const today = new Date();
    return day === today.getDate() && 
           currentDate.getMonth() === today.getMonth() &&
           currentDate.getFullYear() === today.getFullYear();
  };

  const getDateKey = (day) =>
    `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  // Новая задача на выбранный день: маленькая (10 XP), качает выбранную характеристику.
  const addEvent = () => {
    const title = newEventText.trim().slice(0, TITLE_MAX_LENGTH);
    if (!title) return;
    setTasks(prev => [
      createItem(
        { title, icon: '📅', dueDate: getDateKey(selectedDate), statType: newStat, xpReward: 10, statBonus: 1 },
        { type: 'task', items: prev },
      ),
      ...prev,
    ]);
    setNewEventText('');
  };

  // Удаление с «Отменить», как на главной: раньше задача пропадала без возврата.
  const deleteEvent = (eventId) => {
    let removed = null;
    let index = -1;
    setTasks(prev => {
      index = prev.findIndex(t => t.id === eventId);
      removed = prev[index] ?? null;
      return prev.filter(t => t.id !== eventId);
    });
    if (!removed) return;
    showToast({
      message: 'Задача удалена',
      actionText: 'Отменить',
      onAction: () => setTasks(prev => {
        if (prev.some(t => t.id === eventId)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      }),
    });
  };

  const goToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDate(now.getDate());
  };

  // Отметка — как во вкладке «Задачи»: с опытом и записью в журнал.
  const toggleEvent = (eventId) => handleToggleTask(eventId);

  const startEditing = (event) => {
    setEditingEvent({ ...event });
  };

  const saveEdit = () => {
    if (editingEvent && editingEvent.text.trim()) {
      setTasks(prev => prev.map(t =>
        t.id === editingEvent.id ? { ...t, title: editingEvent.text.trim().slice(0, TITLE_MAX_LENGTH) } : t
      ));
      setEditingEvent(null);
    }
  };

  const cancelEdit = () => {
    setEditingEvent(null);
  };

  const selectedDateKey = getDateKey(selectedDate);
  const todayKey = localDay();
  // Привычки тоже видны на своих днях. Отметить можно только сегодняшнюю:
  // отметка привычки всегда «за сегодня», задним числом журнал её не примет.
  const selectedHabits = tasks
    .filter((t) => isHabit(t) && isDueOn(t, selectedDateKey))
    .map((t) => ({
      id: t.id, day: selectedDateKey, text: t.title, habit: true,
      completed: isDoneOn(completions, t.id, selectedDateKey),
      locked: selectedDateKey !== todayKey,
    }));
  const selectedEvents = [...(events[selectedDateKey] || []), ...selectedHabits];
  const viewingCurrentMonth = currentDate.getMonth() === new Date().getMonth()
    && currentDate.getFullYear() === new Date().getFullYear();

  // Создаём уникальный ключ для месяца (для анимации)
  const monthKey = `${currentDate.getFullYear()}-${currentDate.getMonth()}`;

  return (
    <div className="flex-1 overflow-y-auto scroll-fade p-3 sm:p-6 custom-scrollbar">
      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 w-full max-w-5xl mx-auto min-h-full">
        
        {/* Calendar Container */}
        <div 
          className="flex-1 flex flex-col p-4 sm:p-6 rounded-3xl"
          style={{
            background: 'rgb(var(--white) / 0.75)',
            border: '1px solid rgb(var(--white) / 0.8)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
            overflow: 'hidden',
          }}
        >
          {/* Month Navigation */}
          <div className="flex items-center justify-between mb-3 sm:mb-5 px-1 sm:px-2 flex-shrink-0">
            <button type="button" 
              onClick={prevMonth}
              aria-label="Предыдущий месяц"
              title="Предыдущий месяц"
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
                className="text-xl font-semibold text-gray-700 tracking-wide month-animation"
              >
                {monthNamesRu[currentDate.getMonth()]} <span className="text-gray-400 font-normal">{currentDate.getFullYear()}</span>
              </h2>
            </div>
            
            <button type="button" 
              onClick={nextMonth}
              aria-label="Следующий месяц"
              title="Следующий месяц"
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 transition-all text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Day Headers */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 sm:mb-4 flex-shrink-0">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day, index) => (
              <div 
                key={day} 
                className={`text-center text-xs font-medium py-2 tracking-wider ${
                  index >= 5 ? 'text-pink-400' : 'text-gray-500'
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
              className="grid grid-cols-7 gap-1 sm:gap-2 justify-items-center content-start calendar-grid-animation"
            >
              {/* Previous month days */}
              {Array.from({ length: startDay }).map((_, i) => (
                <div 
                  key={`prev-${i}`} 
                  className="w-full max-w-[52px] [@media(max-height:820px)]:max-w-[40px] aspect-square flex items-center justify-center text-sm text-gray-400"
                >
                  {prevMonthDays - startDay + i + 1}
                </div>
              ))}
              
              {/* Current month days */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dayIndex = (startDay + i) % 7;
                const isWeekendDay = dayIndex >= 5;
                const isTodayDate = isToday(day);
                const isSelected = selectedDate === day;
                const dayEvents = events[getDateKey(day)] || [];
                const hasIncomplete = dayEvents.some(e => !e.completed);
                const statsDone = STATS.filter((st) => doneStats[getDateKey(day)]?.has(st.id));
                
                return (
                  <button type="button" 
                    key={day}
                    onClick={() => setSelectedDate(day)}
                    className={`
                      w-full max-w-[52px] [@media(max-height:820px)]:max-w-[40px] aspect-square flex items-center justify-center text-sm font-medium
                      rounded-full transition-all duration-200 relative
                      ${isTodayDate 
                        ? 'bg-brand-600 text-white shadow-md' 
                        : isSelected
                          ? 'bg-brand-100 text-brand-600'
                          : isWeekendDay 
                            ? 'text-pink-400 hover:bg-pink-50' 
                            : 'text-gray-600 hover:bg-gray-100'
                      }
                    `}
                  >
                    {day}
                    {/* Точки: кольцо — есть невыполненные задачи, цветные — что прокачал в этот день */}
                    {(hasIncomplete || statsDone.length > 0) && (
                      <span className="absolute bottom-1 flex gap-[3px]" aria-hidden="true">
                        {hasIncomplete && (
                          <span className={`w-1.5 h-1.5 rounded-full border ${isTodayDate ? 'border-white' : 'border-brand-500'}`} />
                        )}
                        {statsDone.map((st) => (
                          <span key={st.id} className="w-1.5 h-1.5 rounded-full" style={{ background: st.hex }} />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
              
              {/* Next month days */}
              {Array.from({ length: Math.max(0, 42 - startDay - daysInMonth) }).map((_, i) => (
                <div 
                  key={`next-${i}`} 
                  className={`w-full max-w-[52px] [@media(max-height:820px)]:max-w-[40px] aspect-square flex items-center justify-center text-sm ${
                    (startDay + daysInMonth + i) % 7 >= 5
                      ? 'text-pink-300'
                      : 'text-gray-400'
                  }`}
                >
                  {String(i + 1).padStart(2, '0')}
                </div>
              ))}
            </div>
          </div>

          {/* Вернуться к сегодняшнему дню с другого месяца */}
          {!viewingCurrentMonth && (
            <div className="mt-4 text-center flex-shrink-0">
              <button type="button" onClick={goToday}
                className="px-4 py-1.5 rounded-full text-sm font-medium text-brand-600 bg-brand-50 hover:bg-brand-100 transition-colors">
                Сегодня
              </button>
            </div>
          )}
        </div>

        {/* Events Panel */}
        <div 
          className="w-full lg:w-80 flex flex-col p-4 sm:p-8 rounded-3xl flex-shrink-0 lg:min-h-0"
          style={{
            background: 'rgb(var(--white) / 0.85)',
            border: '1px solid rgb(var(--white) / 0.9)',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
            overflow: 'hidden',
          }}
        >
          {/* Selected Date Header */}
          <div className="text-center mb-4 pb-4 sm:mb-6 sm:pb-6 border-b border-gray-100 flex-shrink-0 overflow-hidden">
            <div 
              key={`date-${selectedDate}`}
              className="date-animation"
            >
              <div className="text-4xl sm:text-5xl font-light text-gray-700 mb-1 sm:mb-2">
                {selectedDate}
              </div>
              <div className="text-sm text-gray-500">
                {monthNamesRu[currentDate.getMonth()]} {currentDate.getFullYear()}
              </div>
            </div>
          </div>

          {/* Events Section Title */}
          <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-4 flex-shrink-0">
            Задачи на день
          </h3>

          {/* Events List Wrapper */}
          <div className="flex-1 mb-4 lg:overflow-hidden">
            <div className="lg:h-full lg:overflow-y-auto pr-1 custom-scrollbar">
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
                            : 'bg-white border-gray-100 hover:border-brand-200'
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
                              maxLength={500}
                              onChange={(e) => setEditingEvent({ ...editingEvent, text: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEdit();
                                if (e.key === 'Escape') cancelEdit();
                              }}
                              className="w-full px-2 py-1 text-sm border border-brand-200 rounded-lg focus:outline-none focus:border-brand-400"
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button type="button" 
                                onClick={saveEdit}
                                className="flex-1 py-1.5 text-xs font-medium bg-brand-100 text-brand-600 rounded-lg hover:bg-brand-200 transition-all"
                              >
                                Сохранить
                              </button>
                              <button type="button" 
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
                            <button type="button" 
                              onClick={() => toggleEvent(event.id)}
                              disabled={event.locked}
                              aria-label={event.completed ? 'Снять отметку' : 'Отметить выполненной'}
                              title={event.locked ? 'Привычку отмечают в её день' : undefined}
                              className={`w-5 h-5 mt-0.5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all disabled:cursor-default disabled:opacity-60 ${
                                event.completed 
                                  ? 'bg-green-400 border-green-400' 
                                  : 'border-gray-300 hover:border-brand-400'
                              }`}
                            >
                              {event.completed && (
                                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </button>
                            
                            {/* Text */}
                            <span className={`flex-1 min-w-0 break-words [overflow-wrap:anywhere] text-sm leading-relaxed ${
                              event.completed ? 'text-gray-400 line-through' : 'text-gray-700'
                            }`}>
                              {event.text}
                              {event.habit && <span className="ml-1.5 align-middle text-[11px] font-medium text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded-md no-underline inline-block">привычка</span>}
                            </span>
                            
                            {/* Actions (привычку правят во вкладке «Задачи») */}
                            {!event.habit && (
                            <div className="flex gap-0.5 mouse:opacity-0 mouse:group-hover:opacity-100 transition-opacity">
                              <button type="button" 
                                onClick={() => startEditing(event)}
                                className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-brand-500 hover:bg-brand-50 rounded-lg transition-all"
                                title="Редактировать"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                              </button>
                              <button type="button" 
                                onClick={() => deleteEvent(event.id)}
                                className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                title="Удалить"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500 text-sm empty-state">
                    Нет задач на этот день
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
              maxLength={500}
              onChange={(e) => setNewEventText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addEvent()}
              placeholder="Новая задача на этот день..."
              className="w-full px-4 py-3 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-300 focus:bg-white transition-all placeholder:text-gray-400"
            />
            {/* Что качает задача */}
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Характеристика">
              {STATS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  role="radio"
                  aria-checked={newStat === st.id}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setNewStat(st.id)}
                  className={`min-w-0 flex items-center justify-center gap-1 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    newStat === st.id ? st.chip : 'border-transparent bg-gray-50 text-gray-500 hover:bg-gray-100'
                  }`}
                >
                  <span aria-hidden="true">{st.icon}</span>
                  <span className="truncate">{st.label}</span>
                </button>
              ))}
            </div>
            <button type="button"
              // Не забираем фокус у поля: иначе на телефоне при нажатии поле теряет фокус,
              // снова появляется нижнее меню, кнопка съезжает, и нажатие не срабатывает.
              onMouseDown={(e) => e.preventDefault()}
              onClick={addEvent}
              disabled={!newEventText.trim()}
              className="w-full py-3 bg-brand-600 hover:bg-brand-700 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold text-sm rounded-xl transition-all duration-200 shadow-sm hover:shadow-md disabled:shadow-none"
            >
              Добавить задачу
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};

export default Calendar;
