'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Video, Calendar, Clock, Users, User, Plus, ExternalLink, Copy, Check,
  Send, MessageSquarePlus, CheckCircle2, ArrowRightCircle, Trash2, Edit3,
  RefreshCw, Search, RotateCcw, Share2, X
} from 'lucide-react';

const MARK_TO_OPTIONS = ['Manager', 'Colleagues', 'Admin', 'Founder / Director', 'Sales Team', 'Operations'];

export default function AdminMeetingsPage() {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'scheduled' | 'follow_up' | 'closed'
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Create Meeting / Task Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [newForm, setNewForm] = useState({
    title: '',
    meetingType: 'individual',
    assignedTo: '',
    assignedToEmail: '',
    meetingWith: '',
    meetingWithEmail: '',
    meetingDate: new Date().toISOString().split('T')[0],
    meetingTime: '11:00',
    meetLink: '',
    agenda: '',
    markedTo: ['Admin'],
    sendInvite: false,
  });

  // Reschedule / Forward Modal
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    meetingDate: '',
    meetingTime: '',
    meetLink: '',
    assignedToEmail: '',
    meetingWithEmail: '',
    extraEmails: '',
    sendInvite: true,
  });
  const [savingReschedule, setSavingReschedule] = useState(false);

  // Discussion Update & Task Progression Modal
  const [updateTarget, setUpdateTarget] = useState(null);
  const [updateForm, setUpdateForm] = useState({
    author: '',
    discussion: '',
    markedTo: ['Manager', 'Admin'],
    outcome: 'continue', // 'continue' | 'close'
    nextTask: '',
    nextAssignee: '',
    nextDate: new Date().toISOString().split('T')[0],
    nextTime: '11:00',
    notifyEmails: '',
    sendEmail: false,
  });
  const [savingUpdate, setSavingUpdate] = useState(false);

  const loadMeetings = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/meetings');
      if (res.ok) {
        const data = await res.json();
        setMeetings(data.meetings || []);
      }
    } catch (err) {
      console.error('Failed to fetch meetings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeetings();
  }, []);

  const stats = useMemo(() => ({
    total: meetings.length,
    scheduled: meetings.filter((m) => m.status === 'scheduled').length,
    followUp: meetings.filter((m) => m.status === 'follow_up').length,
    closed: meetings.filter((m) => m.status === 'closed').length,
  }), [meetings]);

  const filteredMeetings = useMemo(() => {
    return meetings.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.assignedTo.toLowerCase().includes(q) ||
        m.meetingWith.toLowerCase().includes(q) ||
        (m.agenda && m.agenda.toLowerCase().includes(q))
      );
    });
  }, [meetings, statusFilter, searchQuery]);

  const buildGoogleCalendarUrl = ({ title, meetingDate, meetingTime, agenda, emails }) => {
    if (!meetingDate || !meetingTime) return 'https://calendar.google.com/calendar/render?action=TEMPLATE';
    const cleanDate = meetingDate.replace(/-/g, '');
    const [hh, mm] = meetingTime.split(':').map((n) => parseInt(n, 10) || 0);
    const startStr = `${cleanDate}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const endHour = (hh + 1) % 24;
    const endStr = `${cleanDate}T${String(endHour).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `Emyris Everyday: ${title || 'Business Meeting'}`,
      dates: `${startStr}/${endStr}`,
      details: agenda || 'Scheduled via VediCana / Emyris Everyday Admin Panel',
    });
    if (emails) params.set('add', emails);
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  const handleCopyInvite = (meeting) => {
    const text = [
      `Emyris Everyday — ${meeting.meetingType === 'team' ? 'Team Meeting' : '1-on-1 Meeting'}`,
      `Topic: ${meeting.title}`,
      `Host / Assigned To: ${meeting.assignedTo}`,
      `Meeting With: ${meeting.meetingWith}`,
      `Date & Time: ${meeting.meetingDate} at ${meeting.meetingTime}`,
      meeting.meetLink ? `Google Meet Link: ${meeting.meetLink}` : '',
      meeting.agenda ? `Agenda: ${meeting.agenda}` : '',
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(text);
    setCopiedId(meeting.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleWhatsAppShare = (meeting) => {
    const text = [
      `*Emyris Everyday Meeting Invite*`,
      `*Topic:* ${meeting.title}`,
      `*Assigned To:* ${meeting.assignedTo}`,
      `*Meeting With:* ${meeting.meetingWith}`,
      `*Date & Time:* ${meeting.meetingDate} at ${meeting.meetingTime}`,
      meeting.meetLink ? `*Google Meet:* ${meeting.meetLink}` : '',
      meeting.agenda ? `*Agenda:* ${meeting.agenda}` : '',
    ].filter(Boolean).join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    try {
      setSavingNew(true);
      const res = await fetch('/api/admin/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to schedule meeting');
      setMeetings((prev) => [data.meeting, ...prev]);
      setShowCreateModal(false);
      setNewForm({
        title: '',
        meetingType: 'individual',
        assignedTo: '',
        assignedToEmail: '',
        meetingWith: '',
        meetingWithEmail: '',
        meetingDate: new Date().toISOString().split('T')[0],
        meetingTime: '11:00',
        meetLink: '',
        agenda: '',
        markedTo: ['Admin'],
        sendInvite: false,
      });
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingNew(false);
    }
  };

  const openReschedule = (meeting) => {
    setRescheduleTarget(meeting);
    setRescheduleForm({
      meetingDate: meeting.meetingDate,
      meetingTime: meeting.meetingTime,
      meetLink: meeting.meetLink || '',
      assignedToEmail: meeting.assignedToEmail || '',
      meetingWithEmail: meeting.meetingWithEmail || '',
      extraEmails: '',
      sendInvite: true,
    });
  };

  const handleRescheduleSubmit = async (e, actionType = 'reschedule') => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      setSavingReschedule(true);
      const res = await fetch(`/api/admin/meetings/${rescheduleTarget.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionType,
          ...rescheduleForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update schedule');
      setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
      setRescheduleTarget(null);
      if (data.emailResult?.sent) {
        alert(`Updated and forwarded invite to: ${data.emailResult.recipients.join(', ')}`);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingReschedule(false);
    }
  };

  const openUpdateModal = (meeting) => {
    setUpdateTarget(meeting);
    setUpdateForm({
      author: meeting.assignedTo,
      discussion: '',
      markedTo: meeting.markedTo?.length ? meeting.markedTo : ['Manager', 'Admin'],
      outcome: 'continue',
      nextTask: '',
      nextAssignee: meeting.assignedTo,
      nextDate: meeting.meetingDate,
      nextTime: meeting.meetingTime,
      notifyEmails: meeting.assignedToEmail || '',
      sendEmail: false,
    });
  };

  const handleDiscussionSubmit = async (e) => {
    e.preventDefault();
    if (!updateTarget) return;
    try {
      setSavingUpdate(true);
      const res = await fetch(`/api/admin/meetings/${updateTarget.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_update',
          ...updateForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save discussion update');
      setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
      setUpdateTarget(null);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleReopen = async (meeting) => {
    try {
      const res = await fetch(`/api/admin/meetings/${meeting.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reopen' }),
      });
      const data = await res.json();
      if (res.ok) {
        setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this meeting & task record permanently?')) return;
    try {
      const res = await fetch(`/api/admin/meetings/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setMeetings((prev) => prev.filter((m) => m.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleMarkTo = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-[#1e293b] p-6 rounded-xl border border-slate-800 shadow-sm">
        <div>
          <h1 className="text-2xl font-serif text-white font-bold mb-1 flex items-center gap-2.5">
            <Video className="text-vedicana-gold" size={24} />
            Emyris Everyday — Meeting Updates &amp; Task Assignment
          </h1>
          <p className="text-slate-400 text-sm">
            Create &amp; forward one-time Google Meet links, reschedule calendar slots, log meeting discussions, escalate to Manager/Colleagues/Admin, and track task closure.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadMeetings}
            className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-vedicana-green hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Plus size={16} /> Schedule Meeting / Assign Task
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Meetings</span>
          <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
        </div>
        <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">Scheduled</span>
          <p className="text-2xl font-bold text-white mt-1">{stats.scheduled}</p>
        </div>
        <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Follow-Up / Active</span>
          <p className="text-2xl font-bold text-white mt-1">{stats.followUp}</p>
        </div>
        <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Goal Achieved (Closed)</span>
          <p className="text-2xl font-bold text-white mt-1">{stats.closed}</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: 'All' },
            { key: 'scheduled', label: 'Scheduled' },
            { key: 'follow_up', label: 'Follow-Up Tasks' },
            { key: 'closed', label: 'Goal Achieved (Closed)' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                statusFilter === tab.key
                  ? 'bg-vedicana-green text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search topic, Mr. X, Mr. Y..."
            className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-xs text-white focus:outline-none focus:border-vedicana-green"
          />
        </div>
      </div>

      {/* Meetings & Task Cards */}
      {loading ? (
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-12 text-center text-slate-400 text-sm">
          Loading meetings and task tracker...
        </div>
      ) : filteredMeetings.length === 0 ? (
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-14 text-center space-y-3">
          <Video size={36} className="mx-auto text-slate-600" />
          <h3 className="text-base font-serif text-white">No Meetings or Tasks Yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click &ldquo;Schedule Meeting / Assign Task&rdquo; to create a Google Meet link, assign a meeting between team members or clients, and track discussion outcomes.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMeetings.map((m) => {
            const isClosed = m.status === 'closed';
            const statusBadge =
              m.status === 'closed'
                ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/60'
                : m.status === 'follow_up'
                ? 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                : 'bg-sky-950/60 text-sky-300 border-sky-800/60';
            const statusLabel =
              m.status === 'closed'
                ? 'Goal Achieved (Closed)'
                : m.status === 'follow_up'
                ? 'Follow-Up Active'
                : 'Scheduled';

            return (
              <div key={m.id} className="bg-[#1e293b] border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
                {/* Card Top Row */}
                <div className="flex flex-col lg:flex-row justify-between items-start gap-4 border-b border-slate-800 pb-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusBadge}`}>
                        {statusLabel}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700 inline-flex items-center gap-1">
                        {m.meetingType === 'team' ? <Users size={11} className="text-vedicana-gold" /> : <User size={11} className="text-vedicana-green" />}
                        {m.meetingType === 'team' ? 'Team Meeting' : 'Individual (1-on-1)'}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">#{m.id}</span>
                    </div>

                    <h3 className="text-lg font-bold text-white">{m.title}</h3>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-300">
                      <span>
                        <strong className="text-slate-400">Assigned To:</strong> {m.assignedTo}
                      </span>
                      <span>
                        <strong className="text-slate-400">Meeting With:</strong> {m.meetingWith}
                      </span>
                      <span className="inline-flex items-center gap-1 text-vedicana-gold font-semibold">
                        <Calendar size={13} /> {m.meetingDate}
                      </span>
                      <span className="inline-flex items-center gap-1 text-vedicana-gold font-semibold">
                        <Clock size={13} /> {m.meetingTime}
                      </span>
                    </div>

                    {m.agenda && (
                      <p className="text-xs text-slate-400 bg-slate-900/50 border border-slate-800 rounded-lg px-3 py-2 max-w-3xl">
                        <strong className="text-slate-300">Current Task / Agenda:</strong> {m.agenda}
                      </p>
                    )}

                    {m.markedTo?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Marked To:</span>
                        {m.markedTo.map((tag) => (
                          <span key={tag} className="text-[10px] bg-vedicana-green/15 text-emerald-300 border border-vedicana-green/30 px-2 py-0.5 rounded">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    {!isClosed ? (
                      <button
                        onClick={() => openUpdateModal(m)}
                        className="bg-vedicana-gold hover:bg-amber-400 text-slate-950 font-bold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquarePlus size={14} /> Update Discussion / Close
                      </button>
                    ) : (
                      <button
                        onClick={() => handleReopen(m)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={13} /> Reopen Task
                      </button>
                    )}

                    <button
                      onClick={() => openReschedule(m)}
                      className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 size={13} /> Reschedule / Forward
                    </button>

                    <button
                      onClick={() => handleDelete(m.id)}
                      className="bg-red-950/40 hover:bg-red-600 text-red-400 hover:text-white border border-red-900/40 p-2 rounded-lg cursor-pointer transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Google Meet Bar */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-center gap-2.5 text-xs min-w-0">
                    <Video size={16} className="text-vedicana-green flex-shrink-0" />
                    {m.meetLink ? (
                      <a
                        href={m.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-400 hover:underline font-mono truncate"
                      >
                        {m.meetLink}
                      </a>
                    ) : (
                      <span className="text-slate-500 italic">No Google Meet link saved yet — click Reschedule / Forward to add one.</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    {m.meetLink && (
                      <a
                        href={m.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-vedicana-green hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded flex items-center gap-1"
                      >
                        <ExternalLink size={12} /> Join Meet
                      </a>
                    )}
                    <button
                      onClick={() => handleCopyInvite(m)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === m.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      {copiedId === m.id ? 'Copied!' : 'Copy Invite'}
                    </button>
                    <button
                      onClick={() => handleWhatsAppShare(m)}
                      className="bg-emerald-950/60 hover:bg-emerald-800 text-emerald-300 border border-emerald-800/50 text-[11px] font-semibold px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 size={12} /> WhatsApp
                    </button>
                    <a
                      href={buildGoogleCalendarUrl({
                        title: m.title,
                        meetingDate: m.meetingDate,
                        meetingTime: m.meetingTime,
                        agenda: `${m.agenda || ''}${m.meetLink ? `\nGoogle Meet: ${m.meetLink}` : ''}`,
                        emails: [m.assignedToEmail, m.meetingWithEmail].filter(Boolean).join(','),
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold px-3 py-1.5 rounded flex items-center gap-1"
                    >
                      <Calendar size={12} /> Google Calendar
                    </a>
                  </div>
                </div>

                {/* Discussion & Task Progression Log */}
                {m.updatesLog?.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Discussion &amp; Task Progression Log ({m.updatesLog.length})
                    </h4>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {m.updatesLog.map((log) => (
                        <div key={log.id} className="bg-slate-900/40 border border-slate-800/80 rounded-lg p-3 text-xs space-y-1">
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <span className="font-bold text-white flex items-center gap-1.5">
                              {log.actionType === 'closed' ? (
                                <CheckCircle2 size={13} className="text-emerald-400" />
                              ) : (
                                <ArrowRightCircle size={13} className="text-vedicana-gold" />
                              )}
                              {log.author}
                              <span className="text-[10px] font-normal uppercase tracking-wider text-slate-400">
                                ({log.actionType})
                              </span>
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {new Date(log.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-slate-300 leading-relaxed whitespace-pre-line">{log.discussion}</p>
                          {log.nextTask && (
                            <p className="text-[11px] text-amber-300">
                              <strong>Next Task:</strong> {log.nextTask} ({log.nextAssignee} — {log.nextDate} {log.nextTime})
                            </p>
                          )}
                          {log.markedTo?.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              <span className="text-[10px] text-slate-500">Marked to:</span>
                              {log.markedTo.map((tag) => (
                                <span key={tag} className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE MEETING MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-2xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-serif font-bold text-white flex items-center gap-2">
                <Video size={18} className="text-vedicana-gold" /> Schedule Meeting &amp; Assign Task
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting / Task Title *</label>
                  <input
                    required
                    value={newForm.title}
                    onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                    placeholder="e.g. Business Partnership Discussion — Emyris Everyday"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setNewForm({ ...newForm, meetingType: 'individual' })}
                      className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                        newForm.meetingType === 'individual'
                          ? 'bg-vedicana-green/20 border-vedicana-green text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      <User size={14} /> Individual (1-on-1)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewForm({ ...newForm, meetingType: 'team' })}
                      className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                        newForm.meetingType === 'team'
                          ? 'bg-vedicana-green/20 border-vedicana-green text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      <Users size={14} /> Team Meeting
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Assigned To (Mr. X) *</label>
                  <input
                    required
                    value={newForm.assignedTo}
                    onChange={(e) => setNewForm({ ...newForm, assignedTo: e.target.value })}
                    placeholder="e.g. Mr. Rajesh"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Assignee Email (Optional)</label>
                  <input
                    type="email"
                    value={newForm.assignedToEmail}
                    onChange={(e) => setNewForm({ ...newForm, assignedToEmail: e.target.value })}
                    placeholder="rajesh@emyris.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting With (Mr. Y / Team) *</label>
                  <input
                    required
                    value={newForm.meetingWith}
                    onChange={(e) => setNewForm({ ...newForm, meetingWith: e.target.value })}
                    placeholder="e.g. Mr. Sharma / Sales Team"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Participant Email(s) (Comma-separated)</label>
                  <input
                    value={newForm.meetingWithEmail}
                    onChange={(e) => setNewForm({ ...newForm, meetingWithEmail: e.target.value })}
                    placeholder="client@example.com, team@emyris.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Calendar Date *</label>
                  <input
                    required
                    type="date"
                    value={newForm.meetingDate}
                    onChange={(e) => setNewForm({ ...newForm, meetingDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting Time *</label>
                  <input
                    required
                    type="time"
                    value={newForm.meetingTime}
                    onChange={(e) => setNewForm({ ...newForm, meetingTime: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                <div className="md:col-span-2 space-y-2 bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <label className="text-xs font-bold text-slate-300 uppercase">One-Time Google Meet Link (Emyris Everyday)</label>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href="https://meet.google.com/new"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-vedicana-green hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1"
                      >
                        <Video size={12} /> Create Instant Google Meet
                      </a>
                      <a
                        href={buildGoogleCalendarUrl({
                          title: newForm.title,
                          meetingDate: newForm.meetingDate,
                          meetingTime: newForm.meetingTime,
                          agenda: newForm.agenda,
                          emails: [newForm.assignedToEmail, newForm.meetingWithEmail].filter(Boolean).join(','),
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold px-2.5 py-1 rounded flex items-center gap-1"
                      >
                        <Calendar size={12} /> Open in Google Calendar
                      </a>
                    </div>
                  </div>
                  <input
                    value={newForm.meetLink}
                    onChange={(e) => setNewForm({ ...newForm, meetLink: e.target.value })}
                    placeholder="Paste generated link here, e.g. https://meet.google.com/abc-defg-hij"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Agenda / Task Objective</label>
                  <textarea
                    rows={3}
                    value={newForm.agenda}
                    onChange={(e) => setNewForm({ ...newForm, agenda: e.target.value })}
                    placeholder="What needs to be discussed and achieved in this meeting..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-xs font-bold text-slate-400 uppercase">Mark To (Visibility / Escalation)</label>
                  <div className="flex flex-wrap gap-2">
                    {MARK_TO_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleMarkTo(newForm.markedTo, (val) => setNewForm({ ...newForm, markedTo: val }), opt)}
                        className={`text-xs px-3 py-1 rounded-full border cursor-pointer ${
                          newForm.markedTo.includes(opt)
                            ? 'bg-vedicana-green/20 border-vedicana-green text-emerald-300 font-semibold'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2 flex items-center gap-2 pt-1">
                  <input
                    id="send-invite-new"
                    type="checkbox"
                    checked={newForm.sendInvite}
                    onChange={(e) => setNewForm({ ...newForm, sendInvite: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-900 text-vedicana-green"
                  />
                  <label htmlFor="send-invite-new" className="text-xs text-slate-300 cursor-pointer">
                    Forward Google Meet link &amp; schedule via Email to participant(s) immediately
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNew}
                  className="bg-vedicana-green hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {savingNew ? 'Saving...' : 'Save Meeting & Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE / FORWARD MODAL */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-serif font-bold text-white">Reschedule &amp; Forward Meet Link</h3>
              <button onClick={() => setRescheduleTarget(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(e) => handleRescheduleSubmit(e, 'reschedule')} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">New Date</label>
                  <input
                    type="date"
                    required
                    value={rescheduleForm.meetingDate}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">New Time</label>
                  <input
                    type="time"
                    required
                    value={rescheduleForm.meetingTime}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingTime: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Google Meet Link</label>
                  <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="text-[11px] text-emerald-400 hover:underline">
                    + Generate New Meet Link
                  </a>
                </div>
                <input
                  value={rescheduleForm.meetLink}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetLink: e.target.value })}
                  placeholder="https://meet.google.com/..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono mt-1"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Participant Email(s)</label>
                <input
                  value={rescheduleForm.meetingWithEmail}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingWithEmail: e.target.value })}
                  placeholder="client@example.com, colleague@emyris.com"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Forward To Extra Emails (Optional)</label>
                <input
                  value={rescheduleForm.extraEmails}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, extraEmails: e.target.value })}
                  placeholder="manager@emyris.com"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="px-3.5 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReschedule}
                  className="bg-vedicana-green hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={13} /> {savingReschedule ? 'Saving...' : 'Save & Forward Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DISCUSSION UPDATE & TASK PROGRESSION MODAL */}
      {updateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-xl p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-serif font-bold text-white">
                Update Discussion &amp; Task Outcome — {updateTarget.title}
              </h3>
              <button onClick={() => setUpdateTarget(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleDiscussionSubmit} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Updated By (e.g. Mr. X)</label>
                <input
                  required
                  value={updateForm.author}
                  onChange={(e) => setUpdateForm({ ...updateForm, author: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Discussion Summary *</label>
                <textarea
                  required
                  rows={3}
                  value={updateForm.discussion}
                  onChange={(e) => setUpdateForm({ ...updateForm, discussion: e.target.value })}
                  placeholder="Enter what was discussed with Mr. Y, key decisions, and outcome..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase block mb-1.5">Mark Update To</label>
                <div className="flex flex-wrap gap-2">
                  {MARK_TO_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleMarkTo(updateForm.markedTo, (val) => setUpdateForm({ ...updateForm, markedTo: val }), opt)}
                      className={`text-xs px-3 py-1 rounded-full border cursor-pointer ${
                        updateForm.markedTo.includes(opt)
                          ? 'bg-vedicana-green/20 border-vedicana-green text-emerald-300 font-semibold'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase block">Task Decision</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setUpdateForm({ ...updateForm, outcome: 'continue' })}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      updateForm.outcome === 'continue'
                        ? 'bg-amber-950/50 border-amber-500 text-amber-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    <ArrowRightCircle size={14} /> Assign Follow-Up Task
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpdateForm({ ...updateForm, outcome: 'close' })}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      updateForm.outcome === 'close'
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    <CheckCircle2 size={14} /> Goal Achieved — Close
                  </button>
                </div>
              </div>

              {updateForm.outcome === 'continue' && (
                <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3.5 space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Next Follow-Up Task *</label>
                    <input
                      required
                      value={updateForm.nextTask}
                      onChange={(e) => setUpdateForm({ ...updateForm, nextTask: e.target.value })}
                      placeholder="e.g. Send revised quotation and schedule demo"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Assign To</label>
                      <input
                        value={updateForm.nextAssignee}
                        onChange={(e) => setUpdateForm({ ...updateForm, nextAssignee: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Next Date</label>
                      <input
                        type="date"
                        value={updateForm.nextDate}
                        onChange={(e) => setUpdateForm({ ...updateForm, nextDate: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Next Time</label>
                      <input
                        type="time"
                        value={updateForm.nextTime}
                        onChange={(e) => setUpdateForm({ ...updateForm, nextTime: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2 border-t border-slate-800 pt-3">
                <div className="flex items-center gap-2">
                  <input
                    id="send-update-email"
                    type="checkbox"
                    checked={updateForm.sendEmail}
                    onChange={(e) => setUpdateForm({ ...updateForm, sendEmail: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-900 text-vedicana-green"
                  />
                  <label htmlFor="send-update-email" className="text-xs text-slate-300 cursor-pointer">
                    Email this discussion update to Manager / Colleagues / Admin
                  </label>
                </div>
                {updateForm.sendEmail && (
                  <input
                    value={updateForm.notifyEmails}
                    onChange={(e) => setUpdateForm({ ...updateForm, notifyEmails: e.target.value })}
                    placeholder="manager@emyris.com, admin@vedicana.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUpdateTarget(null)}
                  className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUpdate}
                  className={`px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider text-white cursor-pointer disabled:opacity-50 ${
                    updateForm.outcome === 'close' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-vedicana-green hover:bg-emerald-700'
                  }`}
                >
                  {savingUpdate
                    ? 'Saving...'
                    : updateForm.outcome === 'close'
                    ? 'Goal Achieved & Close'
                    : 'Save Update & Assign Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
