'use client';

import React, { useState, useMemo } from 'react';
import {
  ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, Video,
  ExternalLink, MessageSquarePlus, CheckCircle2, ArrowRightCircle, PauseCircle
} from 'lucide-react';

const STATUS_COLORS = {
  scheduled: 'bg-sky-950/70 text-sky-300 border-sky-800/70',
  continuing: 'bg-amber-950/70 text-amber-300 border-amber-800/70',
  follow_up: 'bg-amber-950/70 text-amber-300 border-amber-800/70',
  postponed: 'bg-orange-950/70 text-orange-300 border-orange-800/70',
  closed: 'bg-emerald-950/70 text-emerald-300 border-emerald-800/70',
};

const STATUS_LABELS = {
  scheduled: 'Scheduled',
  continuing: 'Continuing',
  follow_up: 'Continuing',
  postponed: 'Postponed',
  closed: 'Complete & Closed',
};

export default function MeetingsFlowCalendar({ meetings = [], onOpenUpdate, onOpenTaskUpdate, onOpenReschedule }) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(todayStr);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  // Build calendar cells (Sunday-Saturday)
  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ day, dateStr });
    }
    return cells;
  }, [year, month]);

  // Map every Meeting + Task FollowUp/NextDate onto dateStr
  const eventsByDate = useMemo(() => {
    const map = {};
    const addEvent = (dateStr, ev) => {
      if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(ev);
    };

    meetings.forEach((m) => {
      // Main meeting date
      addEvent(m.meetingDate, {
        key: `m-${m.id}`,
        kind: 'meeting',
        dateStr: m.meetingDate,
        time: m.meetingTime,
        person: m.assignedTo,
        title: m.title,
        status: m.status,
        meeting: m,
      });

      // Individual task follow-up / next dates
      (m.taskItems || []).forEach((t, idx) => {
        const targetDate = t.nextDate || t.followUpDate;
        if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
          addEvent(targetDate, {
            key: `t-${m.id}-${t.id}`,
            kind: 'task',
            dateStr: targetDate,
            time: m.meetingTime,
            person: m.assignedTo,
            title: `${idx + 1}. ${t.title}`,
            status: t.status,
            task: t,
            meeting: m,
          });
        }
      });
    });

    return map;
  }, [meetings]);

  const selectedDayEvents = eventsByDate[selectedDay] || [];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Monthly Calendar Grid */}
      <div className="xl:col-span-8 bg-[#1e293b] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <CalendarIcon size={18} className="text-vedicana-gold" />
            <h2 className="text-lg font-serif font-bold text-white">{monthLabel}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 p-1.5 rounded-lg cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => {
                const now = new Date();
                setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDay(todayStr);
              }}
              className="bg-slate-900 hover:bg-slate-800 text-vedicana-gold border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
            >
              Today
            </button>
            <button
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 p-1.5 rounded-lg cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[10px]">
          <span className="px-2 py-0.5 rounded border bg-sky-950/70 text-sky-300 border-sky-800/70">Scheduled</span>
          <span className="px-2 py-0.5 rounded border bg-amber-950/70 text-amber-300 border-amber-800/70">Continuing</span>
          <span className="px-2 py-0.5 rounded border bg-orange-950/70 text-orange-300 border-orange-800/70">Postponed / Next Dt</span>
          <span className="px-2 py-0.5 rounded border bg-emerald-950/70 text-emerald-300 border-emerald-800/70">Complete &amp; Closed</span>
        </div>

        {/* Day Headers */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-1">{d}</div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="min-h-[86px] bg-slate-900/20 rounded-lg border border-slate-800/30" />;
            }

            const dayEvents = eventsByDate[cell.dateStr] || [];
            const isToday = cell.dateStr === todayStr;
            const isSelected = cell.dateStr === selectedDay;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDay(cell.dateStr)}
                className={`min-h-[86px] p-1.5 rounded-lg border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-slate-800/80 border-vedicana-gold ring-1 ring-vedicana-gold/40'
                    : isToday
                    ? 'bg-vedicana-green/10 border-vedicana-green/60'
                    : 'bg-slate-900/50 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex justify-between items-center w-full">
                  <span className={`text-[11px] font-bold ${isToday ? 'text-emerald-400' : 'text-slate-300'}`}>
                    {cell.day}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="text-[9px] font-mono bg-slate-800 text-slate-300 px-1.5 rounded-full">
                      {dayEvents.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1 w-full overflow-hidden">
                  {dayEvents.slice(0, 2).map((ev) => (
                    <div
                      key={ev.key}
                      className={`text-[9px] px-1.5 py-0.5 rounded border truncate ${
                        STATUS_COLORS[ev.status] || STATUS_COLORS.scheduled
                      }`}
                      title={`${ev.person}: ${ev.title}`}
                    >
                      {ev.person}: {ev.title}
                    </div>
                  ))}
                  {dayEvents.length > 2 && (
                    <span className="text-[9px] text-slate-400 block px-1">
                      +{dayEvents.length - 2} more
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Day Flow Screen (Discussion & Follow-Up Panel) */}
      <div className="xl:col-span-4 bg-[#1e293b] border border-slate-800 rounded-xl p-5 flex flex-col gap-4 h-fit">
        <div className="border-b border-slate-800 pb-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-vedicana-gold">Day Flow Screen</span>
          <h3 className="text-base font-serif font-bold text-white mt-0.5">
            {new Date(`${selectedDay}T00:00:00`).toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {selectedDayEvents.length} scheduled meeting(s) / task follow-up(s)
          </p>
        </div>

        {selectedDayEvents.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No meetings or task follow-ups scheduled on this date. Select another date on the calendar.
          </div>
        ) : (
          <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
            {selectedDayEvents.map((ev) => (
              <div key={ev.key} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <div className="flex justify-between items-start gap-2">
                  <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${STATUS_COLORS[ev.status] || STATUS_COLORS.scheduled}`}>
                    {ev.kind === 'meeting' ? 'Meeting' : 'Task Follow-Up'} • {STATUS_LABELS[ev.status] || ev.status}
                  </span>
                  <span className="text-[10px] text-vedicana-gold font-mono flex items-center gap-1">
                    <Clock size={10} /> {ev.time}
                  </span>
                </div>

                <div>
                  <p className="text-xs font-bold text-white">{ev.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    <strong className="text-slate-300">Person:</strong> {ev.person} &bull; <strong className="text-slate-300">With:</strong> {ev.meeting.meetingWith}
                  </p>
                  {ev.task?.discussion && (
                    <p className="text-[11px] text-slate-300 bg-slate-950/60 border border-slate-800 rounded p-2 mt-1.5">
                      {ev.task.discussion}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ev.meeting.meetLink && (
                    <a
                      href={ev.meeting.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-vedicana-green hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded flex items-center gap-1"
                    >
                      <Video size={11} /> Join Meet <ExternalLink size={10} />
                    </a>
                  )}
                  {ev.kind === 'task' ? (
                    <button
                      onClick={() => onOpenTaskUpdate(ev.meeting, ev.task)}
                      className="bg-vedicana-gold hover:bg-amber-400 text-slate-950 text-[10px] font-bold px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquarePlus size={11} /> Post Update / Next Dt
                    </button>
                  ) : (
                    <button
                      onClick={() => onOpenUpdate(ev.meeting)}
                      className="bg-vedicana-gold hover:bg-amber-400 text-slate-950 text-[10px] font-bold px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquarePlus size={11} /> Update Discussion
                    </button>
                  )}
                  <button
                    onClick={() => onOpenReschedule(ev.meeting)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold px-2.5 py-1 rounded cursor-pointer"
                  >
                    Reschedule
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
