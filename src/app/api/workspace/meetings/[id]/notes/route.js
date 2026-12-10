import { NextResponse } from 'next/server';
import models from '../../../../../../models/index.js';
import { getWorkspaceUser } from '../../../../../../lib/workspaceAuth.js';
import { sendMeetingNotification } from '../../../../../../lib/meetingEmail.js';

const { MeetingTask } = models;

function serializeMeeting(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const markedTo = (() => { try { return JSON.parse(plain.markedTo || '[]'); } catch { return []; } })();
  const updatesLog = (() => { try { return JSON.parse(plain.updatesLog || '[]'); } catch { return []; } })();
  const taskItems = (() => { try { return JSON.parse(plain.taskItems || '[]'); } catch { return []; } })();
  return { ...plain, markedTo, updatesLog, taskItems };
}

function extractMeetingNotesLocally(rawNotes, defaultDate) {
  const lines = String(rawNotes || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const actionPrefixes = /^(?:[-*•]|\d+[.)]|todo:|action:|action item:|task:|follow[\s-]?up:|next:)\s*/i;
  const actionVerbHint = /\b(follow[\s-]?up|review|collect|collection|send|prepare|share|check|call|visit|schedule|complete|update|submit|verify|create|finalize)\b/i;

  const actionItems = [];
  const summaryLines = [];
  const seen = new Set();

  for (const line of lines) {
    const isExplicitAction = actionPrefixes.test(line);
    const cleaned = line.replace(actionPrefixes, '').trim();
    if (!cleaned) continue;

    if (isExplicitAction || (cleaned.length <= 140 && actionVerbHint.test(cleaned))) {
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        actionItems.push({
          selected: true,
          title: cleaned,
          followUpDate: defaultDate,
          frequency: /\bweekly\b/i.test(cleaned) ? 'Weekly' : /\bdaily\b/i.test(cleaned) ? 'Daily' : '',
        });
      }
    } else {
      summaryLines.push(cleaned);
    }
  }

  if (actionItems.length === 0 && lines.length > 0) {
    for (const line of lines.slice(0, 5)) {
      const cleaned = line.replace(actionPrefixes, '').trim();
      if (cleaned) {
        actionItems.push({
          selected: true,
          title: cleaned,
          followUpDate: defaultDate,
          frequency: '',
        });
      }
    }
  }

  const summary =
    summaryLines.length > 0
      ? summaryLines.slice(0, 6).join('\n')
      : `Captured ${lines.length} note(s) and extracted ${actionItems.length} action item(s).`;

  return { summary, actionItems, engine: 'local' };
}

async function extractWithGeminiIfConfigured(rawNotes, meetingTitle, defaultDate) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = `You are a concise meeting assistant. Given these meeting notes/transcript for "${meetingTitle}", return valid JSON only with shape:
{"summary":"2-4 bullet points summarizing key discussion and decisions","actionItems":[{"title":"clear short action item","followUpDate":"${defaultDate}","frequency":""}]}
Notes:
${rawNotes}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    const items = Array.isArray(parsed.actionItems)
      ? parsed.actionItems
          .filter((t) => t && t.title)
          .map((t) => ({
            selected: true,
            title: String(t.title).trim(),
            followUpDate: t.followUpDate || defaultDate,
            frequency: String(t.frequency || '').trim(),
          }))
      : [];

    return {
      summary: String(parsed.summary || '').trim(),
      actionItems: items,
      engine: 'gemini',
    };
  } catch {
    return null;
  }
}

export async function POST(request, { params }) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await MeetingTask.sync({ alter: true });
    const { id } = await params;
    const meeting = await MeetingTask.findByPk(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    const body = await request.json();
    const defaultDate = meeting.meetingDate || new Date().toISOString().split('T')[0];

    if (body.mode === 'extract') {
      const rawNotes = String(body.rawNotes || '').trim();
      if (!rawNotes) {
        return NextResponse.json({ error: 'Please paste or dictate meeting notes first.' }, { status: 400 });
      }
      const aiResult = await extractWithGeminiIfConfigured(rawNotes, meeting.title, defaultDate);
      const result = aiResult || extractMeetingNotesLocally(rawNotes, defaultDate);
      return NextResponse.json(result);
    }

    // mode === 'save'
    const rawNotes = String(body.rawNotes || '').trim();
    const summary = String(body.summary || '').trim();
    const incomingItems = Array.isArray(body.actionItems) ? body.actionItems : [];
    const markedTo = Array.isArray(body.markedTo) && body.markedTo.length > 0 ? body.markedTo : ['Manager', 'Admin'];

    if (!rawNotes && !summary && incomingItems.length === 0) {
      return NextResponse.json({ error: 'Nothing to save. Add notes or action items first.' }, { status: 400 });
    }

    const serialized = serializeMeeting(meeting);
    const selectedNewTasks = incomingItems
      .filter((t) => t && t.selected !== false && String(t.title || '').trim())
      .map((t, idx) => ({
        id: `task-${Date.now()}-${idx + 1}`,
        title: String(t.title).trim(),
        followUpDate: t.followUpDate || defaultDate,
        frequency: String(t.frequency || '').trim(),
        status: 'scheduled',
        nextDate: '',
        discussion: '',
        markedTo,
        updatedAt: new Date().toISOString(),
      }));

    const logParts = [];
    if (summary) logParts.push(`Summary:\n${summary}`);
    if (selectedNewTasks.length > 0) {
      logParts.push(`Added ${selectedNewTasks.length} Action Item(s):\n${selectedNewTasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n')}`);
    }
    if (rawNotes && rawNotes !== summary) {
      logParts.push(`Notes / Transcript:\n${rawNotes}`);
    }

    const logEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      author: user.name || 'User',
      actionType: 'meeting_notes',
      discussion: logParts.join('\n\n'),
      markedTo,
    };

    const updatedTasks = [...serialized.taskItems, ...selectedNewTasks];
    const updatedLogs = [logEntry, ...serialized.updatesLog];

    await meeting.update({
      taskItems: JSON.stringify(updatedTasks),
      updatesLog: JSON.stringify(updatedLogs),
      markedTo: JSON.stringify(markedTo),
    });

    let emailResult = { sent: false };
    if (body.sendEmail) {
      try {
        emailResult = await sendMeetingNotification({
          toEmails: [meeting.assignedToEmail, meeting.meetingWithEmail, body.notifyEmails || ''],
          subject: `Meeting Notes & Action Items: ${meeting.title}`,
          htmlBody: `
            <p><strong>Meeting:</strong> ${meeting.title}</p>
            <p><strong>Recorded By:</strong> ${user.name || 'Team Member'}</p>
            ${summary ? `<p><strong>Summary:</strong><br/>${summary.replace(/\n/g, '<br/>')}</p>` : ''}
            ${selectedNewTasks.length > 0 ? `<p><strong>Action Items Added:</strong></p><ol>${selectedNewTasks.map((t) => `<li>${t.title} (${t.frequency || t.followUpDate})</li>`).join('')}</ol>` : ''}
            <p>View in Workspace: <a href="https://vedicana.com/workspace">vedicana.com/workspace</a></p>
          `,
        });
      } catch {}
    }

    return NextResponse.json({
      meeting: serializeMeeting(meeting),
      addedTasksCount: selectedNewTasks.length,
      emailResult,
    });
  } catch (error) {
    console.error('[API Workspace Meeting Notes POST] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to process meeting notes' }, { status: 500 });
  }
}
