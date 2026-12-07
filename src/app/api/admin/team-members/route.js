import { NextResponse } from 'next/server';
import models from '../../../../models/index.js';

const { TeamMember } = models;

let synced = false;
async function ensureTable() {
  if (!synced) {
    await TeamMember.sync();
    synced = true;
  }
}

export async function GET() {
  try {
    await ensureTable();
    const members = await TeamMember.findAll({
      order: [['category', 'ASC'], ['name', 'ASC']],
    });
    return NextResponse.json({ members });
  } catch (error) {
    console.error('[API Admin TeamMembers GET] Error:', error);
    return NextResponse.json({ error: 'Failed to load team members' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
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
    console.error('[API Admin TeamMembers POST] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to add team member' }, { status: 500 });
  }
}
