/**
 * LocalStorage-backed Demo Store used ONLY when VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY are not yet configured in .env.
 * Allows instant local previewing of both Student and Admin workflows.
 */

const STORAGE_KEY = 'campusvoice_demo_v1';

const DEMO_USERS = {
  student: {
    id: 'demo-student-1',
    email: 'aarav.sharma@university.edu',
    full_name: 'Aarav Sharma',
    role: 'student',
  },
  student2: {
    id: 'demo-student-2',
    email: 'maya.patel@university.edu',
    full_name: 'Maya Patel',
    role: 'student',
  },
  admin: {
    id: 'demo-admin-1',
    email: 'dean.office@university.edu',
    full_name: 'Campus Operations Admin',
    role: 'admin',
  },
};

const now = Date.now();
const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

const INITIAL_STATE = {
  currentUserId: null,
  users: [DEMO_USERS.student, DEMO_USERS.student2, DEMO_USERS.admin],
  issues: [
    {
      id: 'issue-101',
      user_id: 'demo-student-2',
      title: 'WiFi drops every 15 minutes in North Hostel Block C',
      description:
        'For the past four days, the campus WiFi access point on the 3rd floor of Block C disconnects every 15-20 minutes, making online quizzes and evening lab submissions nearly impossible.',
      category: 'WiFi/Internet',
      status: 'In Progress',
      image_url: null,
      is_anonymous: false,
      admin_note: 'IT Infrastructure team has ordered a replacement Aruba AP and scheduled installation for tomorrow at 10 AM.',
      created_at: hoursAgo(6),
      updated_at: hoursAgo(2),
    },
    {
      id: 'issue-102',
      user_id: 'demo-student-1',
      title: 'Broken water cooler on 2nd floor of Central Library',
      description:
        'The drinking water dispenser near the quiet reading wing has been leaking onto the floor and dispenses warm water. Students have to go down to the ground floor every time.',
      category: 'Library',
      status: 'Under Review',
      image_url: null,
      is_anonymous: false,
      admin_note: 'Forwarded to Facilities Maintenance for compressor inspection.',
      created_at: hoursAgo(18),
      updated_at: hoursAgo(10),
    },
    {
      id: 'issue-103',
      user_id: 'demo-student-2',
      title: 'Hygiene concern in Mess Hall 2 evening counter',
      description:
        'Serving trays were not properly dried during dinner rush yesterday and two soup ladles were missing handles. Requesting regular supervision before meal service starts.',
      category: 'Mess',
      status: 'Submitted',
      image_url: null,
      is_anonymous: true,
      admin_note: null,
      created_at: hoursAgo(3),
      updated_at: hoursAgo(3),
    },
    {
      id: 'issue-104',
      user_id: 'demo-student-1',
      title: 'Shuttle bus 8:30 AM from Metro Gate consistently overloaded',
      description:
        'At least 20 students are left waiting at the Metro Gate stop every morning because the single 32-seater shuttle fills up immediately. Adding a second morning trip would help everyone reach 9 AM lectures on time.',
      category: 'Transport',
      status: 'Resolved',
      image_url: null,
      is_anonymous: false,
      admin_note: 'Added an extra 8:20 AM & 8:35 AM shuttle loop effective Monday.',
      created_at: hoursAgo(72),
      updated_at: hoursAgo(12),
    },
    {
      id: 'issue-105',
      user_id: 'demo-student-2',
      title: 'Projector flickering in Lecture Hall LH-204',
      description:
        'The HDMI cable and ceiling projector in LH-204 flicker green whenever slides have dark backgrounds, affecting CS302 and EC201 morning lectures.',
      category: 'Classroom',
      status: 'Submitted',
      image_url: null,
      is_anonymous: false,
      admin_note: null,
      created_at: hoursAgo(30),
      updated_at: hoursAgo(30),
    },
  ],
  upvotes: [
    { issue_id: 'issue-101', user_id: 'demo-student-1' },
    { issue_id: 'issue-101', user_id: 'demo-student-2' },
    { issue_id: 'issue-102', user_id: 'demo-student-1' },
    { issue_id: 'issue-103', user_id: 'demo-student-1' },
    { issue_id: 'issue-104', user_id: 'demo-student-1' },
    { issue_id: 'issue-104', user_id: 'demo-student-2' },
  ],
  comments: [
    {
      id: 'comment-1',
      issue_id: 'issue-101',
      user_id: 'demo-student-1',
      content: 'Facing the exact same drop on 2nd floor too, especially around 9 PM.',
      is_official: false,
      created_at: hoursAgo(4),
    },
    {
      id: 'comment-2',
      issue_id: 'issue-101',
      user_id: 'demo-admin-1',
      content: 'We verified packet loss on AP-C3. Replacement hardware is arriving tomorrow morning.',
      is_official: true,
      created_at: hoursAgo(2),
    },
    {
      id: 'comment-3',
      issue_id: 'issue-104',
      user_id: 'demo-admin-1',
      content: 'Second bus has been assigned to the Metro Gate route starting Monday.',
      is_official: true,
      created_at: hoursAgo(12),
    },
  ],
};

export function loadDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_STATE));
      return structuredClone(INITIAL_STATE);
    }
    return JSON.parse(raw);
  } catch {
    return structuredClone(INITIAL_STATE);
  }
}

export function saveDemoState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function getDemoProfiles() {
  return DEMO_USERS;
}
