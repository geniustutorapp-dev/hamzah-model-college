'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const GREEN = '#14532d';
const GOLD = '#c9a227';

export default function WebsiteContentAdminPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [schoolName, setSchoolName] = useState('Hamzah Model College');
  const [motto, setMotto] = useState('Success Here and Hereafter.');
  const [address, setAddress] = useState('');

  const [aboutId, setAboutId] = useState<string | null>(null);
  const [historyTitle, setHistoryTitle] = useState('Our history');
  const [historyBody, setHistoryBody] = useState('');
  const [vision, setVision] = useState('');
  const [mission, setMission] = useState('');
  const [principalName, setPrincipalName] = useState('');
  const [principalNote, setPrincipalNote] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [settingsRes, aboutRes] = await Promise.all([
        supabase.from('school_settings').select('*').limit(1).maybeSingle(),
        supabase.from('cms_about_content').select('*').limit(1).maybeSingle(),
      ]);

      if (settingsRes.data) {
        setSettingsId(settingsRes.data.id);
        setSchoolName(settingsRes.data.school_name || '');
        setMotto(settingsRes.data.motto || '');
        setAddress(settingsRes.data.address || '');
      }

      if (aboutRes.data) {
        setAboutId(aboutRes.data.id);
        setHistoryTitle(aboutRes.data.history_title || 'Our history');
        setHistoryBody(aboutRes.data.history_body || '');
        setVision(aboutRes.data.vision_statement || '');
        setMission(aboutRes.data.mission_statement || '');
        setPrincipalName(aboutRes.data.principal_name || '');
        setPrincipalNote(aboutRes.data.principal_welcome_note || '');
      }

      setLoading(false);
    }
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    const settingsPayload = {
      school_name: schoolName.trim(),
      motto: motto.trim(),
      address: address.trim(),
    };

    const aboutPayload = {
      history_title: historyTitle.trim(),
      history_body: historyBody.trim(),
      vision_statement: vision.trim(),
      mission_statement: mission.trim(),
      principal_name: principalName.trim(),
      principal_welcome_note: principalNote.trim(),
    };

    const [sRes, aRes] = await Promise.all([
      settingsId
        ? supabase.from('school_settings').update(settingsPayload).eq('id', settingsId)
        : supabase.from('school_settings').insert(settingsPayload).select('id').single(),
      aboutId
        ? supabase.from('cms_about_content').update(aboutPayload).eq('id', aboutId)
        : supabase.from('cms_about_content').insert(aboutPayload).select('id').single(),
    ]);

    if (sRes.error || aRes.error) {
      setMessage(`Error saving: ${sRes.error?.message || aRes.error?.message}`);
    } else {
      if (!settingsId && sRes.data?.id) setSettingsId(sRes.data.id);
      if (!aboutId && aRes.data?.id) setAboutId(aRes.data.id);
      setMessage('Website content updated successfully.');
    }

    setSaving(false);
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
            Website Content
          </span>
          <span className="w-12" />
        </div>
        <div className="h-0.5 w-full" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        {message && (
          <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {message}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Loading content...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* School Identity */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="font-serif text-xl text-slate-900">School Identity</h2>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  School Name
                </label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Motto
                </label>
                <input
                  type="text"
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
            </section>

            {/* About & Vision/Mission */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="font-serif text-xl text-slate-900">About, Vision &amp; Mission</h2>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  History Title
                </label>
                <input
                  type="text"
                  value={historyTitle}
                  onChange={(e) => setHistoryTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  History Body
                </label>
                <textarea
                  rows={4}
                  value={historyBody}
                  onChange={(e) => setHistoryBody(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Vision Statement
                </label>
                <textarea
                  rows={3}
                  value={vision}
                  onChange={(e) => setVision(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Mission Statement
                </label>
                <textarea
                  rows={3}
                  value={mission}
                  onChange={(e) => setMission(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
            </section>

            {/* Principal Welcome Note */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="font-serif text-xl text-slate-900">Principal&apos;s Welcome Note</h2>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Principal Name
                </label>
                <input
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Welcome Message
                </label>
                <textarea
                  rows={4}
                  value={principalNote}
                  onChange={(e) => setPrincipalNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-700"
                />
              </div>
            </section>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-6 py-3.5 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto"
              style={{ backgroundColor: GREEN }}
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save all changes'}</span>
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
