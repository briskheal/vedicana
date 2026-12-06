import React from 'react';
import models from '../../../models/index.js';
import AdminCustomersTable from '../../../components/AdminCustomersTable.js';

const { User, Order } = models;

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  let users = [];
  let errorMsg = '';

  try {
    const dbUsers = await User.findAll({
      include: [{ model: Order, as: 'Orders', attributes: ['id'] }],
      order: [['createdAt', 'DESC']],
    });
    users = JSON.parse(JSON.stringify(dbUsers.map((u) => u.get({ plain: true }))));
  } catch (err) {
    console.error('Failed to load customers in admin:', err);
    errorMsg = 'Failed to load customers from database. Verify PostgreSQL connection.';
  }

  return <AdminCustomersTable initialUsers={users} errorMsg={errorMsg} />;
}
