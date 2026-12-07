'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Video, Calendar, Clock, Users, User, Plus, ExternalLink, Copy, Check,
  Send, MessageSquarePlus, CheckCircle2, ArrowRightCircle, Trash2, Edit3,
  RefreshCw, Search, RotateCcw, Share2, X, UserPlus, Table2, LayoutList
} from 'lucide-react';
import TeamMemberMultiSelect from '../../../components/TeamMemberMultiSelect.js';
import MeetingsFlowCalendar from '../../../components/MeetingsFlowCalendar.js';
import TaskFlowSheet from '../../../components/TaskFlowSheet.js';

const MARK_TO_OPTIONS = ['Manager', 'Colleagues', 'Admin', 'Founder / Director', 'Sales Team', 'Operations'];
const TEAM_CATEGORIES = ['Manager', 'Colleagues', 'Admin', 'Founder / Director', 'Sales Team', 'Operations'];

export default function AdminMeetingsPage() {
  const [activeView, setActiveView] = useState('calendar'); // 'calendar' | 'sheet' | 'meetings' | 'team'
  const [meetings, setMeetings] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Team Member Form
  const [savingMember, setSavingMember] = useState(false);
  const [memberCategoryFilter, setMemberCategoryFilter] = useState('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberForm, setMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    designation: '',
    location: '',
    category: 'Colleagues',
  });

  // Create Meeting / Multi-Task Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const todayStr = new Date().toISOString().split('T')[0];
  const [newForm, setNewForm] = useState({
    title: '',
    meetingType: 'individual',
    assignedTo: '',
    assignedToEmail: '',
    meetingWith: '',
    meetingWithEmail: '',
    meetingDate: todayStr,
    meetingTime: '11:00',
    meetLink: '',
    agenda: '',
    markedTo: ['Admin'],
    sendInvite: false,
    taskItems: [{ title: '', followUpDate: todayStr, frequency: '' }],
  });

  // Reschedule / Forward Modal
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleTeamIds, setRescheduleTeamIds] = useState([]);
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

  // Meeting-level Discussion Update Modal
  const [updateTarget, setUpdateTarget] = useState(null);
  const [updateNotifyIds, setUpdateNotifyIds] = useState([]);
  const [updateForm, setUpdateForm] = useState({
    author: '',
    discussion: '',
    markedTo: ['Manager', 'Admin'],
    outcome: 'continue',
    nextTask: '',
    nextAssignee: '',
    nextDate: todayStr,
    nextTime: '11:00',
    notifyEmails: '',
    sendEmail: false,
  });
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Individual Task Item Update Modal (from Calendar Flow or Excel Sheet)
  const [taskUpdateTarget, setTaskUpdateTarget] = useState(null); // { meeting, task }
  const [taskUpdateNotifyIds, setTaskUpdateNotifyIds] = useState([]);
  const [taskUpdateForm, setTaskUpdateForm] = useState({
    status: 'continuing',
    followUpDate: '',
    frequency: '',
    nextDate: '',
    discussion: '',
    markedTo: ['Manager', 'Admin'],
    author: '',
    sendEmail: false,
    notifyEmails: '',
  });
  const [savingTaskUpdate, setSavingTaskUpdate] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [mRes, tRes] = await Promise.all([
        fetch('/api/admin/meetings'),
        fetch('/api/admin/team-members'),
      ]);
      if (mRes.ok) {
        const mData = await mRes.json();
        setMeetings(mData.meetings || []);
      }
      if (tRes.ok) {
        const tData = await tRes.json();
        setTeamMembers(tData.members || []);
      }
    } catch (err) {
      console.error('Failed to fetch meetings/team:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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
        (m.agenda && m.agenda.toLowerCase().includes(q)) ||
        (m.taskItems || []).some((t) => t.title.toLowerCase().includes(q))
      );
    });
  }, [meetings, statusFilter, searchQuery]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return teamMembers.filter((m) => {
      if (memberCategoryFilter !== 'all' && m.category !== memberCategoryFilter) return false;
      if (!q) return true;
      return (
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q)) ||
        (m.designation && m.designation.toLowerCase().includes(q)) ||
        (m.location && m.location.toLowerCase().includes(q)) ||
        (m.phone && m.phone.toLowerCase().includes(q))
      );
    });
  }, [teamMembers, memberCategoryFilter, memberSearch]);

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

  const handleAddMember = async (e) => {
    e.preventDefault();
    try {
      setSavingMember(true);
      const res = await fetch('/api/admin/team-members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(memberForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add team member');
      setTeamMembers((prev) => [...prev, data.member]);
      setMemberForm({ name: '', email: '', phone: '', designation: '', location: '', category: 'Colleagues' });
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingMember(false);
    }
  };

  const handleDeleteMember = async (id) => {
    if (!confirm('Remove this team member from the directory?')) return;
    try {
      const res = await fetch(`/api/admin/team-members/${id}`, { method: 'DELETE' });
      if (res.ok) setTeamMembers((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleTeamSelectCreate = (ids, selectedList) => {
    setSelectedTeamIds(ids);
    setNewForm((prev) => ({
      ...prev,
      meetingWith: selectedList.map((m) => m.name).join(', '),
      meetingWithEmail: selectedList.map((m) => m.email).join(', '),
    }));
  };

  const handleTeamSelectReschedule = (ids, selectedList) => {
    setRescheduleTeamIds(ids);
    setRescheduleForm((prev) => ({
      ...prev,
      extraEmails: selectedList.map((m) => m.email).join(', '),
    }));
  };

  const handleTeamSelectUpdate = (ids, selectedList) => {
    setUpdateNotifyIds(ids);
    setUpdateForm((prev) => ({
      ...prev,
      notifyEmails: selectedList.map((m) => m.email).join(', '),
    }));
  };

  const handleTeamSelectTaskUpdate = (ids, selectedList) => {
    setTaskUpdateNotifyIds(ids);
    setTaskUpdateForm((prev) => ({
      ...prev,
      notifyEmails: selectedList.map((m) => m.email).join(', '),
    }));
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
      setSelectedTeamIds([]);
      setNewForm({
        title: '',
        meetingType: 'individual',
        assignedTo: '',
        assignedToEmail: '',
        meetingWith: '',
        meetingWithEmail: '',
        meetingDate: todayStr,
        meetingTime: '11:00',
        meetLink: '',
        agenda: '',
        markedTo: ['Admin'],
        sendInvite: false,
        taskItems: [{ title: '', followUpDate: todayStr, frequency: '' }],
      });
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingNew(false);
    }
  };

  const openReschedule = (meeting) => {
    setRescheduleTarget(meeting);
    setRescheduleTeamIds([]);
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
        body: JSON.stringify({ action: actionType, ...rescheduleForm }),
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
    setUpdateNotifyIds([]);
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
        body: JSON.stringify({ action: 'add_update', ...updateForm }),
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

  const openTaskUpdateModal = (meeting, task) => {
    setTaskUpdateTarget({ meeting, task });
    setTaskUpdateNotifyIds([]);
    setTaskUpdateForm({
      status: task.status || 'continuing',
      followUpDate: task.followUpDate || meeting.meetingDate,
      frequency: task.frequency || '',
      nextDate: task.nextDate || '',
      discussion: task.discussion || '',
      markedTo: task.markedTo?.length ? task.markedTo : ['Manager', 'Admin'],
      author: meeting.assignedTo,
      sendEmail: false,
      notifyEmails: meeting.assignedToEmail || '',
    });
  };

  const handleTaskUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!taskUpdateTarget) return;
    try {
      setSavingTaskUpdate(true);
      const res = await fetch(`/api/admin/meetings/${taskUpdateTarget.meeting.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_task_item',
          taskId: taskUpdateTarget.task.id,
          ...taskUpdateForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update task');
      setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
      setTaskUpdateTarget(null);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingTaskUpdate(false);
    }
  };

  const handleAddTaskItem = async (meetingId, payload) => {
    const res = await fetch(`/api/admin/meetings/${meetingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add_task_item', ...payload }),
    });
    const data = await res.json();
    if (res.ok) {
      setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
    }
  };

  const handleDeleteTaskItem = async (meetingId, taskId) => {
    if (!confirm('Remove this task row?')) return;
    const res = await fetch(`/api/admin/meetings/${meetingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_task_item', taskId }),
    });
    const data = await res.json();
    if (res.ok) {
      setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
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
      if (res.ok) setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this meeting & task record permanently?')) return;
    try {
      const res = await fetch(`/api/admin/meetings/${id}`, { method: 'DELETE' });
      if (res.ok) setMeetings((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const toggleMarkTo = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  return (
    <div className="space-y-6 animate-fade-in-up" style={{ colorScheme: 'dark' }}>
      {/* Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-[#1e293b] p-6 rounded-xl border border-slate-800 shadow-sm">
        <div>
          <h1 className="text-2xl font-serif text-white font-bold mb-1 flex items-center gap-2.5">
            <Video className="text-vedicana-gold" size={24} />
            Emyris Everyday — Meeting Updates &amp; Task Flow
          </h1>
          <p className="text-slate-400 text-sm">
            Calendar flow screen, multi-task follow-up sheet, Google Meet scheduling, and team directory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveView('calendar')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer border flex items-center gap-1.5 ${
              activeView === 'calendar'
                ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            <Calendar size={14} /> Calendar Flow
          </button>
          <button
            onClick={() => setActiveView('sheet')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer border flex items-center gap-1.5 ${
              activeView === 'sheet'
                ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            <Table2 size={14} /> Task Flow Sheet
          </button>
          <button
            onClick={() => setActiveView('meetings')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer border flex items-center gap-1.5 ${
              activeView === 'meetings'
                ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            <LayoutList size={14} /> Meeting Cards ({meetings.length})
          </button>
          <button
            onClick={() => setActiveView('team')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer border flex items-center gap-1.5 ${
              activeView === 'team'
                ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            <Users size={14} /> Team Members ({teamMembers.length})
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-vedicana-green hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Plus size={15} /> Schedule / Assign
          </button>
        </div>
      </div>

      {/* TEAM MEMBERS DIRECTORY VIEW (Compact One-Liner Table) */}
      {activeView === 'team' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-[#1e293b] border border-slate-800 rounded-xl p-6 space-y-4 h-fit">
            <h2 className="text-base font-serif font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <UserPlus size={18} className="text-vedicana-gold" /> Add Team Member
            </h2>

            <form onSubmit={handleAddMember} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase">Category *</label>
                <select
                  value={memberForm.category}
                  onChange={(e) => setMemberForm({ ...memberForm, category: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                >
                  {TEAM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase">Full Name *</label>
                <input
                  required
                  value={memberForm.name}
                  onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                  placeholder="e.g. Mr. Rajesh Kumar"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase">Email Address *</label>
                <input
                  required
                  type="email"
                  value={memberForm.email}
                  onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                  placeholder="rajesh@emyris.com"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase">Designation</label>
                <input
                  value={memberForm.designation}
                  onChange={(e) => setMemberForm({ ...memberForm, designation: e.target.value })}
                  placeholder="e.g. Area Sales Manager"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase">Location</label>
                <input
                  value={memberForm.location}
                  onChange={(e) => setMemberForm({ ...memberForm, location: e.target.value })}
                  placeholder="e.g. Secunderabad / Vadodara"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase">Phone (Optional)</label>
                <input
                  value={memberForm.phone}
                  onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>
              <button
                type="submit"
                disabled={savingMember}
                className="w-full bg-vedicana-green hover:bg-emerald-700 text-white font-bold text-xs py-2.5 rounded-lg uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {savingMember ? 'Saving...' : 'Add to Team Directory'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-8 bg-[#1e293b] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-800 pb-3">
              <h2 className="text-base font-serif font-bold text-white">Team Members Directory ({filteredMembers.length})</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search member..."
                    className="bg-slate-900 border border-slate-700 rounded-lg py-1.5 pl-8 pr-3 text-xs text-white focus:outline-none focus:border-vedicana-green w-44"
                  />
                </div>
                <select
                  value={memberCategoryFilter}
                  onChange={(e) => setMemberCategoryFilter(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-vedicana-green"
                >
                  <option value="all">All Categories ({teamMembers.length})</option>
                  {TEAM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-xs">
                No team members found. Use the form on the left to add Managers, Colleagues, Admin, Sales Team, or Operations members.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-900 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="py-2 px-2.5">#</th>
                      <th className="py-2 px-2.5">Name</th>
                      <th className="py-2 px-2.5">Category</th>
                      <th className="py-2 px-2.5">Designation</th>
                      <th className="py-2 px-2.5">Location</th>
                      <th className="py-2 px-2.5">Email</th>
                      <th className="py-2 px-2.5">Phone</th>
                      <th className="py-2 px-2.5 text-right">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredMembers.map((m, idx) => (
                      <tr key={m.id} className="hover:bg-slate-900/40 transition-colors whitespace-nowrap">
                        <td className="py-2 px-2.5 text-slate-500 font-mono">{idx + 1}</td>
                        <td className="py-2 px-2.5 font-semibold text-white">{m.name}</td>
                        <td className="py-2 px-2.5">
                          <span className="text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-vedicana-green/15 text-emerald-300 border border-vedicana-green/30 font-bold">
                            {m.category}
                          </span>
                        </td>
                        <td className="py-2 px-2.5 text-slate-300">{m.designation || '—'}</td>
                        <td className="py-2 px-2.5 text-slate-300">{m.location || '—'}</td>
                        <td className="py-2 px-2.5 text-slate-300">{m.email}</td>
                        <td className="py-2 px-2.5 text-slate-400 font-mono">{m.phone || '—'}</td>
                        <td className="py-2 px-2.5 text-right">
                          <button
                            onClick={() => handleDeleteMember(m.id)}
                            className="text-red-400 hover:text-white hover:bg-red-600 p-1 rounded cursor-pointer transition-colors"
                            title="Remove member"
                          >
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Assignments</span>
              <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
            </div>
            <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">Scheduled</span>
              <p className="text-2xl font-bold text-white mt-1">{stats.scheduled}</p>
            </div>
            <div className="bg-[#1e293b] border border-slate-800 p-4 rounded-xl">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Continuing / Follow-Up</span>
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
                { key: 'follow_up', label: 'Continuing / Follow-Up' },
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

            <div className="flex items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search person, task, topic..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>
              <button
                onClick={loadData}
                className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 p-2 rounded-lg cursor-pointer"
                title="Refresh"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-12 text-center text-slate-400 text-sm">
              Loading meetings and task flow...
            </div>
          ) : activeView === 'calendar' ? (
            <MeetingsFlowCalendar
              meetings={filteredMeetings}
              onOpenUpdate={openUpdateModal}
              onOpenTaskUpdate={openTaskUpdateModal}
              onOpenReschedule={openReschedule}
            />
          ) : activeView === 'sheet' ? (
            <TaskFlowSheet
              meetings={filteredMeetings}
              onOpenTaskUpdate={openTaskUpdateModal}
              onAddTaskItem={handleAddTaskItem}
              onDeleteTaskItem={handleDeleteTaskItem}
            />
          ) : filteredMeetings.length === 0 ? (
            <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-14 text-center space-y-3">
              <Video size={36} className="mx-auto text-slate-600" />
              <h3 className="text-base font-serif text-white">No Meetings or Tasks Yet</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Click &ldquo;Schedule / Assign&rdquo; to create a Google Meet link, assign numbered tasks, and track discussion outcomes.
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
                    ? 'Continuing / Follow-Up'
                    : 'Scheduled';

                return (
                  <div key={m.id} className="bg-[#1e293b] border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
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
                          <span><strong className="text-slate-400">Assigned To:</strong> {m.assignedTo}</span>
                          <span><strong className="text-slate-400">Meeting With:</strong> {m.meetingWith}</span>
                          <span className="inline-flex items-center gap-1 text-vedicana-gold font-semibold">
                            <Calendar size={13} /> {m.meetingDate}
                          </span>
                          <span className="inline-flex items-center gap-1 text-vedicana-gold font-semibold">
                            <Clock size={13} /> {m.meetingTime}
                          </span>
                        </div>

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
                          <a href={m.meetLink} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline font-mono truncate">
                            {m.meetLink}
                          </a>
                        ) : (
                          <span className="text-slate-500 italic">No Google Meet link saved yet — click Reschedule / Forward to add one.</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                        {m.meetLink && (
                          <a href={m.meetLink} target="_blank" rel="noopener noreferrer" className="bg-vedicana-green hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded flex items-center gap-1">
                            <ExternalLink size={12} /> Join Meet
                          </a>
                        )}
                        <button onClick={() => handleCopyInvite(m)} className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer">
                          {copiedId === m.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          {copiedId === m.id ? 'Copied!' : 'Copy Invite'}
                        </button>
                        <button onClick={() => handleWhatsAppShare(m)} className="bg-emerald-950/60 hover:bg-emerald-800 text-emerald-300 border border-emerald-800/50 text-[11px] font-semibold px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer">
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

                    {/* Discussion Log */}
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
                                  {log.actionType === 'closed' ? <CheckCircle2 size={13} className="text-emerald-400" /> : <ArrowRightCircle size={13} className="text-vedicana-gold" />}
                                  {log.author}
                                  <span className="text-[10px] font-normal uppercase tracking-wider text-slate-400">({log.actionType})</span>
                                </span>
                                <span className="text-[10px] text-slate-500">{new Date(log.timestamp).toLocaleString('en-IN')}</span>
                              </div>
                              <p className="text-slate-300 leading-relaxed whitespace-pre-line">{log.discussion}</p>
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
        </>
      )}

      {/* CREATE MEETING & MULTI-TASK MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-2xl p-6 space-y-5 shadow-2xl my-8" style={{ colorScheme: 'dark' }}>
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-serif font-bold text-white flex items-center gap-2">
                <Video size={18} className="text-vedicana-gold" /> Schedule Meeting &amp; Assign Tasks
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting / Assignment Title *</label>
                  <input
                    required
                    value={newForm.title}
                    onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                    placeholder="e.g. Field Visit & Distributor Follow-Up"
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
                        newForm.meetingType === 'individual' ? 'bg-vedicana-green/20 border-vedicana-green text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      <User size={14} /> Individual (1-on-1)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewForm({ ...newForm, meetingType: 'team' })}
                      className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                        newForm.meetingType === 'team' ? 'bg-vedicana-green/20 border-vedicana-green text-white' : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      <Users size={14} /> Team Meeting
                    </button>
                  </div>
                </div>

                {newForm.meetingType === 'team' && (
                  <div className="md:col-span-2 space-y-1.5 bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-vedicana-gold uppercase">Select Team Members to Invite &amp; Mail</label>
                      <button type="button" onClick={() => { setShowCreateModal(false); setActiveView('team'); }} className="text-[11px] text-emerald-400 hover:underline cursor-pointer">
                        + Add / Manage Team Members
                      </button>
                    </div>
                    <TeamMemberMultiSelect members={teamMembers} selectedIds={selectedTeamIds} onChange={handleTeamSelectCreate} placeholder="Search & tick multiple team members..." />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Name of Person (Assigned To) *</label>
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
                    placeholder="e.g. Mr. Sharma / Selected Team"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Participant Email(s)</label>
                  <input
                    value={newForm.meetingWithEmail}
                    onChange={(e) => setNewForm({ ...newForm, meetingWithEmail: e.target.value })}
                    placeholder="client@example.com, team@emyris.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Assigned Date *</label>
                  <input
                    required
                    type="date"
                    style={{ colorScheme: 'dark' }}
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
                    style={{ colorScheme: 'dark' }}
                    value={newForm.meetingTime}
                    onChange={(e) => setNewForm({ ...newForm, meetingTime: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                  />
                </div>

                {/* Numbered Tasks Assigned (1, 2, 3, 4...) */}
                <div className="md:col-span-2 space-y-2 bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-vedicana-gold uppercase">Tasks Assigned (1, 2, 3...)</label>
                    <button
                      type="button"
                      onClick={() =>
                        setNewForm({
                          ...newForm,
                          taskItems: [...newForm.taskItems, { title: '', followUpDate: newForm.meetingDate, frequency: '' }],
                        })
                      }
                      className="text-[11px] text-emerald-400 hover:underline font-semibold cursor-pointer"
                    >
                      + Add Task Row
                    </button>
                  </div>
                  <div className="space-y-2">
                    {newForm.taskItems.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <span className="sm:col-span-1 text-xs font-mono text-slate-400">{idx + 1}.</span>
                        <input
                          value={item.title}
                          onChange={(e) => {
                            const updated = [...newForm.taskItems];
                            updated[idx].title = e.target.value;
                            setNewForm({ ...newForm, taskItems: updated });
                          }}
                          placeholder="e.g. Meet X / Collection / Retail Visit"
                          className="sm:col-span-5 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          type="date"
                          style={{ colorScheme: 'dark' }}
                          value={item.followUpDate}
                          onChange={(e) => {
                            const updated = [...newForm.taskItems];
                            updated[idx].followUpDate = e.target.value;
                            setNewForm({ ...newForm, taskItems: updated });
                          }}
                          className="sm:col-span-3 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                        />
                        <input
                          value={item.frequency}
                          onChange={(e) => {
                            const updated = [...newForm.taskItems];
                            updated[idx].frequency = e.target.value;
                            setNewForm({ ...newForm, taskItems: updated });
                          }}
                          placeholder="or Weekly"
                          className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                        />
                        {newForm.taskItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewForm({
                                ...newForm,
                                taskItems: newForm.taskItems.filter((_, i) => i !== idx),
                              })
                            }
                            className="sm:col-span-1 text-red-400 hover:text-red-300 cursor-pointer flex justify-center"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Google Meet */}
                <div className="md:col-span-2 space-y-2 bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <label className="text-xs font-bold text-slate-300 uppercase">One-Time Google Meet Link (Emyris Everyday)</label>
                    <div className="flex flex-wrap gap-2">
                      <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="bg-vedicana-green hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1">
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

                <div className="md:col-span-2 flex items-center gap-2 pt-1">
                  <input
                    id="send-invite-new"
                    type="checkbox"
                    checked={newForm.sendInvite}
                    onChange={(e) => setNewForm({ ...newForm, sendInvite: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-900 text-vedicana-green"
                  />
                  <label htmlFor="send-invite-new" className="text-xs text-slate-300 cursor-pointer">
                    Forward Google Meet link &amp; assigned tasks via Email immediately
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingNew} className="bg-vedicana-green hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50">
                  {savingNew ? 'Saving...' : 'Save Meeting & Tasks'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE / FORWARD MODAL */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-lg p-6 space-y-4 shadow-2xl my-8" style={{ colorScheme: 'dark' }}>
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-serif font-bold text-white">Reschedule &amp; Forward Meet Link</h3>
              <button onClick={() => setRescheduleTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>

            <form onSubmit={(e) => handleRescheduleSubmit(e, 'reschedule')} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">New Date</label>
                  <input type="date" required style={{ colorScheme: 'dark' }} value={rescheduleForm.meetingDate} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingDate: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase">New Time</label>
                  <input type="time" required style={{ colorScheme: 'dark' }} value={rescheduleForm.meetingTime} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingTime: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" />
                </div>
              </div>
              <div>
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Google Meet Link</label>
                  <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="text-[11px] text-emerald-400 hover:underline">+ Generate New Meet Link</a>
                </div>
                <input value={rescheduleForm.meetLink} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetLink: e.target.value })} placeholder="https://meet.google.com/..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono mt-1" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Participant Email(s)</label>
                <input value={rescheduleForm.meetingWithEmail} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingWithEmail: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" />
              </div>
              {teamMembers.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Forward to Team Members</label>
                  <TeamMemberMultiSelect members={teamMembers} selectedIds={rescheduleTeamIds} onChange={handleTeamSelectReschedule} placeholder="Select team members to forward..." />
                </div>
              )}
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Extra Emails</label>
                <input value={rescheduleForm.extraEmails} onChange={(e) => setRescheduleForm({ ...rescheduleForm, extraEmails: e.target.value })} placeholder="manager@emyris.com" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button type="button" onClick={() => setRescheduleTarget(null)} className="px-3.5 py-2 text-xs text-slate-400 hover:text-white cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingReschedule} className="bg-vedicana-green hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Send size={13} /> {savingReschedule ? 'Saving...' : 'Save & Forward Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INDIVIDUAL TASK ITEM UPDATE MODAL (from Calendar Flow / Excel Sheet) */}
      {taskUpdateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-xl p-6 space-y-4 shadow-2xl my-8" style={{ colorScheme: 'dark' }}>
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-vedicana-gold">Task Flow Update</span>
                <h3 className="text-base font-serif font-bold text-white">{taskUpdateTarget.task.title}</h3>
              </div>
              <button onClick={() => setTaskUpdateTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>

            <form onSubmit={handleTaskUpdateSubmit} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase block mb-1.5">Assigned Task Accomplishment Process</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { key: 'scheduled', label: 'Scheduled' },
                    { key: 'continuing', label: 'Continuing' },
                    { key: 'postponed', label: 'Postponed' },
                    { key: 'closed', label: 'Complete & Closed' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setTaskUpdateForm({ ...taskUpdateForm, status: opt.key })}
                      className={`py-2 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        taskUpdateForm.status === opt.key
                          ? 'bg-vedicana-green/20 border-vedicana-green text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Follow Up Dt</label>
                  <input type="date" style={{ colorScheme: 'dark' }} value={taskUpdateForm.followUpDate} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, followUpDate: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">or Frequency</label>
                  <input value={taskUpdateForm.frequency} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, frequency: e.target.value })} placeholder="e.g. Weekly" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-amber-400 uppercase">Next Dt (if Postponed / Continuing)</label>
                  <input type="date" style={{ colorScheme: 'dark' }} value={taskUpdateForm.nextDate} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, nextDate: e.target.value })} className="w-full bg-slate-900 border border-amber-700/60 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1" />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Discussion / Accomplishment Note</label>
                <textarea rows={3} value={taskUpdateForm.discussion} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, discussion: e.target.value })} placeholder="e.g. Met X and discussed order plan..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase block mb-1.5">Mark Update To</label>
                <div className="flex flex-wrap gap-2">
                  {MARK_TO_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleMarkTo(taskUpdateForm.markedTo, (val) => setTaskUpdateForm({ ...taskUpdateForm, markedTo: val }), opt)}
                      className={`text-xs px-3 py-1 rounded-full border cursor-pointer ${
                        taskUpdateForm.markedTo.includes(opt) ? 'bg-vedicana-green/20 border-vedicana-green text-emerald-300 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-3">
                <div className="flex items-center gap-2">
                  <input id="send-task-email" type="checkbox" checked={taskUpdateForm.sendEmail} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, sendEmail: e.target.checked })} className="rounded border-slate-600 bg-slate-900 text-vedicana-green" />
                  <label htmlFor="send-task-email" className="text-xs text-slate-300 cursor-pointer">Email this task update to selected recipients</label>
                </div>
                {taskUpdateForm.sendEmail && (
                  <div className="space-y-2">
                    {teamMembers.length > 0 && (
                      <TeamMemberMultiSelect members={teamMembers} selectedIds={taskUpdateNotifyIds} onChange={handleTeamSelectTaskUpdate} placeholder="Select team members to email..." />
                    )}
                    <input value={taskUpdateForm.notifyEmails} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, notifyEmails: e.target.value })} placeholder="manager@emyris.com, admin@vedicana.com" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTaskUpdateTarget(null)} className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingTaskUpdate} className="bg-vedicana-green hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50">
                  {savingTaskUpdate ? 'Saving...' : 'Save Task Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MEETING-LEVEL DISCUSSION UPDATE MODAL */}
      {updateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-xl p-6 space-y-4 shadow-2xl my-8" style={{ colorScheme: 'dark' }}>
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-serif font-bold text-white">Update Discussion &amp; Task Outcome — {updateTarget.title}</h3>
              <button onClick={() => setUpdateTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>

            <form onSubmit={handleDiscussionSubmit} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Updated By (e.g. Mr. X)</label>
                <input required value={updateForm.author} onChange={(e) => setUpdateForm({ ...updateForm, author: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Discussion Summary *</label>
                <textarea required rows={3} value={updateForm.discussion} onChange={(e) => setUpdateForm({ ...updateForm, discussion: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase block mb-1.5">Mark Update To</label>
                <div className="flex flex-wrap gap-2">
                  {MARK_TO_OPTIONS.map((opt) => (
                    <button key={opt} type="button" onClick={() => toggleMarkTo(updateForm.markedTo, (val) => setUpdateForm({ ...updateForm, markedTo: val }), opt)} className={`text-xs px-3 py-1 rounded-full border cursor-pointer ${updateForm.markedTo.includes(opt) ? 'bg-vedicana-green/20 border-vedicana-green text-emerald-300 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setUpdateForm({ ...updateForm, outcome: 'continue' })} className={`py-2.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${updateForm.outcome === 'continue' ? 'bg-amber-950/50 border-amber-500 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                  <ArrowRightCircle size={14} /> Assign Follow-Up Task
                </button>
                <button type="button" onClick={() => setUpdateForm({ ...updateForm, outcome: 'close' })} className={`py-2.5 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${updateForm.outcome === 'close' ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                  <CheckCircle2 size={14} /> Goal Achieved — Close
                </button>
              </div>
              {updateForm.outcome === 'continue' && (
                <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3.5 space-y-3">
                  <input required value={updateForm.nextTask} onChange={(e) => setUpdateForm({ ...updateForm, nextTask: e.target.value })} placeholder="Next Follow-Up Task *" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  <div className="grid grid-cols-3 gap-2">
                    <input value={updateForm.nextAssignee} onChange={(e) => setUpdateForm({ ...updateForm, nextAssignee: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
                    <input type="date" style={{ colorScheme: 'dark' }} value={updateForm.nextDate} onChange={(e) => setUpdateForm({ ...updateForm, nextDate: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
                    <input type="time" style={{ colorScheme: 'dark' }} value={updateForm.nextTime} onChange={(e) => setUpdateForm({ ...updateForm, nextTime: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
                  </div>
                </div>
              )}
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <div className="flex items-center gap-2">
                  <input id="send-update-email" type="checkbox" checked={updateForm.sendEmail} onChange={(e) => setUpdateForm({ ...updateForm, sendEmail: e.target.checked })} className="rounded border-slate-600 bg-slate-900 text-vedicana-green" />
                  <label htmlFor="send-update-email" className="text-xs text-slate-300 cursor-pointer">Email this discussion update to Manager / Colleagues / Admin</label>
                </div>
                {updateForm.sendEmail && (
                  <div className="space-y-2">
                    {teamMembers.length > 0 && <TeamMemberMultiSelect members={teamMembers} selectedIds={updateNotifyIds} onChange={handleTeamSelectUpdate} placeholder="Select team members to email..." />}
                    <input value={updateForm.notifyEmails} onChange={(e) => setUpdateForm({ ...updateForm, notifyEmails: e.target.value })} placeholder="manager@emyris.com" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUpdateTarget(null)} className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingUpdate} className="bg-vedicana-green hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50">
                  {savingUpdate ? 'Saving...' : 'Save Discussion Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
