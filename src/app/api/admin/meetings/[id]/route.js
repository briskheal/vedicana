import { NextResponse } from 'next/server';
import models from '../../../../../models/index.js';
import { sendMeetingNotification } from '../../../../../lib/meetingEmail.js';

const { MeetingTask } = models;

function serializeMeeting(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  return {
    ...plain,
    markedTo: (() => { try { return JSON.parse(plain.markedTo || '[]'); } catch { return []; } })(),
    updatesLog: (() => { try { return JSON.parse(plain.updatesLog || '[]'); } catch { return []; } })(),
  };
}

export async function PUT(request, { params }) {
  try {
    await MeetingTask.sync();
    const { id } = await params;
    const meeting = await MeetingTask.findByPk(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting task not found' }, { status: 404 });
    }

    const body = await request.json();
    const currentLogs = (() => {
      try { return JSON.parse(meeting.updatesLog || '[]'); } catch { return []; }
    })();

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
        author: 'Admin / Coordinator',
        actionType: body.action === 'forward' ? 'forwarded' : 'rescheduled',
        discussion:
          body.action === 'forward'
            ? `Meeting invite forwarded for ${nextDate} at ${nextTime}.`
            : `Meeting rescheduled to ${nextDate} at ${nextTime}.`,
        markedTo: (() => { try { return JSON.parse(meeting.markedTo || '[]'); } catch { return []; } })(),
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
              <p><strong>Type:</strong> ${meeting.meetingType === 'team' ? 'Team Meeting' : 'Individual (1-on-1)'}</p>
              <p><strong>Assigned To:</strong> ${meeting.assignedTo}</p>
              <p><strong>Meeting With:</strong> ${meeting.meetingWith}</p>
              <p><strong>Updated Date &amp; Time:</strong> ${nextDate} at ${nextTime}</p>
              ${nextLink ? `<p><strong>Google Meet Link:</strong> <a href="${nextLink}">${nextLink}</a></p>` : ''}
              ${meeting.agenda ? `<p><strong>Agenda / Task:</strong> ${meeting.agenda}</p>` : ''}
            `,
          });
        } catch (mailErr) {
          console.error('[API Admin Meeting PUT] Email error:', mailErr);
        }
      }

      return NextResponse.json({ meeting: serializeMeeting(meeting), emailResult });
    }

    if (body.action === 'add_update') {
      const {
        author = meeting.assignedTo,
        discussion,
        markedTo = [],
        outcome = 'continue', // 'continue' | 'close'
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
        if (nextTask) updateFields.agenda = nextTask.trim();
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
              ${
                isClosing
                  ? `<p style="color:#006d39;font-weight:bold;">Status: Goal Achieved — Task Closed</p>`
                  : `<p><strong>Next Follow-Up Task:</strong> ${nextTask || 'Continued'}</p>
                     <p><strong>Assigned To:</strong> ${nextAssignee} (${nextDate} at ${nextTime})</p>`
              }
            `,
          });
        } catch (mailErr) {
          console.error('[API Admin Meeting Update] Email error:', mailErr);
        }
      }

      return NextResponse.json({ meeting: serializeMeeting(meeting), emailResult });
    }

    if (body.action === 'reopen') {
      const logEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: 'Admin',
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
    console.error('[API Admin Meeting PUT] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update meeting' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    await MeetingTask.sync();
    const { id } = await params;
    const deleted = await MeetingTask.destroy({ where: { id } });
    if (!deleted) {
      return NextResponse.json({ error: 'Meeting task not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API Admin Meeting DELETE] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete meeting' }, { status: 500 });
  }
}
