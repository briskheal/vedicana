import { NextResponse } from 'next/server';
import models from '../../../../../models/index.js';

const { TeamMember } = models;

export async function DELETE(request, { params }) {
  try {
    await TeamMember.sync();
    const { id } = await params;
    const deleted = await TeamMember.destroy({ where: { id } });
    if (!deleted) {
      return NextResponse.json({ error: 'Team member not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API Admin TeamMember DELETE] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete team member' }, { status: 500 });
  }
}
