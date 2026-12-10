import { NextResponse } from 'next/server';
import models from '../../../../../models/index.js';
import { getWorkspaceUser } from '../../../../../lib/workspaceAuth.js';
import { sendMeetingNotification } from '../../../../../lib/meetingEmail.js';

const { MeetingTask } = models;

function serializeMeeting(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const markedTo = (() => { try { return JSON.parse(plain.markedTo || '[]'); } catch { return []; } })();
  const updatesLog = (() => { try { return JSON.parse(plain.updatesLog || '[]'); } catch { return []; } })();
  let taskItems = (() => { try { return JSON.parse(plain.taskItems || '[]'); } catch { return []; } })();

  if (!Array.isArray(taskItems) || taskItems.length === 0) {
    taskItems = [
      {
        id: `task-${plain.id}-1`,
        title: plain.agenda || plain.title,
        followUpDate: plain.meetingDate,
        frequency: '',
        status: plain.status === 'closed' ? 'closed' : plain.status === 'follow_up' ? 'continuing' : 'scheduled',
        nextDate: '',
        discussion: '',
        markedTo,
        updatedAt: plain.updatedAt,
      },
    ];
  }

  return { ...plain, markedTo, updatesLog, taskItems };
}

export async function PUT(request, { params }) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await MeetingTask.sync({ alter: true });
    const { id } = await params;
    const meeting = await MeetingTask.findByPk(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting task not found' }, { status: 404 });
    }

    const body = await request.json();
    const serialized = serializeMeeting(meeting);
    const currentLogs = serialized.updatesLog;
    const currentTasks = serialized.taskItems;
    let emailResult = { sent: false };

    if (body.action === 'reschedule' || body.action === 'forward') {
      const nextDate = body.meetingDate ?? meeting.meetingDate;
      const nextTime = body.meetingTime ?? meeting.meetingTime;
      const nextLink = body.meetLink !== undefined ? body.meetLink.trim() : meeting.meetLink;
      const nextWithEmail = body.meetingWithEmail !== undefined ? body.meetingWithEmail.trim() : meeting.meetingWithEmail;
      const nextAssigneeEmail = body.assignedToEmail !== undefined ? body.assignedToEmail.trim() : meeting.assignedToEmail;

      const logEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: user.name || 'User',
        actionType: body.action === 'forward' ? 'forwarded' : 'rescheduled',
        discussion:
          body.action === 'forward'
            ? `Meeting invite forwarded for ${nextDate} at ${nextTime}.`
            : `Meeting rescheduled to ${nextDate} at ${nextTime}.`,
        markedTo: serialized.markedTo,
        meetingDate: nextDate,
        meetingTime: nextTime,
        meetLink: nextLink,
      };

      await meeting.update({
        meetingDate: nextDate,
        meetingTime: nextTime,
        meetLink: nextLink,
        meetingWithEmail: nextWithEmail,
        assignedToEmail: nextAssigneeEmail,
        updatesLog: JSON.stringify([logEntry, ...currentLogs]),
      });

      if (body.sendInvite || body.action === 'forward') {
        try {
          emailResult = await sendMeetingNotification({
            toEmails: [nextAssigneeEmail, nextWithEmail, body.extraEmails || ''],
            subject: `${body.action === 'forward' ? 'Meeting Invite' : 'Rescheduled Meeting'}: ${meeting.title} (${nextDate} at ${nextTime})`,
            htmlBody: `
              <p><strong>Meeting:</strong> ${meeting.title}</p>
              <p><strong>Assigned To:</strong> ${meeting.assignedTo}</p>
              <p><strong>Meeting With:</strong> ${meeting.meetingWith}</p>
              <p><strong>Updated Date &amp; Time:</strong> ${nextDate} at ${nextTime}</p>
              ${nextLink ? `<p><strong>Google Meet Link:</strong> <a href="${nextLink}">${nextLink}</a></p>` : ''}
            `,
          });
        } catch (mailErr) {}
      }

      return NextResponse.json({ meeting: serializeMeeting(meeting), emailResult });
    }

    if (body.action === 'add_task_item') {
      if (user.role !== 'admin') {
        return NextResponse.json({ error: 'Only Admin can add new tasks.' }, { status: 403 });
      }
      const { title, followUpDate, frequency = '', status = 'scheduled', nextDate = '' } = body;
      if (!title?.trim()) {
        return NextResponse.json({ error: 'Task title is required' }, { status: 400 });
      }
      const newTask = {
        id: `task-${Date.now()}`,
        title: title.trim(),
        followUpDate: followUpDate || meeting.meetingDate,
        frequency: frequency.trim(),
        status,
        nextDate,
        discussion: '',
        markedTo: serialized.markedTo,
        updatedAt: new Date().toISOString(),
      };
      await meeting.update({
        taskItems: JSON.stringify([...currentTasks, newTask]),
        status: meeting.status === 'closed' ? 'follow_up' : meeting.status,
      });
      return NextResponse.json({ meeting: serializeMeeting(meeting) });
    }

    if (body.action === 'update_task_item') {
      const { taskId, status, followUpDate, frequency, nextDate, discussion, markedTo, author, sendEmail, notifyEmails } = body;
      const authorName = (author || user.name || meeting.assignedTo || 'Admin').trim();
      const nowIso = new Date().toISOString();
      const updatedTasks = currentTasks.map((t) => {
        if (t.id !== taskId) return t;
        const existingHistory = Array.isArray(t.history)
          ? [...t.history]
          : (t.discussion
              ? [{
                  date: t.nextDate || t.followUpDate || meeting.meetingDate,
                  note: t.discussion,
                  status: t.status || 'scheduled',
                  author: authorName,
                  timestamp: t.updatedAt || nowIso,
                }]
              : []);
        const cleanNote = String(discussion || '').trim();
        const nextStatus = status ?? t.status;
        const entryDate = nextDate || followUpDate || t.followUpDate || meeting.meetingDate;
        if (cleanNote || nextStatus) {
          existingHistory.push({
            date: entryDate,
            note: cleanNote || `Status set to ${nextStatus}`,
            status: nextStatus,
            author: authorName,
            timestamp: nowIso,
          });
        }
        return {
          ...t,
          status: nextStatus,
          followUpDate: followUpDate !== undefined ? followUpDate : t.followUpDate,
          frequency: frequency !== undefined ? frequency : t.frequency,
          nextDate: nextDate !== undefined ? nextDate : t.nextDate,
          discussion: cleanNote || t.discussion,
          history: existingHistory,
          markedTo: Array.isArray(markedTo) ? markedTo : t.markedTo,
          updatedAt: nowIso,
        };
      });

      const targetTask = updatedTasks.find((t) => t.id === taskId);
      const allClosed = updatedTasks.length > 0 && updatedTasks.every((t) => t.status === 'closed');
      const parentStatus = allClosed ? 'closed' : 'follow_up';

      const logEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: (author || user.name || meeting.assignedTo).trim(),
        actionType: status === 'closed' ? 'closed' : status === 'postponed' ? 'postponed' : 'update',
        discussion: `[Task: ${targetTask?.title || ''}] ${discussion || `Status set to ${status}`}${nextDate ? ` (Next Date: ${nextDate})` : ''}`,
        markedTo: Array.isArray(markedTo) ? markedTo : serialized.markedTo,
        nextDate: nextDate || '',
      };

      await meeting.update({
        taskItems: JSON.stringify(updatedTasks),
        status: parentStatus,
        closedAt: allClosed ? new Date() : null,
        updatesLog: JSON.stringify([logEntry, ...currentLogs]),
      });

      if (sendEmail && (notifyEmails || meeting.assignedToEmail)) {
        try {
          emailResult = await sendMeetingNotification({
            toEmails: [notifyEmails, meeting.assignedToEmail],
            subject: `[Task ${status === 'closed' ? 'Completed' : 'Update'}] ${meeting.title} — ${targetTask?.title || ''}`,
            htmlBody: `
              <p><strong>Updated By:</strong> ${logEntry.author}</p>
              <p><strong>Task:</strong> ${targetTask?.title || ''}</p>
              <p><strong>Status:</strong> ${status}</p>
              ${nextDate ? `<p><strong>Next Follow-Up Date:</strong> ${nextDate}</p>` : ''}
              ${discussion ? `<p><strong>Discussion Note:</strong> ${discussion}</p>` : ''}
            `,
          });
        } catch (mailErr) {}
      }

      return NextResponse.json({ meeting: serializeMeeting(meeting), emailResult });
    }

    if (body.action === 'delete_task_item') {
      if (user.role !== 'admin') {
        return NextResponse.json({ error: 'Only Admin can delete tasks.' }, { status: 403 });
      }
      const updatedTasks = currentTasks.filter((t) => t.id !== body.taskId);
      await meeting.update({ taskItems: JSON.stringify(updatedTasks) });
      return NextResponse.json({ meeting: serializeMeeting(meeting) });
    }

    if (body.action === 'add_update') {
      const {
        author = user.name || meeting.assignedTo,
        discussion,
        markedTo = [],
        outcome = 'continue',
        nextTask = '',
        nextAssignee = meeting.assignedTo,
        nextDate = meeting.meetingDate,
        nextTime = meeting.meetingTime,
        notifyEmails = '',
        sendEmail = false,
      } = body;

      if (!discussion || !discussion.trim()) {
        return NextResponse.json({ error: 'Discussion update is required.' }, { status: 400 });
      }

      const isClosing = outcome === 'close';
      const newStatus = isClosing ? 'closed' : 'follow_up';

      const logEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: author.trim(),
        actionType: isClosing ? 'closed' : 'update',
        discussion: discussion.trim(),
        markedTo: Array.isArray(markedTo) ? markedTo : [],
        nextTask: !isClosing ? nextTask.trim() : '',
        nextAssignee: !isClosing ? nextAssignee.trim() : '',
        nextDate: !isClosing ? nextDate : '',
        nextTime: !isClosing ? nextTime : '',
      };

      const updateFields = {
        status: newStatus,
        markedTo: JSON.stringify(Array.isArray(markedTo) ? markedTo : []),
        updatesLog: JSON.stringify([logEntry, ...currentLogs]),
        closedAt: isClosing ? new Date() : null,
      };

      if (!isClosing) {
        if (nextAssignee) updateFields.assignedTo = nextAssignee.trim();
        if (nextDate) updateFields.meetingDate = nextDate;
        if (nextTime) updateFields.meetingTime = nextTime;
        if (nextTask) {
          updateFields.agenda = nextTask.trim();
          updateFields.taskItems = JSON.stringify([
            ...currentTasks,
            {
              id: `task-${Date.now()}`,
              title: nextTask.trim(),
              followUpDate: nextDate,
              frequency: '',
              status: 'continuing',
              nextDate,
              discussion: discussion.trim(),
              markedTo: Array.isArray(markedTo) ? markedTo : [],
              updatedAt: new Date().toISOString(),
            },
          ]);
        }
      } else {
        updateFields.taskItems = JSON.stringify(
          currentTasks.map((t) => ({ ...t, status: 'closed', updatedAt: new Date().toISOString() }))
        );
      }

      await meeting.update(updateFields);

      if (sendEmail && (notifyEmails || meeting.assignedToEmail)) {
        try {
          emailResult = await sendMeetingNotification({
            toEmails: [notifyEmails, meeting.assignedToEmail],
            subject: `[${isClosing ? 'Goal Achieved / Closed' : 'Meeting Update'}] ${meeting.title}`,
            htmlBody: `
              <p><strong>Updated By:</strong> ${author}</p>
              <p><strong>Marked To:</strong> ${(Array.isArray(markedTo) ? markedTo : []).join(', ') || 'Team'}</p>
              <p><strong>Discussion Summary:</strong><br/>${discussion.replace(/\n/g, '<br/>')}</p>
            `,
          });
        } catch (mailErr) {}
      }

      return NextResponse.json({ meeting: serializeMeeting(meeting), emailResult });
    }

    if (body.action === 'reopen') {
      if (user.role !== 'admin') {
        return NextResponse.json({ error: 'Only Admin can reopen closed tasks.' }, { status: 403 });
      }
      const logEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: user.name || 'Admin',
        actionType: 'reopened',
        discussion: 'Task reopened for further follow-up.',
        markedTo: ['Admin'],
      };
      await meeting.update({
        status: 'follow_up',
        closedAt: null,
        updatesLog: JSON.stringify([logEntry, ...currentLogs]),
      });
      return NextResponse.json({ meeting: serializeMeeting(meeting) });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('[API Workspace Meeting PUT] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update meeting' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Only Admin can delete meeting records.' }, { status: 403 });
    }
    await MeetingTask.sync();
    const { id } = await params;
    const deleted = await MeetingTask.destroy({ where: { id } });
    if (!deleted) {
      return NextResponse.json({ error: 'Meeting task not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API Workspace Meeting DELETE] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete meeting' }, { status: 500 });
  }
}
