'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, Search, Check, Users, MapPin, Briefcase, X } from 'lucide-react';

export default function TeamMemberMultiSelect({
  members = [],
  selectedIds = [],
  onChange,
  placeholder = 'Select team members...',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) =>
      (m.name && m.name.toLowerCase().includes(q)) ||
      (m.email && m.email.toLowerCase().includes(q)) ||
      (m.designation && m.designation.toLowerCase().includes(q)) ||
      (m.location && m.location.toLowerCase().includes(q)) ||
      (m.category && m.category.toLowerCase().includes(q))
    );
  }, [members, query]);

  const selectedMembers = useMemo(
    () => members.filter((m) => selectedIds.includes(m.id)),
    [members, selectedIds]
  );

  const toggleMember = (id) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    onChange(next, members.filter((m) => next.includes(m.id)));
  };

  const selectAllFiltered = () => {
    const merged = Array.from(new Set([...selectedIds, ...filtered.map((m) => m.id)]));
    onChange(merged, members.filter((m) => merged.includes(m.id)));
  };

  const clearAll = () => {
    onChange([], []);
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger Box */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full bg-slate-900 border border-slate-700 hover:border-vedicana-green rounded-lg px-3 py-2 text-left text-xs text-white flex items-center justify-between gap-2 cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {selectedMembers.length === 0 ? (
            <span className="text-slate-400 flex items-center gap-1.5">
              <Users size={13} className="text-slate-500" /> {placeholder}
            </span>
          ) : (
            selectedMembers.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1 bg-vedicana-green/20 border border-vedicana-green/40 text-emerald-300 px-2 py-0.5 rounded text-[11px] font-medium"
              >
                {m.name}
                <span
                  role="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleMember(m.id);
                  }}
                  className="hover:text-white cursor-pointer"
                >
                  <X size={11} />
                </span>
              </span>
            ))
          )}
        </div>
        <ChevronDown size={15} className={`text-slate-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div className="absolute z-50 mt-1.5 w-full bg-[#0f172a] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
          {/* Inline Search */}
          <div className="p-2.5 border-b border-slate-800 space-y-2 bg-[#1e293b]">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, designation, location, category..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg py-1.5 pl-8 pr-3 text-xs text-white focus:outline-none focus:border-vedicana-green"
                autoFocus
              />
            </div>
            <div className="flex justify-between items-center text-[10px] text-slate-400 px-0.5">
              <span>{selectedMembers.length} selected</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={selectAllFiltered} className="text-emerald-400 hover:underline cursor-pointer">
                  Select All
                </button>
                <button type="button" onClick={clearAll} className="text-red-400 hover:underline cursor-pointer">
                  Clear
                </button>
                <button type="button" onClick={() => setOpen(false)} className="bg-vedicana-green text-white font-bold px-2.5 py-0.5 rounded cursor-pointer">
                  Done
                </button>
              </div>
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/60">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                No team members match. Add members in the &ldquo;Team Members&rdquo; tab.
              </div>
            ) : (
              filtered.map((m) => {
                const isSelected = selectedIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMember(m.id)}
                    className={`w-full px-3 py-2 text-left flex items-start gap-2.5 hover:bg-slate-800/60 transition-colors cursor-pointer ${
                      isSelected ? 'bg-vedicana-green/10' : ''
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                        isSelected
                          ? 'bg-vedicana-green border-vedicana-green text-white'
                          : 'border-slate-600 bg-slate-900'
                      }`}
                    >
                      {isSelected && <Check size={11} />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-white">{m.name}</span>
                        <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-vedicana-gold border border-slate-700 font-bold">
                          {m.category}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-400 mt-0.5">
                        <span>{m.email}</span>
                        {m.designation && (
                          <span className="inline-flex items-center gap-1">
                            <Briefcase size={10} /> {m.designation}
                          </span>
                        )}
                        {m.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={10} /> {m.location}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
