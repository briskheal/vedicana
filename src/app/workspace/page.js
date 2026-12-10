'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Video, Calendar, Clock, Users, User, Plus, ExternalLink, Copy, Check,
  Send, MessageSquarePlus, CheckCircle2, ArrowRightCircle, Trash2, Edit3,
  RefreshCw, Search, RotateCcw, Share2, X, UserPlus, Table2, LayoutList,
  LogOut, Shield, LayoutDashboard, Mic, MicOff, Sparkles, FileText
} from 'lucide-react';
import TeamMemberMultiSelect from '../../components/TeamMemberMultiSelect.js';
import MeetingsFlowCalendar from '../../components/MeetingsFlowCalendar.js';
import TaskFlowSheet from '../../components/TaskFlowSheet.js';

const MARK_TO_OPTIONS = ['Manager', 'Colleagues', 'Admin', 'Founder / Director', 'Sales Team', 'Operations'];
const TEAM_CATEGORIES = ['Manager', 'Colleagues', 'Admin', 'Founder / Director', 'Sales Team', 'Operations'];

export default function WorkspacePage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [brand, setBrand] = useState({ logoUrl: null, companyName: 'Emyris Everyday' });
  const [activeView, setActiveView] = useState('calendar'); // 'calendar' | 'sheet' | 'meetings' | 'team'
  const [meetings, setMeetings] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const isAdmin = currentUser?.role === 'admin';

  // Team Member Form (Admin only)
  const [savingMember, setSavingMember] = useState(false);
  const [memberCategoryFilter, setMemberCategoryFilter] = useState('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberForm, setMemberForm] = useState({
    name: '', email: '', phone: '', designation: '', location: '', category: 'Colleagues',
  });

  // Saved default Google Meet link
  const [defaultMeetLink, setDefaultMeetLink] = useState('https://meet.google.com/ddz-giwv-who');
  const [savingDefaultLink, setSavingDefaultLink] = useState(false);
  const [savedLinkNotice, setSavedLinkNotice] = useState(false);

  // Create Meeting / Multi-Task Modal (Admin only)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [createError, setCreateError] = useState('');
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const todayStr = new Date().toISOString().split('T')[0];
  const [newForm, setNewForm] = useState({
    title: '', meetingType: 'individual', assignedTo: '', assignedToEmail: '',
    meetingWith: '', meetingWithEmail: '', meetingDate: todayStr, meetingTime: '11:00',
    meetLink: 'https://meet.google.com/ddz-giwv-who', agenda: '', markedTo: ['Admin'], sendInvite: false,
    taskItems: [{ title: '', followUpDate: todayStr, frequency: '' }],
  });

  // Reschedule / Forward Modal
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleTeamIds, setRescheduleTeamIds] = useState([]);
  const [rescheduleForm, setRescheduleForm] = useState({
    meetingDate: '', meetingTime: '', meetLink: '', assignedToEmail: '',
    meetingWithEmail: '', extraEmails: '', sendInvite: true,
  });
  const [savingReschedule, setSavingReschedule] = useState(false);

  // Meeting-level Discussion Update Modal
  const [updateTarget, setUpdateTarget] = useState(null);
  const [updateNotifyIds, setUpdateNotifyIds] = useState([]);
  const [updateForm, setUpdateForm] = useState({
    author: '', discussion: '', markedTo: ['Manager', 'Admin'], outcome: 'continue',
    nextTask: '', nextAssignee: '', nextDate: todayStr, nextTime: '11:00',
    notifyEmails: '', sendEmail: false,
  });
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Individual Task Item Update Modal
  const [taskUpdateTarget, setTaskUpdateTarget] = useState(null);
  const [taskUpdateNotifyIds, setTaskUpdateNotifyIds] = useState([]);
  const [taskUpdateForm, setTaskUpdateForm] = useState({
    status: 'continuing', followUpDate: '', frequency: '', nextDate: '',
    discussion: '', markedTo: ['Manager', 'Admin'], author: '', sendEmail: false, notifyEmails: '',
  });
  const [savingTaskUpdate, setSavingTaskUpdate] = useState(false);

  // Meeting Notes, Voice Transcript & Action Items Modal
  const [notesTarget, setNotesTarget] = useState(null);
  const [notesRaw, setNotesRaw] = useState('');
  const [notesSummary, setNotesSummary] = useState('');
  const [notesActionItems, setNotesActionItems] = useState([]);
  const [extractingNotes, setExtractingNotes] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSendEmail, setNotesSendEmail] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [meRes, mRes, tRes, sRes] = await Promise.all([
        fetch('/api/workspace/auth/me'),
        fetch('/api/workspace/meetings'),
        fetch('/api/workspace/team-members'),
        fetch('/api/workspace/settings'),
      ]);

      if (meRes.status === 401) {
        window.location.href = '/workspace/login';
        return;
      }

      if (meRes.ok) {
        const meData = await meRes.json();
        setCurrentUser(meData.user);
        if (meData.brand) setBrand(meData.brand);
        if (meData.user) {
          setNewForm((prev) => ({
            ...prev,
            assignedTo: prev.assignedTo || meData.user.name || '',
            assignedToEmail: prev.assignedToEmail || meData.user.email || '',
          }));
        }
      }
      if (mRes.ok) {
        const mData = await mRes.json();
        setMeetings(mData.meetings || []);
      }
      if (tRes.ok) {
        const tData = await tRes.json();
        setTeamMembers(tData.members || []);
        setPendingUsers(tData.pendingUsers || []);
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        if (typeof sData.defaultMeetLink === 'string') {
          setDefaultMeetLink(sData.defaultMeetLink);
          setNewForm((prev) => ({ ...prev, meetLink: sData.defaultMeetLink }));
        }
      }
    } catch (err) {
      console.error('Failed to fetch workspace data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/workspace/login';
  };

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

  const formatDDMMYYYY = (val) => {
    const s = String(val || '').trim();
    if (!s) return '';
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
    return s;
  };

  const buildGoogleCalendarUrl = ({ title, meetingDate, meetingTime, agenda, emails, taskItems = [] }) => {
    if (!meetingDate || !meetingTime) return 'https://calendar.google.com/calendar/render?action=TEMPLATE';
    const cleanDate = meetingDate.replace(/-/g, '');
    const [hh, mm] = meetingTime.split(':').map((n) => parseInt(n, 10) || 0);
    const startStr = `${cleanDate}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const endHour = (hh + 1) % 24;
    const endStr = `${cleanDate}T${String(endHour).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `${brand.companyName}: ${title || 'Business Meeting'}`,
      dates: `${startStr}/${endStr}`,
      details: agenda || 'Scheduled via Team Workspace',
    });
    const freqs = (taskItems || []).map((t) => String(t.frequency || '').toLowerCase());
    if (freqs.some((f) => f.includes('daily'))) params.set('recur', 'RRULE:FREQ=DAILY');
    else if (freqs.some((f) => f.includes('weekly'))) params.set('recur', 'RRULE:FREQ=WEEKLY');
    if (emails) params.set('add', emails);
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  const handleCopyInvite = (meeting) => {
    const text = [
      `${brand.companyName} — ${meeting.meetingType === 'team' ? 'Team Meeting' : '1-on-1 Meeting'}`,
      `Topic: ${meeting.title}`,
      `Assigned To: ${meeting.assignedTo}`,
      `Meeting With: ${meeting.meetingWith}`,
      `Date & Time: ${formatDDMMYYYY(meeting.meetingDate)} at ${meeting.meetingTime}`,
      meeting.meetLink ? `Google Meet Link: ${meeting.meetLink}` : '',
      meeting.agenda ? `Agenda: ${meeting.agenda}` : '',
    ].filter(Boolean).join('\n');
    navigator.clipboard.writeText(text);
    setCopiedId(meeting.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleWhatsAppShare = (meeting) => {
    const text = [
      `*${brand.companyName} Meeting Invite*`,
      `*Topic:* ${meeting.title}`,
      `*Assigned To:* ${meeting.assignedTo}`,
      `*Meeting With:* ${meeting.meetingWith}`,
      `*Date & Time:* ${formatDDMMYYYY(meeting.meetingDate)} at ${meeting.meetingTime}`,
      meeting.meetLink ? `*Google Meet:* ${meeting.meetLink}` : '',
    ].filter(Boolean).join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    try {
      setSavingMember(true);
      const res = await fetch('/api/workspace/team-members', {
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
    if (!confirm('Remove this team member?')) return;
    const res = await fetch(`/api/workspace/team-members/${id}`, { method: 'DELETE' });
    if (res.ok) setTeamMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleApproveRejectUser = async (userId, action) => {
    const res = await fetch('/api/workspace/team-members', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action }),
    });
    if (res.ok) {
      setPendingUsers((prev) => prev.filter((u) => u.id !== userId));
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
    setRescheduleForm((prev) => ({ ...prev, extraEmails: selectedList.map((m) => m.email).join(', ') }));
  };

  const handleTeamSelectUpdate = (ids, selectedList) => {
    setUpdateNotifyIds(ids);
    setUpdateForm((prev) => ({ ...prev, notifyEmails: selectedList.map((m) => m.email).join(', ') }));
  };

  const handleTeamSelectTaskUpdate = (ids, selectedList) => {
    setTaskUpdateNotifyIds(ids);
    setTaskUpdateForm((prev) => ({ ...prev, notifyEmails: selectedList.map((m) => m.email).join(', ') }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (!newForm.title.trim() || !newForm.assignedTo.trim() || !newForm.meetingWith.trim() || !newForm.meetingDate || !newForm.meetingTime) {
      setCreateError('Please fill Meeting / Assignment Title, Assigned To, Meeting With, Date, and Time.');
      return;
    }
    try {
      setSavingNew(true);
      const res = await fetch('/api/workspace/meetings', {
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
        title: '', meetingType: 'individual',
        assignedTo: currentUser?.name || '', assignedToEmail: currentUser?.email || '',
        meetingWith: '', meetingWithEmail: '', meetingDate: todayStr, meetingTime: '11:00',
        meetLink: defaultMeetLink, agenda: '', markedTo: ['Admin'], sendInvite: false,
        taskItems: [{ title: '', followUpDate: todayStr, frequency: '' }],
      });
    } catch (err) {
      setCreateError(err.message || 'Failed to save meeting & tasks');
    } finally {
      setSavingNew(false);
    }
  };

  const handleSaveDefaultMeetLink = async () => {
    try {
      setSavingDefaultLink(true);
      const res = await fetch('/api/workspace/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultMeetLink: newForm.meetLink.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save default link');
      setDefaultMeetLink(data.defaultMeetLink);
      setSavedLinkNotice(true);
      setTimeout(() => setSavedLinkNotice(false), 2500);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingDefaultLink(false);
    }
  };

  const openReschedule = (meeting) => {
    setRescheduleTarget(meeting);
    setRescheduleTeamIds([]);
    setRescheduleForm({
      meetingDate: meeting.meetingDate, meetingTime: meeting.meetingTime,
      meetLink: meeting.meetLink || defaultMeetLink || '', assignedToEmail: meeting.assignedToEmail || '',
      meetingWithEmail: meeting.meetingWithEmail || '', extraEmails: '', sendInvite: true,
    });
  };

  const stopVoiceCapture = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const openNotesModal = (meeting) => {
    stopVoiceCapture();
    setNotesTarget(meeting);
    setNotesRaw('');
    setNotesSummary('');
    setNotesActionItems([]);
    setNotesSendEmail(false);
    setNotesError('');
  };

  const toggleVoiceCapture = () => {
    if (isListening) {
      stopVoiceCapture();
      return;
    }
    const SpeechRecognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) {
      setNotesError('Live voice dictation is supported in Chrome / Edge. You can still paste or type notes below.');
      return;
    }
    setNotesError('');
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-IN';
    recognition.onresult = (event) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          chunk += event.results[i][0].transcript + ' ';
        }
      }
      if (chunk.trim()) {
        setNotesRaw((prev) => (prev ? `${prev.trim()}\n${chunk.trim()}` : chunk.trim()));
      }
    };
    recognition.onerror = (ev) => {
      if (ev.error !== 'aborted') {
        setNotesError(`Mic stopped (${ev.error}). You can type or paste notes directly.`);
      }
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleExtractNotes = async () => {
    if (!notesTarget) return;
    setNotesError('');
    if (!notesRaw.trim()) {
      setNotesError('Please dictate, type, or paste meeting notes first.');
      return;
    }
    try {
      setExtractingNotes(true);
      const res = await fetch(`/api/workspace/meetings/${notesTarget.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'extract', rawNotes: notesRaw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to extract notes');
      setNotesSummary(data.summary || '');
      setNotesActionItems(data.actionItems || []);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setExtractingNotes(false);
    }
  };

  const handleSaveNotes = async (e) => {
    e.preventDefault();
    if (!notesTarget) return;
    setNotesError('');
    try {
      setSavingNotes(true);
      stopVoiceCapture();
      const res = await fetch(`/api/workspace/meetings/${notesTarget.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'save',
          rawNotes: notesRaw,
          summary: notesSummary,
          actionItems: notesActionItems,
          sendEmail: notesSendEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save meeting notes');
      setMeetings((prev) => prev.map((m) => (m.id === notesTarget.id ? data.meeting : m)));
      setNotesTarget(null);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      setSavingReschedule(true);
      const res = await fetch(`/api/workspace/meetings/${rescheduleTarget.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reschedule', ...rescheduleForm }),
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
      author: currentUser?.name || meeting.assignedTo,
      discussion: '',
      markedTo: meeting.markedTo?.length ? meeting.markedTo : ['Manager', 'Admin'],
      outcome: 'continue', nextTask: '', nextAssignee: meeting.assignedTo,
      nextDate: meeting.meetingDate, nextTime: meeting.meetingTime,
      notifyEmails: meeting.assignedToEmail || '', sendEmail: false,
    });
  };

  const handleDiscussionSubmit = async (e) => {
    e.preventDefault();
    if (!updateTarget) return;
    try {
      setSavingUpdate(true);
      const res = await fetch(`/api/workspace/meetings/${updateTarget.id}`, {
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
      author: currentUser?.name || meeting.assignedTo,
      sendEmail: false,
      notifyEmails: meeting.assignedToEmail || '',
    });
  };

  const handleTaskUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!taskUpdateTarget) return;
    try {
      setSavingTaskUpdate(true);
      const res = await fetch(`/api/workspace/meetings/${taskUpdateTarget.meeting.id}`, {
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
    if (!isAdmin) return;
    const res = await fetch(`/api/workspace/meetings/${meetingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add_task_item', ...payload }),
    });
    const data = await res.json();
    if (res.ok) setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
  };

  const handleDeleteTaskItem = async (meetingId, taskId) => {
    if (!isAdmin || !confirm('Remove this task row?')) return;
    const res = await fetch(`/api/workspace/meetings/${meetingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_task_item', taskId }),
    });
    const data = await res.json();
    if (res.ok) setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
  };

  const handleReopen = async (meeting) => {
    const res = await fetch(`/api/workspace/meetings/${meeting.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reopen' }),
    });
    const data = await res.json();
    if (res.ok) setMeetings((prev) => prev.map((m) => (m.id === data.meeting.id ? data.meeting : m)));
  };

  const handleDelete = async (id) => {
    if (!isAdmin || !confirm('Delete this meeting & task record permanently?')) return;
    const res = await fetch(`/api/workspace/meetings/${id}`, { method: 'DELETE' });
    if (res.ok) setMeetings((prev) => prev.filter((m) => m.id !== id));
  };

  const toggleMarkTo = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-300 flex flex-col">
      {/* Standalone Top Navbar (Zero Command Center Exposure) */}
      <header className="h-16 bg-[#1e293b] border-b border-slate-800 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          {brand.logoUrl ? (
            <img src={brand.logoUrl} alt={brand.companyName} className="h-9 w-auto max-w-[140px] object-contain bg-white/95 px-2 py-1 rounded-lg" />
          ) : (
            <span className="text-lg font-serif font-bold text-vedicana-gold">{brand.companyName}</span>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold bg-vedicana-green/20 text-emerald-300 border border-vedicana-green/30 px-2.5 py-0.5 rounded-full">
            <Video size={11} /> Team Workspace
          </span>
        </div>

        <div className="flex items-center gap-3">
          {currentUser && (
            <div className="hidden md:flex items-center gap-2 bg-slate-900/70 border border-slate-800 px-3 py-1.5 rounded-full text-xs">
              <span className="text-white font-semibold">{currentUser.name}</span>
              <span className="text-[9px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-vedicana-gold flex items-center gap-1">
                {isAdmin && <Shield size={9} />}
                {isAdmin ? 'Admin' : 'Team Member'}
              </span>
            </div>
          )}

          {isAdmin && (
            <Link
              href="/admin"
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5"
            >
              <LayoutDashboard size={13} /> Command Center
            </Link>
          )}

          <button
            onClick={handleSignOut}
            className="bg-red-950/40 hover:bg-red-600 text-red-300 hover:text-white border border-red-900/40 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </header>

      {/* Main Workspace Body */}
      <main className="max-w-7xl w-full mx-auto p-3 sm:p-5 space-y-4 flex-1">
        {/* View Switcher & Primary Action */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 bg-[#1e293b] p-3.5 sm:p-4 rounded-xl border border-slate-800 shadow-sm">
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-serif text-white font-bold flex items-center gap-2">
              <Video className="text-vedicana-gold flex-shrink-0" size={18} />
              Meeting Updates &amp; Task Assignment
            </h1>
            <p className="text-slate-400 text-[11px] mt-0.5">
              {isAdmin
                ? 'Schedule meetings, assign tasks, approve team members, and monitor completion.'
                : 'View your assigned tasks & meetings, join Google Meet, and post discussion updates.'}
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => setActiveView('calendar')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer border flex items-center gap-1.5 ${
                activeView === 'calendar' ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <Calendar size={13} /> Calendar Flow
            </button>
            <button
              onClick={() => setActiveView('sheet')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer border flex items-center gap-1.5 ${
                activeView === 'sheet' ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <Table2 size={13} /> Task Flow Sheet
            </button>
            <button
              onClick={() => setActiveView('meetings')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer border flex items-center gap-1.5 ${
                activeView === 'meetings' ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <LayoutList size={13} /> Meeting Cards ({meetings.length})
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={() => setActiveView('team')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase whitespace-nowrap cursor-pointer border flex items-center gap-1.5 ${
                    activeView === 'team' ? 'bg-slate-800 border-vedicana-gold text-vedicana-gold' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <Users size={13} /> Team ({teamMembers.length})
                  {pendingUsers.length > 0 && (
                    <span className="bg-amber-500 text-slate-950 text-[9px] px-1.5 rounded-full font-extrabold">
                      {pendingUsers.length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => {
                    setNewForm((prev) => ({
                      ...prev,
                      assignedTo: prev.assignedTo || currentUser?.name || '',
                      assignedToEmail: prev.assignedToEmail || currentUser?.email || '',
                    }));
                    setShowCreateModal(true);
                  }}
                  className="bg-vedicana-green hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase whitespace-nowrap flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Plus size={14} /> Schedule / Assign
                </button>
              </>
            )}
          </div>
        </div>

        {/* TEAM MEMBERS & PENDING APPROVALS (ADMIN ONLY) */}
        {activeView === 'team' && isAdmin ? (
          <div className="space-y-6">
            {pendingUsers.length > 0 && (
              <div className="bg-amber-950/20 border border-amber-800/50 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
                  Pending Team Registrations ({pendingUsers.length})
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-800 text-[10px] uppercase">
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Phone</th>
                        <th className="py-2 px-3 text-right">Approval</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {pendingUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2 px-3 font-bold text-white">{u.name}</td>
                          <td className="py-2 px-3 text-slate-300">{u.email}</td>
                          <td className="py-2 px-3 text-slate-400">{u.phone || '—'}</td>
                          <td className="py-2 px-3 text-right space-x-2">
                            <button
                              onClick={() => handleApproveRejectUser(u.id, 'approve')}
                              className="bg-vedicana-green hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1 rounded cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleApproveRejectUser(u.id, 'reject')}
                              className="bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white text-[11px] font-bold px-3 py-1 rounded cursor-pointer"
                            >
                              Reject
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-[#1e293b] border border-slate-800 rounded-xl p-6 space-y-4 h-fit">
                <h2 className="text-base font-serif font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                  <UserPlus size={18} className="text-vedicana-gold" /> Add Team Member
                </h2>
                <form onSubmit={handleAddMember} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Category *</label>
                    <select value={memberForm.category} onChange={(e) => setMemberForm({ ...memberForm, category: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white">
                      {TEAM_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Full Name *</label>
                    <input required value={memberForm.name} onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })} placeholder="e.g. Mr. Rajesh Kumar" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Email Address *</label>
                    <input required type="email" value={memberForm.email} onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })} placeholder="rajesh@emyris.com" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Designation</label>
                    <input value={memberForm.designation} onChange={(e) => setMemberForm({ ...memberForm, designation: e.target.value })} placeholder="e.g. Area Sales Manager" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Location</label>
                    <input value={memberForm.location} onChange={(e) => setMemberForm({ ...memberForm, location: e.target.value })} placeholder="e.g. Secunderabad" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400 uppercase">Phone</label>
                    <input value={memberForm.phone} onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })} placeholder="+91 98765 43210" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  </div>
                  <button type="submit" disabled={savingMember} className="w-full bg-vedicana-green hover:bg-emerald-700 text-white font-bold text-xs py-2.5 rounded-lg uppercase tracking-wider cursor-pointer disabled:opacity-50">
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
                      <input type="text" value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} placeholder="Search member..." className="bg-slate-900 border border-slate-700 rounded-lg py-1.5 pl-8 pr-3 text-xs text-white w-44" />
                    </div>
                    <select value={memberCategoryFilter} onChange={(e) => setMemberCategoryFilter(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white">
                      <option value="all">All Categories ({teamMembers.length})</option>
                      {TEAM_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                </div>

                {filteredMembers.length === 0 ? (
                  <div className="py-16 text-center text-slate-500 text-xs">No team members found.</div>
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
                              <span className="text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-vedicana-green/15 text-emerald-300 border border-vedicana-green/30 font-bold">{m.category}</span>
                            </td>
                            <td className="py-2 px-2.5 text-slate-300">{m.designation || '—'}</td>
                            <td className="py-2 px-2.5 text-slate-300">{m.location || '—'}</td>
                            <td className="py-2 px-2.5 text-slate-300">{m.email}</td>
                            <td className="py-2 px-2.5 text-slate-400 font-mono">{m.phone || '—'}</td>
                            <td className="py-2 px-2.5 text-right">
                              <button onClick={() => handleDeleteMember(m.id)} className="text-red-400 hover:text-white hover:bg-red-600 p-1 rounded cursor-pointer"><Trash2 size={12} /></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-[#1e293b] border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Assignments</span>
                <p className="text-xl font-bold text-white mt-0.5">{stats.total}</p>
              </div>
              <div className="bg-[#1e293b] border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">Scheduled</span>
                <p className="text-xl font-bold text-white mt-0.5">{stats.scheduled}</p>
              </div>
              <div className="bg-[#1e293b] border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Continuing / Follow-Up</span>
                <p className="text-xl font-bold text-white mt-0.5">{stats.followUp}</p>
              </div>
              <div className="bg-[#1e293b] border border-slate-800 p-3 rounded-xl">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Goal Achieved (Closed)</span>
                <p className="text-xl font-bold text-white mt-0.5">{stats.closed}</p>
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
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      statusFilter === tab.key ? 'bg-vedicana-green text-white' : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search person, task, topic..." className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-xs text-white" />
                </div>
                <button onClick={loadData} className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 p-2 rounded-lg cursor-pointer" title="Refresh">
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-12 text-center text-slate-400 text-sm">
                Loading workspace...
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
                onAddTaskItem={isAdmin ? handleAddTaskItem : undefined}
                onDeleteTaskItem={isAdmin ? handleDeleteTaskItem : undefined}
              />
            ) : filteredMeetings.length === 0 ? (
              <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-14 text-center space-y-3">
                <Video size={36} className="mx-auto text-slate-600" />
                <h3 className="text-base font-serif text-white">No Meetings or Tasks Assigned</h3>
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
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${statusBadge}`}>{statusLabel}</span>
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700 inline-flex items-center gap-1">
                              {m.meetingType === 'team' ? <Users size={11} className="text-vedicana-gold" /> : <User size={11} className="text-vedicana-green" />}
                              {m.meetingType === 'team' ? 'Team Meeting' : 'Individual (1-on-1)'}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-white">{m.title}</h3>
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-300">
                            <span><strong className="text-slate-400">Assigned To:</strong> {m.assignedTo}</span>
                            <span><strong className="text-slate-400">Meeting With:</strong> {m.meetingWith}</span>
                            <span className="inline-flex items-center gap-1 text-vedicana-gold font-semibold"><Calendar size={13} /> {formatDDMMYYYY(m.meetingDate)}</span>
                            <span className="inline-flex items-center gap-1 text-vedicana-gold font-semibold"><Clock size={13} /> {m.meetingTime}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                          {!isClosed ? (
                            <button onClick={() => openUpdateModal(m)} className="bg-vedicana-gold hover:bg-amber-400 text-slate-950 font-bold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer">
                              <MessageSquarePlus size={14} /> Update Discussion / Close
                            </button>
                          ) : isAdmin ? (
                            <button onClick={() => handleReopen(m)} className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer">
                              <RotateCcw size={13} /> Reopen Task
                            </button>
                          ) : null}
                          <button onClick={() => openNotesModal(m)} className="bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/60 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer">
                            <FileText size={13} /> Notes &amp; Actions
                          </button>
                          <button onClick={() => openReschedule(m)} className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer">
                            <Edit3 size={13} /> Reschedule / Forward
                          </button>
                          {isAdmin && (
                            <button onClick={() => handleDelete(m.id)} className="bg-red-950/40 hover:bg-red-600 text-red-400 hover:text-white border border-red-900/40 p-2 rounded-lg cursor-pointer">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div className="flex items-center gap-2.5 text-xs min-w-0">
                          <Video size={16} className="text-vedicana-green flex-shrink-0" />
                          {m.meetLink ? (
                            <a href={m.meetLink} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline font-mono truncate">{m.meetLink}</a>
                          ) : (
                            <span className="text-slate-500 italic">No Google Meet link saved yet.</span>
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
                          <a href={buildGoogleCalendarUrl({ title: m.title, meetingDate: m.meetingDate, meetingTime: m.meetingTime, agenda: `${m.agenda || ''}${m.meetLink ? `\nGoogle Meet: ${m.meetLink}` : ''}`, emails: [m.assignedToEmail, m.meetingWithEmail].filter(Boolean).join(','), taskItems: m.taskItems || [] })} target="_blank" rel="noopener noreferrer" className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold px-3 py-1.5 rounded flex items-center gap-1">
                            <Calendar size={12} /> Google Calendar
                          </a>
                        </div>
                      </div>

                      {m.taskItems?.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <h4 className="text-[10px] font-bold uppercase tracking-wider text-vedicana-gold">Tasks Assigned ({m.taskItems.length})</h4>
                          <div className="space-y-2">
                            {m.taskItems.map((task, idx) => {
                              const hist = Array.isArray(task.history) && task.history.length > 0
                                ? task.history
                                : (task.discussion ? [{ date: task.nextDate || task.followUpDate || m.meetingDate, note: task.discussion, status: task.status }] : []);
                              return (
                                <div key={task.id || idx} className="bg-slate-900/50 border border-slate-800 rounded-lg p-3 space-y-2">
                                  <div className="flex flex-wrap justify-between items-center gap-2">
                                    <div className="text-xs font-semibold text-white">
                                      {idx + 1}. {task.title}
                                      <span className="ml-2 text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700">{task.status || 'scheduled'}</span>
                                      {task.frequency && <span className="ml-1.5 text-[10px] text-emerald-400">({task.frequency})</span>}
                                    </div>
                                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                                      <span>Due: {formatDDMMYYYY(task.nextDate || task.followUpDate || m.meetingDate)}</span>
                                      {task.status !== 'closed' && (
                                        <button onClick={() => openTaskUpdateModal(m, task)} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] px-2.5 py-1 rounded cursor-pointer">
                                          Update Task
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  {hist.length > 0 && (
                                    <div className="flex gap-2 overflow-x-auto pb-1">
                                      {hist.map((h, hIdx) => (
                                        <div key={hIdx} className="min-w-[200px] max-w-[260px] flex-shrink-0 bg-slate-950/70 border border-slate-800 rounded-md p-2 text-[11px] space-y-1">
                                          <div className="text-[10px] font-bold text-vedicana-gold">{formatDDMMYYYY(h.date || m.meetingDate)}</div>
                                          <div className="text-slate-300 whitespace-pre-line">{h.note}</div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {m.updatesLog?.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Discussion &amp; Task Progression Log ({m.updatesLog.length})</h4>
                          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                            {m.updatesLog.map((log) => (
                              <div key={log.id} className="bg-slate-900/40 border border-slate-800/80 rounded-lg p-3 text-xs space-y-1">
                                <div className="flex flex-wrap justify-between items-center gap-2">
                                  <span className="font-bold text-white flex items-center gap-1.5">
                                    {log.actionType === 'closed' ? <CheckCircle2 size={13} className="text-emerald-400" /> : <ArrowRightCircle size={13} className="text-vedicana-gold" />}
                                    {log.author} <span className="text-[10px] font-normal uppercase text-slate-400">({log.actionType})</span>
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
      </main>

      {/* CREATE MODAL (Admin Only) */}
      {showCreateModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border-0 sm:border border-slate-700 rounded-none sm:rounded-xl w-full max-w-2xl min-h-screen sm:min-h-0 p-4 sm:p-6 space-y-4 shadow-2xl sm:my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-serif font-bold text-white flex items-center gap-2">
                <Video size={18} className="text-vedicana-gold" /> Schedule Meeting &amp; Assign Tasks
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer"><X size={20} /></button>
            </div>

            <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting / Assignment Title *</label>
                  <input required value={newForm.title} onChange={(e) => setNewForm({ ...newForm, title: e.target.value })} placeholder="e.g. Field Visit & Distributor Follow-Up" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>

                <div className="md:col-span-2 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => setNewForm({ ...newForm, meetingType: 'individual' })} className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${newForm.meetingType === 'individual' ? 'bg-vedicana-green/20 border-vedicana-green text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                    <User size={14} /> Individual (1-on-1)
                  </button>
                  <button type="button" onClick={() => setNewForm({ ...newForm, meetingType: 'team' })} className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${newForm.meetingType === 'team' ? 'bg-vedicana-green/20 border-vedicana-green text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                    <Users size={14} /> Team Meeting
                  </button>
                </div>

                <div className="md:col-span-2 bg-slate-900/70 border border-slate-800 rounded-lg px-3.5 py-2 flex flex-wrap justify-between items-center gap-2 text-xs">
                  <span className="text-slate-400">ASSIGNED BY: <strong className="text-white">{currentUser?.name || newForm.assignedTo || 'Admin'}</strong></span>
                  <span className="text-emerald-400 font-mono text-[11px]">{currentUser?.email || newForm.assignedToEmail}</span>
                </div>

                <div className="md:col-span-2 space-y-1.5 bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                  <label className="text-xs font-bold text-vedicana-gold uppercase">Select Participants / Team Members (Individual or All)</label>
                  <TeamMemberMultiSelect members={teamMembers} selectedIds={selectedTeamIds} onChange={handleTeamSelectCreate} placeholder="Search & tick team members..." />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Name of Person (Assigned To) *</label>
                  <input required value={newForm.assignedTo} onChange={(e) => setNewForm({ ...newForm, assignedTo: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Assignee Email</label>
                  <input type="text" value={newForm.assignedToEmail} onChange={(e) => setNewForm({ ...newForm, assignedToEmail: e.target.value })} placeholder="email@domain.com" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting With *</label>
                  <input required value={newForm.meetingWith} onChange={(e) => setNewForm({ ...newForm, meetingWith: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Participant Email(s)</label>
                  <input value={newForm.meetingWithEmail} onChange={(e) => setNewForm({ ...newForm, meetingWithEmail: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Assigned Date *</label>
                  <input required type="date" value={newForm.meetingDate} onChange={(e) => setNewForm({ ...newForm, meetingDate: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase">Meeting Time *</label>
                  <input required type="time" value={newForm.meetingTime} onChange={(e) => setNewForm({ ...newForm, meetingTime: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>

                <div className="md:col-span-2 space-y-2 bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-vedicana-gold uppercase">Tasks Assigned (1, 2, 3...)</label>
                    <button type="button" onClick={() => setNewForm({ ...newForm, taskItems: [...newForm.taskItems, { title: '', followUpDate: newForm.meetingDate, frequency: '' }] })} className="text-[11px] text-emerald-400 hover:underline font-semibold cursor-pointer">+ Add Task Row</button>
                  </div>
                  <div className="space-y-2">
                    {newForm.taskItems.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <span className="sm:col-span-1 text-xs font-mono text-slate-400">{idx + 1}.</span>
                        <input value={item.title} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].title = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} placeholder="Task description..." className="sm:col-span-5 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white" />
                        <input type="date" value={item.followUpDate} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].followUpDate = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} className="sm:col-span-3 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                        <select value={item.frequency} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].frequency = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white">
                          <option value="">Once</option>
                          <option value="Daily">Daily</option>
                          <option value="Weekly">Weekly</option>
                        </select>
                        {newForm.taskItems.length > 1 && (
                          <button type="button" onClick={() => setNewForm({ ...newForm, taskItems: newForm.taskItems.filter((_, i) => i !== idx) })} className="sm:col-span-1 text-red-400 cursor-pointer flex justify-center"><Trash2 size={13} /></button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2 space-y-2 bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <label className="text-xs font-bold text-slate-300 uppercase">Google Meet Link (Saved Default)</label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveDefaultMeetLink}
                        disabled={savingDefaultLink}
                        className="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-emerald-300 text-[11px] font-bold px-2.5 py-1 rounded cursor-pointer"
                      >
                        {savingDefaultLink ? 'Saving...' : savedLinkNotice ? '✓ Saved Default' : 'Save as Default'}
                      </button>
                      <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="bg-vedicana-green hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1"><Video size={12} /> Create Instant Google Meet</a>
                    </div>
                  </div>
                  <input value={newForm.meetLink} onChange={(e) => setNewForm({ ...newForm, meetLink: e.target.value })} placeholder="https://meet.google.com/..." className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono" />
                </div>

                <div className="md:col-span-2 flex items-center gap-2">
                  <input id="ws-send-invite" type="checkbox" checked={newForm.sendInvite} onChange={(e) => setNewForm({ ...newForm, sendInvite: e.target.checked })} className="rounded border-slate-600 bg-slate-900 text-vedicana-green" />
                  <label htmlFor="ws-send-invite" className="text-xs text-slate-300 cursor-pointer">Forward Google Meet link &amp; assigned tasks via Email immediately</label>
                </div>
              </div>

              {createError && (
                <div className="bg-red-950/60 border border-red-800/80 text-red-200 px-3 py-2 rounded-lg text-xs">
                  {createError}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingNew} className="bg-vedicana-green hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer">{savingNew ? 'Saving...' : 'Save Meeting & Tasks'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE / FORWARD MODAL */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-lg p-4 sm:p-6 space-y-4 shadow-2xl my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-serif font-bold text-white">Reschedule &amp; Forward Meet Link</h3>
              <button onClick={() => setRescheduleTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleRescheduleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-[11px] font-bold text-slate-400 uppercase">New Date</label><input type="date" required value={rescheduleForm.meetingDate} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingDate: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" /></div>
                <div><label className="text-[11px] font-bold text-slate-400 uppercase">New Time</label><input type="time" required value={rescheduleForm.meetingTime} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingTime: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" /></div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase">Google Meet Link</label>
                <input value={rescheduleForm.meetLink} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetLink: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono mt-1" />
              </div>
              {teamMembers.length > 0 && (
                <div><label className="text-[11px] font-bold text-slate-400 uppercase">Forward to Team Members</label><TeamMemberMultiSelect members={teamMembers} selectedIds={rescheduleTeamIds} onChange={handleTeamSelectReschedule} /></div>
              )}
              <div><label className="text-[11px] font-bold text-slate-400 uppercase">Extra Emails</label><input value={rescheduleForm.extraEmails} onChange={(e) => setRescheduleForm({ ...rescheduleForm, extraEmails: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" /></div>
              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button type="button" onClick={() => setRescheduleTarget(null)} className="px-3.5 py-2 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingReschedule} className="bg-vedicana-green text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"><Send size={13} /> {savingReschedule ? 'Saving...' : 'Save & Forward'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INDIVIDUAL TASK ITEM UPDATE MODAL */}
      {taskUpdateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-xl p-4 sm:p-6 space-y-4 shadow-2xl my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-vedicana-gold">Task Flow Update</span>
                <h3 className="text-base font-serif font-bold text-white">{taskUpdateTarget.task.title}</h3>
              </div>
              <button onClick={() => setTaskUpdateTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleTaskUpdateSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { key: 'scheduled', label: 'Scheduled' },
                  { key: 'continuing', label: 'Continuing' },
                  { key: 'postponed', label: 'Postponed' },
                  { key: 'closed', label: 'Complete & Closed' },
                ].map((opt) => (
                  <button key={opt.key} type="button" onClick={() => setTaskUpdateForm({ ...taskUpdateForm, status: opt.key })} className={`py-2 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${taskUpdateForm.status === opt.key ? 'bg-vedicana-green/20 border-vedicana-green text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>{opt.label}</button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label className="text-[10px] font-bold text-slate-400 uppercase">Follow Up Dt</label><input type="date" value={taskUpdateForm.followUpDate} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, followUpDate: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1" /></div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Frequency</label>
                  <select value={taskUpdateForm.frequency} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, frequency: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1">
                    <option value="">Once</option>
                    <option value="Daily">Daily</option>
                    <option value="Weekly">Weekly</option>
                  </select>
                </div>
                <div><label className="text-[10px] font-bold text-amber-400 uppercase">Next Dt</label><input type="date" value={taskUpdateForm.nextDate} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, nextDate: e.target.value })} className="w-full bg-slate-900 border border-amber-700/60 rounded-lg px-2.5 py-1.5 text-xs text-white mt-1" /></div>
              </div>
              <textarea rows={3} value={taskUpdateForm.discussion} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, discussion: e.target.value })} placeholder="Discussion / Accomplishment Note..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              <div className="flex flex-wrap gap-2">
                {MARK_TO_OPTIONS.map((opt) => (
                  <button key={opt} type="button" onClick={() => toggleMarkTo(taskUpdateForm.markedTo, (val) => setTaskUpdateForm({ ...taskUpdateForm, markedTo: val }), opt)} className={`text-xs px-3 py-1 rounded-full border cursor-pointer ${taskUpdateForm.markedTo.includes(opt) ? 'bg-vedicana-green/20 border-vedicana-green text-emerald-300 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>{opt}</button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input id="ws-task-email" type="checkbox" checked={taskUpdateForm.sendEmail} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, sendEmail: e.target.checked })} />
                <label htmlFor="ws-task-email" className="text-xs text-slate-300 cursor-pointer">Email update to team</label>
              </div>
              {taskUpdateForm.sendEmail && (
                <div className="space-y-2">
                  {teamMembers.length > 0 && <TeamMemberMultiSelect members={teamMembers} selectedIds={taskUpdateNotifyIds} onChange={handleTeamSelectTaskUpdate} />}
                  <input value={taskUpdateForm.notifyEmails} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, notifyEmails: e.target.value })} placeholder="Emails..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTaskUpdateTarget(null)} className="px-4 py-2 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingTaskUpdate} className="bg-vedicana-green text-white px-5 py-2 rounded-lg text-xs font-bold uppercase cursor-pointer">{savingTaskUpdate ? 'Saving...' : 'Save Task Update'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MEETING DISCUSSION UPDATE MODAL */}
      {updateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border-0 sm:border border-slate-700 rounded-none sm:rounded-xl w-full max-w-xl min-h-screen sm:min-h-0 p-4 sm:p-6 space-y-4 shadow-2xl sm:my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-serif font-bold text-white">Update Discussion — {updateTarget.title}</h3>
              <button onClick={() => setUpdateTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleDiscussionSubmit} className="space-y-4">
              <input required value={updateForm.author} onChange={(e) => setUpdateForm({ ...updateForm, author: e.target.value })} placeholder="Updated By" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              <textarea required rows={3} value={updateForm.discussion} onChange={(e) => setUpdateForm({ ...updateForm, discussion: e.target.value })} placeholder="Discussion summary..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              <div className="flex flex-wrap gap-2">
                {MARK_TO_OPTIONS.map((opt) => (
                  <button key={opt} type="button" onClick={() => toggleMarkTo(updateForm.markedTo, (val) => setUpdateForm({ ...updateForm, markedTo: val }), opt)} className={`text-xs px-3 py-1 rounded-full border cursor-pointer ${updateForm.markedTo.includes(opt) ? 'bg-vedicana-green/20 border-vedicana-green text-emerald-300 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>{opt}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setUpdateForm({ ...updateForm, outcome: 'continue' })} className={`py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer ${updateForm.outcome === 'continue' ? 'bg-amber-950/50 border-amber-500 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>Assign Follow-Up Task</button>
                <button type="button" onClick={() => setUpdateForm({ ...updateForm, outcome: 'close' })} className={`py-2.5 px-3 rounded-lg border text-xs font-bold cursor-pointer ${updateForm.outcome === 'close' ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>Goal Achieved — Close</button>
              </div>
              {updateForm.outcome === 'continue' && (
                <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3.5 space-y-3">
                  <input required value={updateForm.nextTask} onChange={(e) => setUpdateForm({ ...updateForm, nextTask: e.target.value })} placeholder="Next Follow-Up Task *" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  <div className="grid grid-cols-3 gap-2">
                    <input value={updateForm.nextAssignee} onChange={(e) => setUpdateForm({ ...updateForm, nextAssignee: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
                    <input type="date" value={updateForm.nextDate} onChange={(e) => setUpdateForm({ ...updateForm, nextDate: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
                    <input type="time" value={updateForm.nextTime} onChange={(e) => setUpdateForm({ ...updateForm, nextTime: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white" />
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input id="ws-upd-email" type="checkbox" checked={updateForm.sendEmail} onChange={(e) => setUpdateForm({ ...updateForm, sendEmail: e.target.checked })} />
                <label htmlFor="ws-upd-email" className="text-xs text-slate-300 cursor-pointer">Email update to team</label>
              </div>
              {updateForm.sendEmail && (
                <div className="space-y-2">
                  {teamMembers.length > 0 && <TeamMemberMultiSelect members={teamMembers} selectedIds={updateNotifyIds} onChange={handleTeamSelectUpdate} />}
                  <input value={updateForm.notifyEmails} onChange={(e) => setUpdateForm({ ...updateForm, notifyEmails: e.target.value })} placeholder="Emails..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUpdateTarget(null)} className="px-4 py-2 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingUpdate} className="bg-vedicana-green text-white px-5 py-2 rounded-lg text-xs font-bold uppercase cursor-pointer">{savingUpdate ? 'Saving...' : 'Save Discussion Update'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MEETING NOTES, VOICE TRANSCRIPT & ACTION ITEMS MODAL */}
      {notesTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border-0 sm:border border-slate-700 rounded-none sm:rounded-xl w-full max-w-2xl min-h-screen sm:min-h-0 p-4 sm:p-5 space-y-3.5 shadow-2xl sm:my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Built-In Meeting Notes &amp; Action Extractor</span>
                <h3 className="text-sm sm:text-base font-serif font-bold text-white">{notesTarget.title}</h3>
              </div>
              <button onClick={() => { stopVoiceCapture(); setNotesTarget(null); }} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>

            <form onSubmit={handleSaveNotes} className="space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase">Dictate or Paste Meeting Notes / Transcript</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleVoiceCapture}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer ${isListening ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-600'}`}
                  >
                    {isListening ? <><MicOff size={12} /> Stop Mic</> : <><Mic size={12} /> Start Live Mic</>}
                  </button>
                  <button
                    type="button"
                    onClick={handleExtractNotes}
                    disabled={extractingNotes}
                    className="bg-vedicana-gold hover:bg-amber-400 text-slate-950 text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles size={12} /> {extractingNotes ? 'Extracting...' : 'Extract Summary & Tasks'}
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                value={notesRaw}
                onChange={(e) => setNotesRaw(e.target.value)}
                placeholder="Click 'Start Live Mic' during your Google Meet or paste notes/action items here (e.g. '- Follow up with CME visited Drs', '- Review collection by Friday')..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              />

              {(notesSummary || notesActionItems.length > 0) && (
                <div className="space-y-2.5 bg-slate-900/60 border border-slate-800 rounded-lg p-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Meeting Summary</label>
                    <textarea
                      rows={2}
                      value={notesSummary}
                      onChange={(e) => setNotesSummary(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200 mt-1"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-vedicana-gold uppercase">Extracted Action Items ({notesActionItems.filter((t) => t.selected !== false).length} selected)</label>
                      <button
                        type="button"
                        onClick={() => setNotesActionItems([...notesActionItems, { selected: true, title: '', followUpDate: notesTarget.meetingDate || todayStr, frequency: '' }])}
                        className="text-[11px] text-emerald-400 hover:underline font-semibold cursor-pointer"
                      >
                        + Add Row
                      </button>
                    </div>
                    {notesActionItems.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="checkbox"
                          checked={item.selected !== false}
                          onChange={(e) => {
                            const u = [...notesActionItems];
                            u[idx].selected = e.target.checked;
                            setNotesActionItems(u);
                          }}
                          className="col-span-1"
                        />
                        <input
                          value={item.title}
                          onChange={(e) => {
                            const u = [...notesActionItems];
                            u[idx].title = e.target.value;
                            setNotesActionItems(u);
                          }}
                          placeholder="Action item..."
                          className="col-span-6 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                        />
                        <input
                          type="date"
                          value={item.followUpDate || ''}
                          onChange={(e) => {
                            const u = [...notesActionItems];
                            u[idx].followUpDate = e.target.value;
                            setNotesActionItems(u);
                          }}
                          className="col-span-3 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
                        />
                        <input
                          value={item.frequency || ''}
                          onChange={(e) => {
                            const u = [...notesActionItems];
                            u[idx].frequency = e.target.value;
                            setNotesActionItems(u);
                          }}
                          placeholder="Weekly"
                          className="col-span-2 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <input id="ws-notes-email" type="checkbox" checked={notesSendEmail} onChange={(e) => setNotesSendEmail(e.target.checked)} />
                <label htmlFor="ws-notes-email" className="text-xs text-slate-300 cursor-pointer">Email summary &amp; added tasks to meeting participants</label>
              </div>

              {notesError && (
                <div className="bg-red-950/60 border border-red-800/80 text-red-200 px-3 py-2 rounded-lg text-xs">
                  {notesError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button type="button" onClick={() => { stopVoiceCapture(); setNotesTarget(null); }} className="px-3.5 py-1.5 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingNotes} className="bg-vedicana-green hover:bg-emerald-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer">
                  {savingNotes ? 'Saving...' : 'Save Notes & Add Tasks'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
