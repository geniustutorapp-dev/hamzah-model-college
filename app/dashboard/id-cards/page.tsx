'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Source_Serif_4, Public_Sans } from 'next/font/google';
import { ArrowLeft, Loader2, Printer, Upload, User } from 'lucide-react';
// @ts-ignore -- works with or without the optional @types/qrcode package
import QRCode from 'qrcode';
import { supabase } from '@/lib/supabase';
import { CLASSES } from '@/lib/classes';
import { useSchoolLogo } from '@/lib/SchoolLogo';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

const GREEN = '#14532d';
const GOLD = '#c9a227';
const CARD_GREEN = '#0b6b1f';
const CARD_GOLD = '#f7cf0a';
const PALE = 'rgba(220, 242, 220, 0.85)';
const BLUE = '#10209a';
const ADDRESS = '20, Ikeanobi Street, Islamic Estate, Kajola Titun, Ifo, Ogun State';
const BUCKET = 'passports';
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500';
const INPUT = `w-full rounded border border-slate-300 bg-white px-3 py-2.5 text-slate-900 ${FOCUS}`;
const LABEL = 'mb-1.5 block text-sm font-medium text-slate-800';

type Role = 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent';

const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super admin',
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
};

interface Row {
  id: string;
  full_name: string | null;
  login_id: string | null;
  admission_number: string | null;
  role: Role;
  class_name: string | null;
  photo_path: string | null;
  id_number: string | null;
}

interface CardSettings {
  signatory_title: string;
  signatory_name: string;
  return_line: string;
  signature_path: string | null;
  stamp_path: string | null;
}

const DEFAULT_SETTINGS: CardSettings = {
  signatory_title: 'Proprietor',
  signatory_name: '',
  return_line: '',
  signature_path: null,
  stamp_path: null,
};

type Mode = 'front' | 'both' | 'back';

const qrText = (r: Row) => r.id_number || r.admission_number || r.login_id || r.id;

// Resize a signature or stamp and keep its transparency
function toPngBlob(file: File, maxW: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');

        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const ctx = canvas.getContext('2d');

        if (!ctx) throw new Error('Could not process the image.');

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Could not process the image.'))),
          'image/png'
        );
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This file is not a valid image.'));
    };

    img.src = url;
  });
}

const cardBox: React.CSSProperties = {
  position: 'relative',
  overflow: 'hidden',
  width: '85.6mm',
  height: '54mm',
  borderRadius: '0',
  border: '0.3mm solid #cbd5e1',
  background: '#ffffff',
  fontFamily: 'var(--font-sans), system-ui, sans-serif',
  flexShrink: 0,
};

const abs = (style: React.CSSProperties): React.CSSProperties => ({
  position: 'absolute',
  ...style,
});

function Field({
  title,
  text,
  top,
  right,
}: {
  title: string;
  text: string;
  top: string;
  right: string;
}) {
  return (
    <div style={abs({ left: '28mm', right, top })}>
      <span
        style={{
          display: 'inline-block',
          background: CARD_GREEN,
          color: '#fff',
          fontSize: '5.2pt',
          fontWeight: 700,
          padding: '0.4mm 1.8mm',
          borderRadius: '1mm',
          lineHeight: 1.3,
        }}
      >
        {title}
      </span>

      <div
        style={{
          background: PALE,
          color: '#000',
          fontSize: '7.5pt',
          fontWeight: 700,
          padding: '0.4mm 1.5mm',
          borderRadius: '1mm',
          lineHeight: 1.15,
          maxHeight: '7.4mm',
          overflow: 'hidden',
        }}
      >
        {text}
      </div>
    </div>
  );
}

