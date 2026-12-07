import { NextResponse } from 'next/server';
import models from '../../../../models/index.js';
import { getWorkspaceUser } from '../../../../lib/workspaceAuth.js';

const { SiteSetting } = models;
const SETTING_KEY = 'workspace_default_meet_link';
const INITIAL_MEET_LINK = 'https://meet.google.com/ddz-giwv-who';

export async function GET(request) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await SiteSetting.sync();
    const row = await SiteSetting.findByPk(SETTING_KEY);
    let defaultMeetLink = INITIAL_MEET_LINK;
    if (row?.value) {
      try {
        const parsed = JSON.parse(row.value);
        if (typeof parsed.defaultMeetLink === 'string') {
          defaultMeetLink = parsed.defaultMeetLink;
        }
      } catch {
        defaultMeetLink = row.value;
      }
    }

    return NextResponse.json({ defaultMeetLink });
  } catch (error) {
    console.error('Error fetching workspace settings:', error);
    return NextResponse.json({ defaultMeetLink: INITIAL_MEET_LINK });
  }
}

export async function PUT(request) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Only Admin can update default settings' }, { status: 403 });
    }

    const body = await request.json();
    const defaultMeetLink = String(body.defaultMeetLink || '').trim();

    await SiteSetting.sync();
    await SiteSetting.upsert({
      key: SETTING_KEY,
      value: JSON.stringify({ defaultMeetLink }),
    });

    return NextResponse.json({ defaultMeetLink, message: 'Default Google Meet link saved' });
  } catch (error) {
    console.error('Error saving workspace settings:', error);
    return NextResponse.json({ error: 'Failed to save setting' }, { status: 500 });
  }
}
