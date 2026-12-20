// Students and parents without email sign in with an ID (e.g. an admission number).
// Supabase Auth needs an email, so the ID is mapped to a private, never-mailed address.
export const AUTH_DOMAIN = 'users.hamzah.example';

export function normalizeLoginId(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

export function toAuthEmail(identifier: string) {
  const v = identifier.trim();
  if (v.includes('@')) return v.toLowerCase();
  return `${normalizeLoginId(v)}@${AUTH_DOMAIN}`;
}
