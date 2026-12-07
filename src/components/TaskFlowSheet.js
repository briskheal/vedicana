'use client';

import React, { useState } from 'react';
import { Plus, Download, Edit3, Trash2, CheckCircle2, ArrowRightCircle, PauseCircle, Calendar } from 'lucide-react';

const TASK_STATUS_STYLE = {
  scheduled: 'bg-sky-950/60 text-sky-300 border-sky-800/60',
  continuing: 'bg-amber-950/60 text-amber-300 border-amber-800/60',
  postponed: 'bg-orange-950/60 text-orange-300 border-orange-800/60',
  closed: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60',
};

const TASK_STATUS_LABEL = {
  scheduled: 'Scheduled',
  continuing: 'Continuing',
  postponed: 'Postponed',
  closed: 'Met & Task Complete and Closed',
};

export default function TaskFlowSheet({
  meetings = [],
  onOpenTaskUpdate,
  onAddTaskItem,
  onDeleteTaskItem,
}) {
  const [addingForId, setAddingForId] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskFollowUp, setNewTaskFollowUp] = useState('');
  const [newTaskFreq, setNewTaskFreq] = useState('');

  const handleQuickAdd = async (e, meeting) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await onAddTaskItem(meeting.id, {
      title: newTaskTitle,
      followUpDate: newTaskFollowUp || meeting.meetingDate,
      frequency: newTaskFreq,
    });
    setAddingForId(null);
    setNewTaskTitle('');
    setNewTaskFollowUp('');
    setNewTaskFreq('');
  };

  const handleExportCsv = () => {
    const rows = [
      ['Name of Person', 'Date', 'Meeting / With', 'Task #', 'Task Assigned', 'Follow Up Dt', 'Assigned Task Accomplishment Process', 'Next Dt', 'Discussion Note'],
    ];

    meetings.forEach((m) => {
      (m.taskItems || []).forEach((t, idx) => {
        rows.push([
          m.assignedTo,
          m.meetingDate,
          `${m.title} (${m.meetingWith})`,
          String(idx + 1),
          t.title,
          t.frequency || t.followUpDate || '',
          TASK_STATUS_LABEL[t.status] || t.status,
          t.nextDate || '',
          (t.discussion || '').replace(/\n/g, ' '),
        ]);
      });
    });

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emyris-task-flow-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-serif font-bold text-white">Task Assignment &amp; Accomplishment Flow Sheet</h2>
          <p className="text-xs text-slate-400">
            Structured sheet view per person with numbered tasks, follow-up dates, accomplishment status, and Next Date tracking.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="bg-slate-900 hover:bg-slate-800 text-emerald-400 border border-slate-700 px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Download size={14} /> Export CSV / Excel
        </button>
      </div>

      {meetings.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500">
          No task assignments yet. Click &ldquo;Schedule Meeting / Assign Task&rdquo; to create one.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-slate-300 uppercase text-[10px] tracking-wider border-b border-slate-700">
                <th className="py-2.5 px-3">Name of Person</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Task Assigned</th>
                <th className="py-2.5 px-3">Follow Up Dt</th>
                <th className="py-2.5 px-3">Assigned Task Accomplishment Process</th>
                <th className="py-2.5 px-3">Next Dt</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {meetings.map((m) => {
                const tasks = m.taskItems || [];
                return (
                  <React.Fragment key={m.id}>
                    {tasks.map((t, idx) => (
                      <tr key={t.id} className="hover:bg-slate-900/40 transition-colors align-top">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {idx === 0 ? (
                            <div>
                              <span className="font-bold text-white block">{m.assignedTo}</span>
                              <span className="text-[10px] text-slate-400">w/ {m.meetingWith}</span>
                            </div>
                          ) : (
                            <span className="text-slate-600 text-[10px]">↳</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-300 font-mono">
                          {idx === 0 ? m.meetingDate : ''}
                        </td>

                        <td className="py-2.5 px-3 min-w-[220px]">
                          <span className="font-semibold text-white">
                            {idx + 1}. {t.title}
                          </span>
                          {t.discussion && (
                            <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{t.discussion}</p>
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap text-vedicana-gold font-mono">
                          {t.frequency ? (
                            <span className="bg-slate-900 border border-slate-700 px-2 py-0.5 rounded text-[10px] uppercase">
                              {t.frequency}
                            </span>
                          ) : (
                            t.followUpDate || m.meetingDate
                          )}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${TASK_STATUS_STYLE[t.status] || TASK_STATUS_STYLE.scheduled}`}>
                            {t.status === 'closed' && <CheckCircle2 size={11} />}
                            {t.status === 'continuing' && <ArrowRightCircle size={11} />}
                            {t.status === 'postponed' && <PauseCircle size={11} />}
                            {TASK_STATUS_LABEL[t.status] || t.status}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-amber-300">
                          {t.nextDate || '—'}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap text-right space-x-1.5">
                          <button
                            onClick={() => onOpenTaskUpdate(m, t)}
                            className="bg-vedicana-gold hover:bg-amber-400 text-slate-950 font-bold text-[10px] px-2.5 py-1 rounded cursor-pointer inline-flex items-center gap-1"
                          >
                            <Edit3 size={11} /> Update
                          </button>
                          {tasks.length > 1 && (
                            <button
                              onClick={() => onDeleteTaskItem(m.id, t.id)}
                              className="text-red-400 hover:text-white hover:bg-red-600 p-1 rounded cursor-pointer inline-flex items-center"
                              title="Delete task row"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}

                    {/* Inline "+ Add Task" row for this person */}
                    <tr className="bg-slate-900/20">
                      <td colSpan={7} className="px-3 py-1.5">
                        {addingForId === m.id ? (
                          <form onSubmit={(e) => handleQuickAdd(e, m)} className="flex flex-wrap items-center gap-2">
                            <input
                              required
                              value={newTaskTitle}
                              onChange={(e) => setNewTaskTitle(e.target.value)}
                              placeholder="New task (e.g. 4. Distributor App)"
                              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-xs text-white flex-1 min-w-[200px]"
                            />
                            <input
                              type="date"
                              style={{ colorScheme: 'dark' }}
                              value={newTaskFollowUp}
                              onChange={(e) => setNewTaskFollowUp(e.target.value)}
                              className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            />
                            <input
                              value={newTaskFreq}
                              onChange={(e) => setNewTaskFreq(e.target.value)}
                              placeholder="or Frequency (e.g. Weekly)"
                              className="bg-slate-950 border border-slate-700 rounded px-2.5 py-1 text-xs text-white w-44"
                            />
                            <button type="submit" className="bg-vedicana-green text-white text-[11px] font-bold px-3 py-1 rounded cursor-pointer">
                              Save Task
                            </button>
                            <button type="button" onClick={() => setAddingForId(null)} className="text-slate-400 text-[11px] px-2 cursor-pointer">
                              Cancel
                            </button>
                          </form>
                        ) : (
                          <button
                            onClick={() => setAddingForId(m.id)}
                            className="text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Plus size={12} /> Add Task Row for {m.assignedTo}
                          </button>
                        )}
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
