'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Video, UserPlus, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';

const TEAM_CATEGORIES = ['Manager', 'Colleagues', 'Admin', 'Founder / Director', 'Sales Team', 'Operations'];

export default function WorkspaceRegisterPage() {
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    designation: '',
    location: '',
    category: 'Colleagues',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      let recaptchaToken = '';
      if (executeRecaptcha) {
        recaptchaToken = await executeRecaptcha('workspace_register');
      }

      const res = await fetch('/api/workspace/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, recaptchaToken }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }
      setSuccessMsg(data.message);
    } catch (err) {
      setError(err.message || 'Could not register');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0f172a]">
      <div className="w-full max-w-lg bg-[#1e293b] border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-vedicana-green/15 border border-vedicana-green/40 flex items-center justify-center mx-auto text-vedicana-gold">
            <UserPlus size={24} />
          </div>
          <h1 className="text-2xl font-serif font-bold text-white">Team Member Registration</h1>
          <p className="text-xs text-slate-400">
            Register to view your assigned tasks, join Google Meet calls, and post follow-up updates.
          </p>
        </div>

        {error && (
          <div className="bg-red-950/50 border border-red-800/60 text-red-300 text-xs p-3 rounded-lg">
            {error}
          </div>
        )}

        {successMsg ? (
          <div className="bg-emerald-950/50 border border-emerald-700/60 text-emerald-200 p-5 rounded-xl text-center space-y-3">
            <CheckCircle2 size={32} className="mx-auto text-emerald-400" />
            <p className="text-sm font-semibold">{successMsg}</p>
            <Link
              href="/workspace/login"
              className="inline-flex items-center gap-1.5 bg-vedicana-green hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2.5 rounded-lg uppercase tracking-wider"
            >
              Go to Workspace Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-400">Full Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Mr. Rajesh Kumar"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-400">Work Email *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="rajesh@emyris.com"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-400">Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-400">Department / Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                >
                  {TEAM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-400">Designation</label>
                <input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="e.g. Area Sales Manager"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-400">Location</label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="e.g. Secunderabad / Vadodara"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-400">Create Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-vedicana-green"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-vedicana-green hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider py-3 rounded-lg cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Submitting...' : 'Register for Workspace'}
            </button>
          </form>
        )}

        <div className="text-center border-t border-slate-800 pt-4">
          <Link href="/workspace/login" className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
            <ArrowLeft size={12} /> Back to Workspace Login
          </Link>
        </div>
      </div>
    </div>
  );
}
