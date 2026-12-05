// Single source of truth for "where does this role's dashboard live".
// Shared pages (post-attendance, multi-batch scan, 404 fallback, header logo, etc.)
// use this instead of hardcoding role checks, so adding/redirecting a role
// only needs to change here.
// Canonical roles for administrators are the backend's own values.
export const ROLES = {
    SECTOR_ADMIN: 'SECTOR_ADMIN',
    SUPER_ADMIN: 'SUPER_ADMIN',
};

export const ROLE_DASHBOARD_PATHS = {
    SECTOR_ADMIN: '/admin/dashboard',
    SUPER_ADMIN: '/super-admin/dashboard',
    faculty: '/faculty/dashboard',
    guest_faculty: '/guest/dashboard',
    student: '/student/dashboard',
};

export const getDashboardPath = (role) => ROLE_DASHBOARD_PATHS[role] || '/';

// The one place roles are normalized. /api/me reports "SECTOR_ADMIN" / "SUPER_ADMIN" (authoritative); the login
// response reports every administrator as the ambiguous "admin", which is deliberately NOT mapped here: the login
// flow must resolve it through /api/me. Other roles (student, faculty, guest_faculty) pass through unchanged.
export const normalizeRole = (role) => {
    const value = String(role || '').toUpperCase();
    return value === ROLES.SUPER_ADMIN || value === ROLES.SECTOR_ADMIN ? value : role;
};
