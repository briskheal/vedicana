import { NextResponse } from 'next/server';
import models from '../../../../../models/index.js';
import { getWorkspaceUser } from '../../../../../lib/workspaceAuth.js';

const { TeamMember } = models;

export async function DELETE(request, { params }) {
  try {
    const user = await getWorkspaceUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Only Admin can remove team members.' }, { status: 403 });
    }
    await TeamMember.sync();
    const { id } = await params;
    const deleted = await TeamMember.destroy({ where: { id } });
    if (!deleted) {
      return NextResponse.json({ error: 'Team member not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API Workspace TeamMember DELETE] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete team member' }, { status: 500 });
  }
}
