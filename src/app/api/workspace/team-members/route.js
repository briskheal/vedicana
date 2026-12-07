import { NextResponse } from 'next/server';
import models from '../../../../models/index.js';
import { getWorkspaceUser, ensureWorkspaceRoles } from '../../../../lib/workspaceAuth.js';
import { sendMeetingNotification } from '../../../../lib/meetingEmail.js';

const { TeamMember, User } = models;

let synced = false;
async function ensureTable() {
  if (!synced) {
    await TeamMember.sync();
    synced = true;
  }
}

export async function GET(request) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureTable();
    const members = await TeamMember.findAll({
      order: [['category', 'ASC'], ['name', 'ASC']],
    });

    let pendingUsers = [];
    if (user.role === 'admin') {
      pendingUsers = await User.findAll({
        where: { role: 'team_pending' },
        attributes: ['id', 'name', 'email', 'phone', 'address', 'createdAt'],
        order: [['createdAt', 'DESC']],
      });
    }

    return NextResponse.json({ members, pendingUsers });
  } catch (error) {
    console.error('[API Workspace TeamMembers GET] Error:', error);
    return NextResponse.json({ error: 'Failed to load team members' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Only Admin can add team members.' }, { status: 403 });
    }

    await ensureTable();
    const body = await request.json();
    const { name, email, phone = '', designation = '', location = '', category = 'Colleagues' } = body;

    if (!name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: 'Name and Email are required.' }, { status: 400 });
    }

    const member = await TeamMember.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      designation: designation.trim(),
      location: location.trim(),
      category: category.trim() || 'Colleagues',
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    console.error('[API Workspace TeamMembers POST] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to add team member' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Only Admin can approve team members.' }, { status: 403 });
    }

    await ensureWorkspaceRoles();
    const { userId, action } = await request.json();
    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const target = await User.findByPk(userId);
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (action === 'approve') {
      target.role = 'team_member';
      await target.save();
      try {
        await sendMeetingNotification({
          toEmails: [target.email],
          subject: 'Workspace Access Approved — You Can Now Sign In',
          htmlBody: `
            <p>Hello <strong>${target.name}</strong>,</p>
            <p>Your Team Workspace registration has been approved by the Admin.</p>
            <p>You can now sign in using your registered email and password at:</p>
            <p><a href="https://vedicana.com/workspace/login" style="color:#006d39;font-weight:bold;">https://vedicana.com/workspace/login</a></p>
          `,
        });
      } catch (mailErr) {
        console.error('[API Workspace Approve] Email error:', mailErr);
      }
      return NextResponse.json({ success: true, approvedUserId: userId });
    }

    if (action === 'reject') {
      await User.destroy({ where: { id: userId } });
      return NextResponse.json({ success: true, rejectedUserId: userId });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('[API Workspace TeamMembers PUT] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update team member' }, { status: 500 });
  }
}
