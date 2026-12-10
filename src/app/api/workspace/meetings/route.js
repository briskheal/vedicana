import { NextResponse } from 'next/server';
import models from '../../../../models/index.js';
import { getWorkspaceUser } from '../../../../lib/workspaceAuth.js';
import { sendMeetingNotification } from '../../../../lib/meetingEmail.js';

const { MeetingTask } = models;

let synced = false;
async function ensureTable() {
  if (!synced) {
    await MeetingTask.sync({ alter: true }).catch((err) => {
      console.error('[Vedicana MeetingTask sync warning]', err.message);
    });
    if (MeetingTask.sequelize && MeetingTask.sequelize.getDialect() === 'postgres') {
      const rawTbl = MeetingTask.getTableName();
      const tbl = typeof rawTbl === 'object'
        ? `"${rawTbl.schema || 'public'}"."${rawTbl.tableName}"`
        : `"${rawTbl}"`;
      for (const col of ['title', 'assignedTo', 'assignedToEmail', 'meetingWith', 'meetingWithEmail', 'meetLink']) {
        try {
          await MeetingTask.sequelize.query(
            `ALTER TABLE ${tbl} ALTER COLUMN "${col}" TYPE TEXT USING "${col}"::text;`
          );
        } catch (err) {
          console.error(`[Vedicana ALTER COLUMN ${tbl}.${col}]`, err.message);
        }
      }
    }
    synced = true;
  }
}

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

function userMatchesMeeting(user, m) {
  const email = (user.email || '').toLowerCase().trim();
  const name = (user.name || '').toLowerCase().trim();
  const inEmails =
    (m.assignedToEmail && m.assignedToEmail.toLowerCase().includes(email)) ||
    (m.meetingWithEmail && m.meetingWithEmail.toLowerCase().includes(email));
  const inNames =
    name &&
    ((m.assignedTo && m.assignedTo.toLowerCase().includes(name)) ||
      (m.meetingWith && m.meetingWith.toLowerCase().includes(name)));
  return Boolean(inEmails || inNames);
}

export async function GET(request) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureTable();
    const items = await MeetingTask.findAll({
      order: [['meetingDate', 'DESC'], ['meetingTime', 'DESC'], ['createdAt', 'DESC']],
    });

    const allSerialized = items.map(serializeMeeting);
    const meetings =
      user.role === 'admin'
        ? allSerialized
        : allSerialized.filter((m) => userMatchesMeeting(user, m));

    return NextResponse.json({ meetings });
  } catch (error) {
    console.error('[API Workspace Meetings GET] Error:', error);
    return NextResponse.json({ error: 'Failed to load meetings' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'admin') {
      return NextResponse.json({ error: 'Only Admin can schedule new assignments.' }, { status: 403 });
    }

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
      taskItems = [],
      sendInvite = false,
    } = body;

    if (!title || !assignedTo || !meetingWith || !meetingDate || !meetingTime) {
      return NextResponse.json(
        { error: 'Title, Assigned To, Meeting With, Date, and Time are required.' },
        { status: 400 }
      );
    }

    const normalizedTasks =
      Array.isArray(taskItems) && taskItems.length > 0
        ? taskItems
            .filter((t) => t.title && t.title.trim())
            .map((t, idx) => ({
              id: t.id || `task-${Date.now()}-${idx + 1}`,
              title: t.title.trim(),
              followUpDate: t.followUpDate || meetingDate,
              frequency: (t.frequency || '').trim(),
              status: t.status || 'scheduled',
              nextDate: t.nextDate || '',
              discussion: t.discussion || '',
              markedTo: Array.isArray(markedTo) ? markedTo : [],
              updatedAt: new Date().toISOString(),
            }))
        : [
            {
              id: `task-${Date.now()}-1`,
              title: (agenda || title).trim(),
              followUpDate: meetingDate,
              frequency: '',
              status: 'scheduled',
              nextDate: '',
              discussion: '',
              markedTo: Array.isArray(markedTo) ? markedTo : [],
              updatedAt: new Date().toISOString(),
            },
          ];

    const initialLog = [
      {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: user.name || 'Admin',
        actionType: 'scheduled',
        discussion: agenda || `Meeting & ${normalizedTasks.length} task(s) assigned to ${assignedTo} (with ${meetingWith}).`,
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
      taskItems: JSON.stringify(normalizedTasks),
    });

    let emailResult = { sent: false };
    if (sendInvite) {
      try {
        emailResult = await sendMeetingNotification({
          toEmails: [assignedToEmail, meetingWithEmail],
          subject: `Meeting & Tasks Assigned: ${title} (${meetingDate} at ${meetingTime})`,
          htmlBody: `
            <p><strong>Meeting / Assignment:</strong> ${title}</p>
            <p><strong>Type:</strong> ${meetingType === 'team' ? 'Team Meeting' : 'Individual (1-on-1)'}</p>
            <p><strong>Assigned To:</strong> ${assignedTo}</p>
            <p><strong>Meeting With:</strong> ${meetingWith}</p>
            <p><strong>Date &amp; Time:</strong> ${meetingDate} at ${meetingTime}</p>
            ${meetLink ? `<p><strong>Google Meet Link:</strong> <a href="${meetLink}">${meetLink}</a></p>` : ''}
            <p><strong>Tasks Assigned:</strong></p>
            <ol>${normalizedTasks.map((t) => `<li>${t.title} (Follow-Up: ${t.frequency || t.followUpDate})</li>`).join('')}</ol>
            <p>Track &amp; update at: <a href="https://vedicana.com/workspace">vedicana.com/workspace</a></p>
          `,
        });
      } catch (mailErr) {
        console.error('[API Workspace Meetings POST] Email error:', mailErr);
      }
    }

    return NextResponse.json({ meeting: serializeMeeting(created), emailResult }, { status: 201 });
  } catch (error) {
    console.error('[API Workspace Meetings POST] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create meeting' }, { status: 500 });
  }
}
