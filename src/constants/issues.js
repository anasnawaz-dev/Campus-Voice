export const ISSUE_CATEGORIES = [
  'Hostel',
  'Mess',
  'Library',
  'WiFi/Internet',
  'Classroom',
  'Faculty',
  'Transport',
  'Sports',
  'Other',
];

export const ISSUE_STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
];

export const STATUS_STYLES = {
  Submitted: {
    badge: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200',
    dot: 'bg-slate-500',
    description: 'Received and queued for administrative review',
  },
  'Under Review': {
    badge: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
    dot: 'bg-amber-500',
    description: 'Being evaluated by the relevant campus department',
  },
  'In Progress': {
    badge: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200',
    dot: 'bg-blue-500',
    description: 'Actively being worked on by campus teams',
  },
  Resolved: {
    badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dot: 'bg-emerald-500',
    description: 'Issue has been addressed and closed',
  },
};

export const CATEGORY_STYLES = {
  Hostel: 'bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-200',
  Mess: 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-200',
  Library: 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200',
  'WiFi/Internet': 'bg-cyan-50 text-cyan-700 ring-1 ring-inset ring-cyan-200',
  Classroom: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200',
  Faculty: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
  Transport: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
  Sports: 'bg-lime-50 text-lime-700 ring-1 ring-inset ring-lime-200',
  Other: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200',
};

export const SORT_OPTIONS = [
  { value: 'latest', label: 'Latest' },
  { value: 'most_upvoted', label: 'Most Upvoted' },
];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/**
 * Validates whether an email belongs to an allowed college/academic domain.
 * Configurable via VITE_ALLOWED_EMAIL_DOMAINS (comma-separated or "*" to allow all).
 */
export function isCollegeEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  const basicRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!basicRegex.test(trimmed)) return false;

  const domain = trimmed.split('@')[1];
  const configured = import.meta.env.VITE_ALLOWED_EMAIL_DOMAINS?.trim();

  if (configured === '*') return true;

  if (configured) {
    const allowedList = configured
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    return allowedList.some((allowed) =>
      allowed.startsWith('.') ? domain.endsWith(allowed) : domain === allowed || domain.endsWith(`.${allowed}`)
    );
  }

  // Default academic domain checks (.edu, .edu.*, .ac.*, or university/college domains)
  return (
    domain.endsWith('.edu') ||
    /\.edu\.[a-z]{2,}$/.test(domain) ||
    /\.ac\.[a-z]{2,}$/.test(domain) ||
    domain.includes('college') ||
    domain.includes('university') ||
    domain.includes('univ')
  );
}
