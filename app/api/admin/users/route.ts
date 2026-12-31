import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomInt } from 'crypto';
import { AUTH_DOMAIN, normalizeLoginId } from '@/lib/loginId';
import { matchClass } from '@/lib/classes';

type Role = 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent';
const ALL_ROLES: Role[] = ['super_admin', 'admin', 'teacher', 'student', 'parent'];
const ADMIN_CAN_CREATE: Role[] = ['teacher', 'student', 'parent'];
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ23456789';

function tempPassword() {
  let p = '';
  for (let i = 0; i < 10; i++) p += ALPHABET[randomInt(ALPHABET.length)];
  return p;
}
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

interface NewUser {
  role: Role;
  full_name: string;
  email?: string;
  class_name?: string;
  children?: string; // parents: children's Portal IDs separated by ; or ,
}

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return fail('Server is missing SUPABASE_SERVICE_ROLE_KEY. Add it in Vercel and redeploy.', 500);
  }

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return fail('Not signed in.', 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: authData, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !authData.user) return fail('Session expired. Sign in again.', 401);

  const { data: caller } = await admin.from('profiles').select('role, is_active').eq('id', authData.user.id).maybeSingle();
  if (!caller || caller.is_active === false || !['admin', 'super_admin'].includes(caller.role)) {
    return fail('You do not have permission to manage users.', 403);
  }
  const isSuper = caller.role === 'super_admin';
  const creatable: Role[] = isSuper ? ALL_ROLES : ADMIN_CAN_CREATE;

  let body: any;
  try {
    body = await req.json();
  } catch {
    return fail('Invalid request.', 400);
  }

  // ---------------- reset password ----------------
  if (body.action === 'reset') {
    const { data: target } = await admin.from('profiles').select('id, role').eq('id', body.user_id).maybeSingle();
    if (!target) return fail('User not found.', 404);
    if (!isSuper && !ADMIN_CAN_CREATE.includes(target.role)) {
      return fail('Only a super admin can reset an administrator.', 403);
    }
    const password = tempPassword();
    const { error } = await admin.auth.admin.updateUserById(target.id, { password });
    if (error) return fail(error.message, 400);
    await admin.from('profiles').update({ must_change_password: true }).eq('id', target.id);
    return NextResponse.json({ temp_password: password });
  }

  // ---------------- create users ----------------
  const users: NewUser[] = Array.isArray(body.users) ? body.users : [];
  if (!users.length) return fail('No users supplied.', 400);
  if (users.length > 50) return fail('Send at most 50 users per request.', 400);

  const results: any[] = [];

  for (const u of users) {
    const name = (u.full_name || '').trim();
    const row = { full_name: name };
    try {
      if (!name) throw new Error('Full name is required.');
      if (!creatable.includes(u.role)) throw new Error('You cannot create this role.');

      const email = (u.email || '').trim().toLowerCase();
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Email is not valid.');

      let className: string | null = null;
      if (u.role === 'student') {
        const matched = matchClass((u.class_name || '').trim());
        if (!matched) throw new Error('Choose a valid class, for example Basic 3, JSS 1 or SS1 Science.');
        className = matched;
      }

      const { data: portalId, error: idErr } = await admin.rpc('next_portal_id', { p_role: u.role });
      if (idErr || !portalId) throw new Error(idErr?.message || 'Could not create a Portal ID.');

      const password = tempPassword();
      const { data: created, error: cErr } = await admin.auth.admin.createUser({
        email: `${normalizeLoginId(portalId)}@${AUTH_DOMAIN}`,
        password,
        email_confirm: true,
        user_metadata: { full_name: name },
      });
      if (cErr || !created.user) throw new Error(cErr?.message || 'Could not create account.');

      const { error: pErr } = await admin.from('profiles').upsert({
        id: created.user.id,
        full_name: name,
        email: u.role === 'student' ? null : email || null,
        role: u.role,
        admission_number: u.role === 'student' ? portalId : null,
        login_id: portalId,
        id_number: portalId,
        class_name: className,
        must_change_password: true,
        is_active: true,
      });
      if (pErr) {
        await admin.auth.admin.deleteUser(created.user.id);
        throw new Error(pErr.message);
      }

      // Parents: link children by Portal ID
      let note = '';
      if (u.role === 'parent' && (u.children || '').trim()) {
        const nums = u.children!.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
        const { data: kids } = await admin.from('profiles').select('id, admission_number').in('admission_number', nums);
        const found = kids || [];
        if (found.length) {
          await admin.from('parent_students').insert(found.map((k) => ({ parent_id: created.user!.id, student_id: k.id })));
        }
        const missing = nums.filter((n) => !found.some((k) => k.admission_number === n));
        if (missing.length) note = `Child not found: ${missing.join(', ')}`;
      }

      results.push({ ...row, ok: true, login_id: portalId, temp_password: password, note });
    } catch (e: any) {
      results.push({ ...row, ok: false, error: e?.message || 'Failed.' });
    }
  }

  return NextResponse.json({ results });
}
