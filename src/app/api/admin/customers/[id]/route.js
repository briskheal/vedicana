import { NextResponse } from 'next/server';
import models from '../../../../../models/index.js';

const { User, Wishlist } = models;

export async function DELETE(request, { params }) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;

    const user = await User.findByPk(id);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.role === 'admin') {
      return NextResponse.json({ error: 'Admin accounts cannot be deleted.' }, { status: 403 });
    }

    await Wishlist.destroy({ where: { userId: id } }).catch(() => {});
    await User.destroy({ where: { id } });

    return NextResponse.json({ success: true, deletedId: id });
  } catch (error) {
    console.error('[API Admin Customer DELETE] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete customer' }, { status: 500 });
  }
}
