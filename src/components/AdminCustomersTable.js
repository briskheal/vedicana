'use client';

import React, { useState, useMemo } from 'react';
import { Users, Mail, Phone, MapPin, Shield, Calendar, ShoppingBag, Trash2, Search } from 'lucide-react';

export default function AdminCustomersTable({ initialUsers = [], errorMsg = '' }) {
  const [users, setUsers] = useState(initialUsers);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.phone && u.phone.toLowerCase().includes(q))
    );
  }, [users, searchQuery]);

  const selectableVisibleIds = useMemo(
    () => filteredUsers.filter((u) => u.role !== 'admin').map((u) => u.id),
    [filteredUsers]
  );

  const allVisibleSelected =
    selectableVisibleIds.length > 0 &&
    selectableVisibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !selectableVisibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...selectableVisibleIds])));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDeleteSingle = async (user) => {
    if (!confirm(`Delete customer "${user.name}" (${user.email})?`)) return;
    try {
      setDeletingId(user.id);
      const res = await fetch(`/api/admin/customers/${user.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete customer');
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setSelectedIds((prev) => prev.filter((id) => id !== user.id));
    } catch (err) {
      alert(err.message || 'Could not delete customer');
    } finally {
      setDeletingId(null);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Permanently delete ${selectedIds.length} selected customer account(s)?`)) return;
    try {
      setBulkDeleting(true);
      const res = await fetch('/api/admin/customers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bulk delete failed');
      const deletedSet = new Set(data.deletedIds || selectedIds);
      setUsers((prev) => prev.filter((u) => !deletedSet.has(u.id)));
      setSelectedIds([]);
    } catch (err) {
      alert(err.message || 'Bulk delete failed');
    } finally {
      setBulkDeleting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Top Header Panel */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#1e293b] p-6 rounded-xl border border-slate-800 shadow-sm">
        <div>
          <h1 className="text-2xl font-serif text-white font-bold mb-1 flex items-center gap-2">
            <Users className="text-vedicana-gold" size={24} /> Registered Customers & Users
          </h1>
          <p className="text-slate-400 text-sm">View complete profiles, contact details, registration logs, and remove spam accounts.</p>
        </div>
        <div className="flex items-center gap-2 bg-slate-900/60 py-1.5 px-4 rounded-full border border-slate-800 text-xs">
          <span className="w-2 h-2 rounded-full bg-vedicana-green animate-pulse"></span>
          <span className="text-slate-300 font-medium">{users.length} Total Users</span>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-lg text-sm">
          {errorMsg}
        </div>
      )}

      {/* Main Customers List */}
      <div className="bg-[#1e293b] border border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#1e293b]">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            User Accounts Database
          </h3>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, phone..."
                className="w-full bg-slate-900 border border-slate-700 rounded-lg py-1.5 pl-8 pr-3 text-xs text-white focus:outline-none focus:border-vedicana-green"
              />
            </div>

            {selectedIds.length > 0 && (
              <button
                onClick={handleBulkDelete}
                disabled={bulkDeleting}
                className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} />
                {bulkDeleting ? 'Deleting...' : `Delete Selected (${selectedIds.length})`}
              </button>
            )}
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="py-24 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
            <Users size={36} className="text-slate-600" />
            <p className="text-base font-serif text-slate-400">No users found</p>
            <p className="text-xs text-slate-500">Wait for users to register on your store or clear your search filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-xs font-semibold uppercase tracking-wider bg-slate-900/40">
                  <th className="px-4 py-2 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      title="Select all non-admin customers"
                      className="rounded border-slate-600 bg-slate-900 text-vedicana-green focus:ring-0 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-2">User</th>
                  <th className="px-4 py-2">Email</th>
                  <th className="px-4 py-2">Phone</th>
                  <th className="px-4 py-2">Address</th>
                  <th className="px-4 py-2 text-center">Orders</th>
                  <th className="px-4 py-2">Joined Date</th>
                  <th className="px-4 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredUsers.map((user) => {
                  const avatarInitials = user.name
                    ? user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
                    : 'U';
                  const isAdmin = user.role === 'admin';
                  const isSelected = selectedIds.includes(user.id);

                  return (
                    <tr key={user.id} className={`hover:bg-slate-900/20 transition-colors ${isSelected ? 'bg-red-950/15' : ''}`}>
                      <td className="px-4 py-2">
                        {!isAdmin && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(user.id)}
                            className="rounded border-slate-600 bg-slate-900 text-vedicana-green focus:ring-0 cursor-pointer"
                          />
                        )}
                      </td>

                      {/* User Info & Avatar */}
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-vedicana-green/10 text-vedicana-green font-bold rounded-full flex items-center justify-center border border-vedicana-green/20">
                            {avatarInitials}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-2">
                              {user.name}
                              {isAdmin && (
                                <span className="bg-vedicana-gold/15 text-vedicana-gold border border-vedicana-gold/20 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-0.5">
                                  <Shield size={8} /> Admin
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-500 font-mono">ID: #{user.id}</span>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-sm text-slate-300">
                          <Mail size={14} className="text-slate-500" />
                          <span className="truncate max-w-xs">{user.email}</span>
                        </div>
                      </td>

                      {/* Phone */}
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-sm">
                          <Phone size={14} className="text-slate-500" />
                          {user.phone ? (
                            <span className="text-slate-300">{user.phone}</span>
                          ) : (
                            <span className="text-slate-500 italic text-xs">Not Provided</span>
                          )}
                        </div>
                      </td>

                      {/* Address */}
                      <td className="px-4 py-2">
                        <div className="flex items-start gap-1.5 text-sm max-w-xs">
                          <MapPin size={14} className="text-slate-500 mt-0.5 flex-shrink-0" />
                          {user.address ? (
                            <span className="text-slate-300 line-clamp-2 text-xs leading-relaxed">{user.address}</span>
                          ) : (
                            <span className="text-slate-500 italic text-xs">Not Provided</span>
                          )}
                        </div>
                      </td>

                      {/* Orders Count */}
                      <td className="px-4 py-2 whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1 bg-slate-900/60 px-2.5 py-1 rounded-full border border-slate-800 text-xs text-slate-300 font-semibold">
                          <ShoppingBag size={12} className="text-vedicana-green" />
                          {user.Orders ? user.Orders.length : 0}
                        </div>
                      </td>

                      {/* Created At */}
                      <td className="px-4 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-sm text-slate-400">
                          <Calendar size={14} className="text-slate-600" />
                          <span>
                            {new Date(user.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Delete Action */}
                      <td className="px-4 py-2 whitespace-nowrap text-right">
                        {!isAdmin ? (
                          <button
                            onClick={() => handleDeleteSingle(user)}
                            disabled={deletingId === user.id}
                            title="Delete customer"
                            className="inline-flex items-center gap-1 bg-red-950/50 hover:bg-red-600 text-red-400 hover:text-white border border-red-900/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                            {deletingId === user.id ? '...' : 'Delete'}
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-600 italic">Protected</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
