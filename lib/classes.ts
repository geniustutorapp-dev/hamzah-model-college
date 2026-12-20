// The classes offered at the school, in order. Add or remove entries here and every screen follows.
export const CLASSES = [
  'Creche',
  'Kindergarten 1',
  'Kindergarten 2',
  'Nursery 1',
  'Nursery 2',
  'Basic 1',
  'Basic 2',
  'Basic 3',
  'Basic 4',
  'Basic 5',
  'Basic 6',
  'JSS 1',
  'JSS 2',
  'JSS 3',
  'SS1 Science',
  'SS1 Business',
  'SS1 Humanities',
  'SS2 Science',
  'SS2 Business',
  'SS2 Humanities',
  'SS3 Science',
  'SS3 Business',
  'SS3 Humanities',
];

const squash = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '');

// Accepts "basic 3", "Basic3", "ss1  science" and so on; returns the official name or null.
export function matchClass(input: string): string | null {
  const key = squash(input);
  return CLASSES.find((c) => squash(c) === key) ?? null;
}
