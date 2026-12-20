'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, Plus, Trash2, Edit3, Check, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  type: 'news' | 'event';
  event_date: string | null;
  created_at: string;
}

const GREEN = '#14532d';
const GOLD = '#c9a227';

export default function AnnouncementsAdminPage() {
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<'news' | 'event'>('news');
  const [eventDate, setEventDate] = useState('');

  async function loadAnnouncements() {
    setLoading(true);
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setMessage(`Error loading: ${error.message}`);
    } else {
      setItems((data as AnnouncementItem[]) || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAnnouncements();
  }, []);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setBody('');
    setType('news');
    setEventDate('');
  }

  function startEdit(item: AnnouncementItem) {
    setEditingId(item.id);
    setTitle(item.title);
    setBody(item.body);
    setType(item.type);
    setEventDate(item.event_date ? item.event_date.slice(0, 10) : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;

    setSaving(true);
    setMessage('');

    const payload = {
      title: title.trim(),
      body: body.trim(),
      type,
      event_date: eventDate ? eventDate : null,
    };

    const { error } = editingId
      ? await supabase.from('announcements').update(payload).eq('id', editingId)
      : await supabase.from('announcements').insert(payload);

    if (error) {
      setMessage(`Save failed: ${error.message}`);
    } else {
      setMessage(editingId ? 'Announcement updated.' : 'Announcement published.');
      resetForm();
      await loadAnnouncements();
    }
    setSaving(false);
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this announcement?')) return;
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) {
      setMessage(`Delete failed: ${error.message}`);
    } else {
      setItems((prev) => prev.filter((item) => item.id !== id));
      setMessage('Announcement deleted.');
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 text-slate-800 pb-16">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Link>
          <span className="font-serif text-base font-bold" style={{ color: GREEN }}>
            Announcements
          </span>
          <span className="w-12" />
        </div>
        <div className="h-0.5 w-full" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 pt-6 sm:px-6">
        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {message}
          </div>
        )}

        {/* Create / Edit Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h1 className="font-serif text-xl text-slate-900">
              {editingId ? 'Edit announcement' : 'New announcement'}
            </h1>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'news' | 'event')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
              >
                <option value="news">News</option>
                <option value="event">Event</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Event Date (optional)
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Second Term Resumption"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Details
            </label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the full announcement..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto"
            style={{ backgroundColor: GREEN }}
          >
            {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{saving ? 'Saving...' : editingId ? 'Save changes' : 'Publish announcement'}</span>
          </button>
        </form>

        {/* Published List */}
        <section className="space-y-3">
          <h2 className="font-serif text-xl text-slate-900">Published items</h2>

          {loading ? (
            <p className="text-sm text-slate-500">Loading announcements...</p>
          ) : items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              No announcements yet.
            </p>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase"
                        style={{
                          backgroundColor: item.type === 'event' ? '#fef3c7' : '#dcfce7',
                          color: item.type === 'event' ? '#92400e' : '#14532d',
                        }}
                      >
                        {item.type}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        {item.event_date || item.created_at.slice(0, 10)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                  <h3 className="mt-2 font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
