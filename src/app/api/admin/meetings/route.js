import { NextResponse } from 'next/server';
import models from '../../../../models/index.js';
import { sendMeetingNotification } from '../../../../lib/meetingEmail.js';

const { MeetingTask } = models;

let synced = false;
async function ensureTable() {
  if (!synced) {
    await MeetingTask.sync();
    synced = true;
  }
}

function serializeMeeting(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  return {
    ...plain,
    markedTo: (() => { try { return JSON.parse(plain.markedTo || '[]'); } catch { return []; } })(),
    updatesLog: (() => { try { return JSON.parse(plain.updatesLog || '[]'); } catch { return []; } })(),
  };
}

export async function GET() {
  try {
    await ensureTable();
    const items = await MeetingTask.findAll({
      order: [['meetingDate', 'DESC'], ['meetingTime', 'DESC'], ['createdAt', 'DESC']],
    });
    return NextResponse.json({ meetings: items.map(serializeMeeting) });
  } catch (error) {
    console.error('[API Admin Meetings GET] Error:', error);
    return NextResponse.json({ error: 'Failed to load meetings' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await ensureTable();
    const body = await request.json();
    const {
      title,
      meetingType = 'individual',
      assignedTo,
      assignedToEmail = '',
      meetingWith,
      meetingWithEmail = '',
      meetingDate,
      meetingTime,
      meetLink = '',
      agenda = '',
      markedTo = ['Admin'],
      sendInvite = false,
    } = body;

    if (!title || !assignedTo || !meetingWith || !meetingDate || !meetingTime) {
      return NextResponse.json(
        { error: 'Title, Assigned To, Meeting With, Date, and Time are required.' },
        { status: 400 }
      );
    }

    const initialLog = [
      {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: 'Admin / Coordinator',
        actionType: 'scheduled',
        discussion: agenda || `Meeting scheduled between ${assignedTo} and ${meetingWith}.`,
        markedTo: Array.isArray(markedTo) ? markedTo : [],
        meetingDate,
        meetingTime,
        meetLink,
      },
    ];

    const created = await MeetingTask.create({
      title: title.trim(),
      meetingType,
      assignedTo: assignedTo.trim(),
      assignedToEmail: assignedToEmail.trim(),
      meetingWith: meetingWith.trim(),
      meetingWithEmail: meetingWithEmail.trim(),
      meetingDate,
      meetingTime,
      meetLink: meetLink.trim(),
      agenda: agenda.trim(),
      status: 'scheduled',
      markedTo: JSON.stringify(Array.isArray(markedTo) ? markedTo : []),
      updatesLog: JSON.stringify(initialLog),
    });

    let emailResult = { sent: false };
    if (sendInvite) {
      try {
        emailResult = await sendMeetingNotification({
          toEmails: [assignedToEmail, meetingWithEmail],
          subject: `Meeting Scheduled: ${title} (${meetingDate} at ${meetingTime})`,
          htmlBody: `
            <p><strong>Meeting:</strong> ${title}</p>
            <p><strong>Type:</strong> ${meetingType === 'team' ? 'Team Meeting' : 'Individual (1-on-1)'}</p>
            <p><strong>Assigned To:</strong> ${assignedTo}</p>
            <p><strong>Meeting With:</strong> ${meetingWith}</p>
            <p><strong>Date &amp; Time:</strong> ${meetingDate} at ${meetingTime}</p>
            ${meetLink ? `<p><strong>Google Meet Link:</strong> <a href="${meetLink}">${meetLink}</a></p>` : ''}
            ${agenda ? `<p><strong>Agenda / Task:</strong> ${agenda}</p>` : ''}
          `,
        });
      } catch (mailErr) {
        console.error('[API Admin Meetings POST] Email error:', mailErr);
      }
    }

    return NextResponse.json({ meeting: serializeMeeting(created), emailResult }, { status: 201 });
  } catch (error) {
    console.error('[API Admin Meetings POST] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create meeting' }, { status: 500 });
  }
}