function IdCard({
  r,
  photo,
  qr,
  kids,
}: {
  r: Row;
  photo?: string;
  qr?: string;
  kids?: string[];
  address?: string;
}) {
  const isStudent = r.role === 'student';
  const isParent = r.role === 'parent';

  const logo = useSchoolLogo();

  const idLabel = isStudent
    ? 'Portal I.D:'
    : isParent
      ? 'Parent I.D:'
      : 'Staff I.D:';

  const kind = isStudent ? 'STUDENT' : isParent ? 'PARENT' : 'STAFF';

  return (
    <div className="id-card" style={cardBox}>
      {logo && (
        <img
          src={logo}
          alt=""
          style={abs({
            right: '4mm',
            top: '16mm',
            width: '29mm',
            height: '29mm',
            objectFit: 'contain',
            opacity: 0.1,
          })}
        />
      )}

      {/* School Header */}
      <div
        style={abs({
          left: 0,
          right: 0,
          top: 0,
          height: '14mm',
          background: CARD_GREEN,
          borderBottom: `1mm solid ${CARD_GOLD}`,
          display: 'flex',
          alignItems: 'center',
          gap: '2mm',
          padding: '0 2.5mm',
        })}
      >
        {logo && (
          <img
            src={logo}
            alt="School logo"
            style={{
              width: '11mm',
              height: '11mm',
              objectFit: 'contain',
              background: '#fff',
              borderRadius: '50%',
              flexShrink: 0,
            }}
          />
        )}

        <div
          style={{
            flex: 1,
            textAlign: 'center',
            lineHeight: 1.2,
          }}
        >
          <div
            style={{
              color: '#fff',
              fontSize: '9.5pt',
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            HAMZAH MODEL COLLEGE
          </div>

          {/* Updated Motto */}
          <div
            style={{
              color: CARD_GOLD,
              fontSize: '5.5pt',
              fontWeight: 700,
            }}
          >
            Motto: Success Here and Hereafter
          </div>

          {/* Updated School Address */}
          <div
            style={{
              color: '#fff',
              fontSize: '4.5pt',
            }}
          >
            Address: 20, Ikeanobi Street, Islamic Estate, Kajola Titun, Ifo, Ogun State.
          </div>
        </div>
      </div>

      {/* Passport Photograph */}
      <div
        style={abs({
          left: '3mm',
          top: '16mm',
          width: '22.5mm',
          height: '26.5mm',
          border: `0.6mm solid ${CARD_GREEN}`,
          overflow: 'hidden',
          background: '#f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        {photo ? (
          <img
            src={photo}
            alt="Passport"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : (
          <User
            style={{
              width: '8mm',
              height: '8mm',
              color: '#94a3b8',
            }}
          />
        )}
      </div>

      <Field
        title={isStudent ? 'Student Name:' : 'Name:'}
        text={r.full_name || 'No name'}
        top="15mm"
        right="3mm"
      />

      <Field
        title={isStudent ? 'Class:' : isParent ? 'Parent of:' : 'Position:'}
        text={
          isStudent
            ? r.class_name || ''
            : isParent
              ? (kids || []).join(', ')
              : ROLE_LABEL[r.role]
        }
        top="24.5mm"
        right="21mm"
      />

      <Field
        title={idLabel}
        text={r.id_number || r.admission_number || r.login_id || ''}
        top="34mm"
        right="21mm"
      />

      {/* QR Code */}
      {qr && (
        <img
          src={qr}
          alt="QR code"
          style={abs({
            right: '3mm',
            top: '26.5mm',
            width: '16mm',
            height: '16mm',
            padding: '0.8mm',
            background: '#fff',
            border: `0.5mm solid ${CARD_GREEN}`,
          })}
        />
      )}

      {/* Bottom ID Card Label - Duplicate Address Removed */}
      <div
        style={abs({
          left: 0,
          right: 0,
          top: '43.5mm',
          bottom: 0,
          background: CARD_GREEN,
          borderTop: `0.8mm solid ${CARD_GOLD}`,
          color: '#fff',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          lineHeight: 1.3,
        })}
      >
        <div style={{ fontSize: '8.5pt', fontWeight: 800 }}>
          — {kind} I.D CARD —
        </div>
      </div>
    </div>
  );
}

function CardBack({
  s,
  role,
  signature,
  stamp,
}: {
  s: CardSettings;
  role: Role;
  signature?: string;
  stamp?: string;
}) {
  const logo = useSchoolLogo();

  const who =
    role === 'student'
      ? 'a bonafide student'
      : role === 'parent'
        ? 'a registered parent'
        : 'a bonafide staff member';

  const address =
    s.return_line.trim() ||
    '20, Ikeanobi Street, Islamic Estate, Kajola Titun, Ifo, Ogun State';

  const band: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    right: 0,
    height: '4mm',
    background: CARD_GREEN,
  };

  return (
    <div className="id-card" style={cardBox}>
      {logo && (
        <img
          src={logo}
          alt=""
          style={abs({
            left: '23.8mm',
            top: '8mm',
            width: '38mm',
            height: '38mm',
            objectFit: 'contain',
            opacity: 0.08,
          })}
        />
      )}

      <div
        style={{
          ...band,
          top: 0,
          borderBottom: `1.2mm solid ${CARD_GOLD}`,
        }}
      />

      <div
        className="font-serif"
        style={abs({
          left: '4mm',
          right: '4mm',
          top: '6mm',
          textAlign: 'center',
          fontStyle: 'italic',
          fontWeight: 600,
          fontSize: '6pt',
          lineHeight: 1.3,
          color: '#000',
        })}
      >
        This is to certify that the bearer of this ID Card is {who} of Hamzah
        Model College and is entitled to all the privileges and facilities of
        the school.
      </div>

      <div
        style={abs({
          left: '22mm',
          right: '22mm',
          top: '19mm',
          height: '12mm',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          borderBottom: '0.3mm solid #000',
        })}
      >
        {signature && (
          <img
            src={signature}
            alt="Signature"
            style={{
              maxHeight: '11mm',
              maxWidth: '100%',
              objectFit: 'contain',
            }}
          />
        )}
      </div>

      {stamp && (
        <img
          src={stamp}
          alt="School stamp"
          style={abs({
            left: '34.3mm',
            top: '15.5mm',
            width: '17mm',
            height: '17mm',
            objectFit: 'contain',
            mixBlendMode: 'multiply',
            opacity: 0.85,
          })}
        />
      )}

      <div
        className="font-serif"
        style={abs({
          left: '10mm',
          right: '10mm',
          top: '32.5mm',
          textAlign: 'center',
          color: '#000',
          lineHeight: 1.2,
        })}
      >
        {s.signatory_name.trim() && (
          <div style={{ fontSize: '6pt' }}>{s.signatory_name}</div>
        )}

        <div style={{ fontSize: '7pt', fontWeight: 700 }}>
          {s.signatory_title}
        </div>
      </div>

      <div
        style={abs({
          left: '4mm',
          right: '4mm',
          top: '38.5mm',
          textAlign: 'center',
          fontSize: '5.2pt',
          lineHeight: 1.3,
          color: '#1e293b',
        })}
      >
        <div>
          This card remains the property of{' '}
          <strong>HAMZAH MODEL COLLEGE</strong>. It is not transferable and
          must be carried and shown on request while on school premises.
        </div>

        <div>If found, please return it to {address}.</div>
      </div>

      <div
        style={{
          ...band,
          bottom: 0,
          borderTop: `1.2mm solid ${CARD_GOLD}`,
        }}
      />
    </div>
  );
}

export default function IdCardsPage() {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [role, setRole] = useState<Role>('student');
  const [cls, setCls] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyPhoto, setOnlyPhoto] = useState(false);
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [links, setLinks] = useState<
    { parent_id: string; student_id: string }[]
  >([]);
  const [mode, setMode] = useState<Mode>('both');
  const [settings, setSettings] = useState<CardSettings>(DEFAULT_SETTINGS);
  const [savingAsset, setSavingAsset] = useState('');
  const [savingText, setSavingText] = useState(false);
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select(
        'id, full_name, login_id, admission_number, role, class_name, photo_path, id_number'
      )
      .eq('is_active', true)
      .order('class_name')
      .order('full_name')
      .limit(1000);

    const list = (data as Row[]) || [];
    setRows(list);

    const { data: ps } = await supabase
      .from('parent_students')
      .select('parent_id, student_id');

    setLinks(
      (ps as { parent_id: string; student_id: string }[]) || []
    );

    const { data: st } = await supabase
      .from('id_card_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (st) {
      setSettings({
        signatory_title: st.signatory_title || 'Proprietor',
        signatory_name: st.signatory_name || '',
        return_line: st.return_line || '',
        signature_path: st.signature_path || null,
        stamp_path: st.stamp_path || null,
      });
    }

    const paths = [
      ...list.map((r) => r.photo_path),
      st?.signature_path,
      st?.stamp_path,
    ].filter((p): p is string => !!p);

    if (paths.length) {
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(paths, 3600);

      const map: Record<string, string> = {};

      (signed || []).forEach((s) => {
        if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
      });

      setUrls(map);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;

      if (!uid) return router.replace('/login');

      const { data: me } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', uid)
        .maybeSingle();

      if (!me || !['admin', 'super_admin'].includes(me.role)) {
        return router.replace('/dashboard');
      }

      setReady(true);
      load();
    })();
  }, [router, load]);

  async function persist(next: CardSettings) {
    const { error } = await supabase
      .from('id_card_settings')
      .upsert({
        id: 1,
        ...next,
        updated_at: new Date().toISOString(),
      });

    if (error) throw new Error(error.message);

    setSettings(next);
    await load();
  }

  async function saveText() {
    setMsg('');
    setNotice('');
    setSavingText(true);

    try {
      await persist(settings);
      setNotice('Back of card saved.');
    } catch (e: any) {
      setMsg(e?.message || 'Could not save.');
    }

    setSavingText(false);
  }

  async function uploadAsset(
    kind: 'signature' | 'stamp',
    file: File | undefined
  ) {
    if (!file) return;

    setMsg('');
    setNotice('');
    setSavingAsset(kind);

    try {
      const blob = await toPngBlob(file, 500);
      const path = `school/${kind}.png`;

      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, blob, {
          contentType: 'image/png',
          upsert: true,
        });

      if (upErr) throw new Error(upErr.message);

      await persist({
        ...settings,
        [kind === 'signature' ? 'signature_path' : 'stamp_path']: path,
      });

      setNotice(
        kind === 'signature' ? 'Signature saved.' : 'Stamp saved.'
      );
    } catch (e: any) {
      setMsg(e?.message || 'Upload failed.');
    }

    setSavingAsset('');
  }

  const classes = useMemo(
    () =>
      Array.from(
        new Set(
          rows
            .filter((r) => r.role === role && r.class_name)
            .map((r) => r.class_name as string)
        )
      ).sort((a, b) => CLASSES.indexOf(a) - CLASSES.indexOf(b)),
    [rows, role]
  );

  const kidsByParent = useMemo(() => {
    const names: Record<string, string> = {};

    rows.forEach((r) => {
      if (r.role === 'student') names[r.id] = r.full_name || '';
    });

    const map: Record<string, string[]> = {};

    links.forEach((l) => {
      if (names[l.student_id]) {
        (map[l.parent_id] ||= []).push(names[l.student_id]);
      }
    });

    return map;
  }, [rows, links]);

  const shown = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.role === role &&
          (cls === 'all' || r.class_name === cls) &&
          (!onlyPhoto || !!r.photo_path) &&
          `${r.full_name} ${r.login_id}`
            .toLowerCase()
            .includes(search.toLowerCase())
      ),
    [rows, role, cls, onlyPhoto, search]
  );

  // Make a QR code for every card on screen
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const need = shown.filter((r) => !qrs[r.id]);

      if (!need.length) return;

      const entries = await Promise.all(
        need.map(
          async (r) =>
            [
              r.id,
              await QRCode.toDataURL(qrText(r), {
                margin: 0,
                width: 240,
                errorCorrectionLevel: 'M',
              }),
            ] as const
        )
      );

      if (!cancelled) {
        setQrs((prev) => ({
          ...prev,
          ...Object.fromEntries(entries),
        }));
      }
    })();

    return () => {
      cancelled = true;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  const included = shown.filter((r) => !excluded[r.id]);

  const noPhoto =
    mode === 'back'
      ? 0
      : included.filter((r) => !r.photo_path).length;

  const qrReady =
    mode === 'back' || included.every((r) => qrs[r.id]);

  const signatureUrl = settings.signature_path
    ? urls[settings.signature_path]
    : undefined;

  const stampUrl = settings.stamp_path
    ? urls[settings.stamp_path]
    : undefined;

  const modeWord =
    mode === 'both'
      ? ' (front and back)'
      : mode === 'back'
        ? ' (backs)'
        : ' (fronts)';

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        <Loader2 className="mr-3 h-5 w-5 animate-spin" />
        Loading
      </div>
    );
  }

  return (
    <div
      className={`${serif.variable} ${sans.variable} min-h-screen bg-stone-50 text-slate-700`}
      style={{ fontFamily: 'var(--font-sans), system-ui, sans-serif' }}
    >
      <style>{`
        .font-serif{font-family:var(--font-serif),Georgia,serif}
        .id-card, .id-card * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .id-pair-cards { display: flex; flex-wrap: wrap; gap: 1rem; overflow-x: auto; }
        @page { size: A4; margin: 6mm 10mm; }
        @media print {
          html, body { background: #fff !important; }
          .no-print { display: none !important; }
          .id-page { padding: 0 !important; background: #fff !important; }
          .id-grid { display: grid !important; grid-template-columns: repeat(2, 85.6mm); gap: 3mm 4mm; justify-content: center; }
          .id-grid.mode-both { grid-template-columns: auto; }
          .id-pair-cards { flex-wrap: nowrap; gap: 4mm; overflow: visible; }
          .id-wrap.is-excluded { display: none !important; }
          .id-wrap { break-inside: avoid; }
        }
      `}</style>

      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center px-5 py-4 sm:px-8">
          <Link
            href="/dashboard"
            className={`inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 ${FOCUS}`}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
        </div>

        <div className="h-1" style={{ backgroundColor: GOLD }} />
      </header>

      <main className="id-page mx-auto max-w-5xl space-y-6 px-5 py-10 sm:px-8">
        <div className="no-print space-y-6">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-slate-900">
              ID cards
            </h1>

            <p className="mt-2 text-slate-600">
              Choose a group, untick anyone you don’t need, then print. Cards
              are available for every role. The QR code holds the ID number.
            </p>
          </div>

          {msg && (
            <p
              role="alert"
              className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {msg}
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900"
            >
              {notice}
            </p>
          )}

          <details className="rounded border border-slate-200 bg-white p-5">
            <summary
              className={`cursor-pointer font-serif text-lg font-semibold text-slate-900 ${FOCUS}`}
            >
              Back of the card: signature, stamp and address
            </summary>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={LABEL} htmlFor="stitle">
                  Signed by (title)
                </label>

                <input
                  id="stitle"
                  list="titles"
                  value={settings.signatory_title}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      signatory_title: e.target.value,
                    })
                  }
                  className={INPUT}
                />

                <datalist id="titles">
                  <option value="Principal" />
                  <option value="Proprietor" />
                  <option value="Proprietress" />
                  <option value="Director" />
                  <option value="Vice Principal" />
                  <option value="Head Teacher" />
                </datalist>
              </div>

              <div>
                <label className={LABEL} htmlFor="sname">
                  Name of signatory (optional)
                </label>

                <input
                  id="sname"
                  value={settings.signatory_name}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      signatory_name: e.target.value,
                    })
                  }
                  className={INPUT}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={LABEL} htmlFor="ret">
                  School address (printed on the card)
                </label>

                <input
                  id="ret"
                  value={settings.return_line}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      return_line: e.target.value,
                    })
                  }
                  className={INPUT}
                  placeholder={ADDRESS}
                />
              </div>

              <div>
                <p className={LABEL}>Signature image</p>

                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-28 items-center justify-center overflow-hidden rounded border border-slate-200 bg-stone-50">
                    {signatureUrl ? (
                      <img
                        src={signatureUrl}
                        alt="Signature"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">
                        None yet
                      </span>
                    )}
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-100 focus-within:outline focus-within:outline-2 focus-within:outline-amber-500">
                    {savingAsset === 'signature' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}

                    {settings.signature_path ? 'Change' : 'Upload'}

                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={!!savingAsset}
                      onChange={(e) => {
                        uploadAsset('signature', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <p className={LABEL}>School stamp image</p>

                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-stone-50">
                    {stampUrl ? (
                      <img
                        src={stampUrl}
                        alt="School stamp"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">None</span>
                    )}
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-100 focus-within:outline focus-within:outline-2 focus-within:outline-amber-500">
                    {savingAsset === 'stamp' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}

                    {settings.stamp_path ? 'Change' : 'Upload'}

                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={!!savingAsset}
                      onChange={(e) => {
                        uploadAsset('stamp', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={saveText}
                  disabled={savingText}
                  className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
                  style={{ backgroundColor: GREEN }}
                >
                  {savingText && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Save back of card
                </button>

                <p className="mt-2 text-xs text-slate-500">
                  With no stamp image, the card prints a blue school box.
                  With no signature image, it leaves a blank line to sign.
                </p>
              </div>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as Role);
                setCls('all');
              }}
              className={`${INPUT} sm:w-40`}
            >
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}s
                </option>
              ))}
            </select>

            {role === 'student' && (
              <select
                aria-label="Class"
                value={cls}
                onChange={(e) => setCls(e.target.value)}
                className={`${INPUT} sm:w-44`}
              >
                <option value="all">All classes</option>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            <input
              aria-label="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or ID"
              className={`${INPUT} sm:w-64`}
            />

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyPhoto}
                onChange={(e) => setOnlyPhoto(e.target.checked)}
                className="h-4 w-4"
              />
              Only with a photo
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="What to print"
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
              className={`${INPUT} sm:w-64`}
            >
              <option value="both">Front and back side by side</option>
              <option value="front">Fronts only</option>
              <option value="back">Backs only</option>
            </select>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={!included.length || !qrReady}
              className={`inline-flex items-center gap-2 rounded px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 ${FOCUS}`}
              style={{ backgroundColor: GREEN }}
            >
              {qrReady ? (
                <Printer className="h-4 w-4" />
              ) : (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}

              Print {included.length} card
              {included.length === 1 ? '' : 's'}
              {modeWord}
            </button>

            <button
              type="button"
              onClick={() => setExcluded({})}
              className={`rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}
            >
              Select all
            </button>

            <button
              type="button"
              onClick={() =>
                setExcluded(
                  Object.fromEntries(shown.map((r) => [r.id, true]))
                )
              }
              className={`rounded border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 ${FOCUS}`}
            >
              Select none
            </button>
          </div>

          {noPhoto > 0 && (
            <p className="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {noPhoto} selected card
              {noPhoto === 1 ? ' has' : 's have'} no photo yet.{' '}
              <Link
                href="/dashboard/photos"
                className="font-semibold underline"
              >
                Add photos
              </Link>
            </p>
          )}
        </div>

        <div
          className={`id-grid grid gap-5 ${
            mode === 'both' ? 'mode-both' : 'sm:grid-cols-2'
          }`}
        >
          {shown.map((r) => (
            <div
              key={r.id}
              className={`id-wrap ${
                excluded[r.id] ? 'is-excluded opacity-40' : ''
              }`}
            >
              <label className="no-print mb-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!excluded[r.id]}
                  onChange={(e) =>
                    setExcluded((prev) => ({
                      ...prev,
                      [r.id]: !e.target.checked,
                    }))
                  }
                  className="h-4 w-4"
                />
                Print this card
              </label>

              <div className="id-pair-cards">
                {mode !== 'back' && (
                  <IdCard
                    r={r}
                    photo={r.photo_path ? urls[r.photo_path] : undefined}
                    qr={qrs[r.id]}
                    kids={kidsByParent[r.id]}
                    address={settings.return_line.trim() || ADDRESS}
                  />
                )}

                {mode !== 'front' && (
                  <CardBack
                    s={settings}
                    role={r.role}
                    signature={signatureUrl}
                    stamp={stampUrl}
                  />
                )}
              </div>
            </div>
          ))}
        </div>

        {shown.length === 0 && (
          <p className="no-print rounded border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
            No one matches. Try another class or clear the search.
          </p>
        )}
      </main>
    </div>
  );
}
