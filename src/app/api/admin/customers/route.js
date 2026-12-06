import { NextResponse } from 'next/server';
import { Op } from 'sequelize';
import models from '../../../../models/index.js';

const { User, Wishlist } = models;

export async function DELETE(request) {
  try {
    const body = await request.json();
    const ids = Array.isArray(body?.ids) ? body.ids.map(Number).filter(Boolean) : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: 'No user IDs provided' }, { status: 400 });
    }

    // Never delete admin accounts
    const deletableUsers = await User.findAll({
      where: {
        id: { [Op.in]: ids },
        role: { [Op.ne]: 'admin' },
      },
      attributes: ['id'],
    });

    const deletableIds = deletableUsers.map((u) => u.id);
    if (deletableIds.length === 0) {
      return NextResponse.json({ error: 'No non-admin users selected to delete' }, { status: 400 });
    }

    await Wishlist.destroy({ where: { userId: { [Op.in]: deletableIds } } }).catch(() => {});
    const deletedCount = await User.destroy({ where: { id: { [Op.in]: deletableIds } } });

    return NextResponse.json({ success: true, deletedCount, deletedIds: deletableIds });
  } catch (error) {
    console.error('[API Admin Customers Bulk DELETE] Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete customers' }, { status: 500 });
  }
}
