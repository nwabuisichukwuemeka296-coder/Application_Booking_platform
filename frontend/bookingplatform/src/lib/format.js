export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CATEGORIES = ['All', 'Tutor', 'Barber', 'Photographer', 'Fitness', 'Consultant', 'Wellness'];

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const [hStr, mStr] = String(timeStr).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDateDisplay(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = String(isoDate).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getModeLabel(mode) {
  if (mode === 'in_person') return 'In-Person';
  if (mode === 'online') return 'Online';
  return 'In-Person & Online';
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getFutureDateIso(daysAhead = 1) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const CATEGORY_THEMES = {
  Tutor: { bg: '#eef2ff', text: '#4338ca', border: '#c7d2fe', solid: '#4f46e5' },
  Barber: { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa', solid: '#ea580c' },
  Photographer: { bg: '#fdf2f8', text: '#be185d', border: '#fbcfe8', solid: '#db2777' },
  Fitness: { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0', solid: '#059669' },
  Consultant: { bg: '#f5f3ff', text: '#6d28d9', border: '#ddd6fe', solid: '#7c3aed' },
  Wellness: { bg: '#f0f9ff', text: '#0369a1', border: '#bae6fd', solid: '#0284c7' },
  Other: { bg: '#f0fdfa', text: '#0f766e', border: '#99f6e4', solid: '#0d9488' },
};

export function getCategoryTheme(category) {
  return CATEGORY_THEMES[category] || CATEGORY_THEMES.Other;
}
