import api from './axiosConfig';

// All requests go through the shared axios instance (baseURL = VITE_BASE_URL, withCredentials = true).

export const isAuthError = (error) => [401, 403].includes(error?.response?.status);

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
    if (error?.response) return error.response.data?.message || fallback;
    return error?.message || fallback;
};

const unwrap = (response) => {
    const body = response.data;
    if (!body || body.success === false) {
        const failure = new Error(body?.message || 'Request failed.');
        failure.response = { status: response.status, data: body };
        throw failure;
    }
    return body;
};

export const dashboardApi = {
    get: () => api.get('/api/sadmin/get-dashboard-data').then(unwrap),
};

export const sectorApi = {
    list: () => api.get('/api/sadmin/sector').then(unwrap),
    get: (id) => api.get(`/api/sadmin/sector/${encodeURIComponent(id)}`).then(unwrap),
    create: (payload) => api.post('/api/sadmin/sector/', payload).then(unwrap),
    remove: (id) => api.delete(`/api/sadmin/sector/${encodeURIComponent(id)}`).then(unwrap),
};

export const adminApi = {
    list: () => api.get('/api/sadmin/').then(unwrap),
    get: (adminId) => api.get(`/api/sadmin/${encodeURIComponent(adminId)}`).then(unwrap),
    create: (payload) => api.post('/api/sadmin/create', payload).then(unwrap),
    update: (adminId, changes) => api.patch(`/api/sadmin/${encodeURIComponent(adminId)}`, changes).then(unwrap),
    remove: (adminId) => api.delete(`/api/sadmin/${encodeURIComponent(adminId)}`).then(unwrap),
};

// Student registry. Uses fetch (not the shared axios instance) so an expected per-action 5xx does not
// trigger the app-wide server-error screen; callers receive an Error carrying { status, message }.
const studentRequest = async (method, path, body) => {
    let response;
    try {
        response = await fetch(`${import.meta.env.VITE_BASE_URL}/api/sadmin/students${path}`, {
            method,
            credentials: 'include',
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined,
        });
    } catch {
        const failure = new Error('Network error. Check your connection and try again.');
        failure.status = 0;
        throw failure;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
        const failure = new Error(data.message || data.error || `Request failed (HTTP ${response.status}).`);
        failure.status = response.status;
        throw failure;
    }
    return data;
};

export const studentApi = {
    // GET /api/sadmin/students?semname&page&limit[&search][&branch][&section]
    list: ({ semname, page, limit, search, branch, section }) => {
        const params = new URLSearchParams({ semname, page, limit });
        if (search) params.set('search', search);
        if (branch) params.set('branch', branch);
        if (section) params.set('section', section);
        return studentRequest('GET', `?${params}`);
    },
    // GET /api/sadmin/students/get-student?semname&rollno
    get: (semname, rollno) => studentRequest('GET', `/get-student?${new URLSearchParams({ semname, rollno })}`),
    // POST /api/sadmin/students { semname, rollno, name, branch, section }
    create: (payload) => studentRequest('POST', '', payload),
    // PATCH /api/sadmin/students/update { semname, rollno, ...changedFields(name|email|branch|section) }
    update: (semname, rollno, changes) => studentRequest('PATCH', '/update', { semname, rollno, ...changes }),
    // DELETE /api/sadmin/students/delete { semname, rollno }
    remove: (semname, rollno) => studentRequest('DELETE', '/delete', { semname, rollno }),
};

// Faculty registry. Errors carry { status, message, data } so callers can render structured upload failures.
const facultyRequest = async (method, path, { json, formData } = {}) => {
    let response;
    try {
        response = await fetch(`${import.meta.env.VITE_BASE_URL}/api/sadmin/faculty${path}`, {
            method,
            credentials: 'include',
            // For FormData the browser sets the multipart Content-Type (with boundary) itself.
            headers: json ? { 'Content-Type': 'application/json' } : undefined,
            body: formData ?? (json ? JSON.stringify(json) : undefined),
        });
    } catch {
        const failure = new Error('Network error. Check your connection and try again.');
        failure.status = 0;
        throw failure;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
        const failure = new Error(data.message || data.error || `Request failed (HTTP ${response.status}).`);
        failure.status = response.status;
        failure.data = data;
        throw failure;
    }
    return data;
};

export const facultyApi = {
    // GET /api/sadmin/faculty?page&limit[&search]
    getAll: ({ page, limit, search }) => {
        const params = new URLSearchParams({ page, limit });
        if (search) params.set('search', search);
        return facultyRequest('GET', `?${params}`);
    },
    // POST /api/sadmin/faculty { facultyid, name, branch, email } — exactly these four fields
    create: ({ facultyid, name, branch, email }) => facultyRequest('POST', '', { json: { facultyid, name, branch, email } }),
    // GET /api/sadmin/faculty/get-faculty?facultyid
    getById: (facultyid) => facultyRequest('GET', `/get-faculty?${new URLSearchParams({ facultyid })}`),
    // PATCH /api/sadmin/faculty/update { facultyid, ...changedFields(name|branch|email|designation) }
    update: (facultyid, changes) => facultyRequest('PATCH', '/update', { json: { facultyid, ...changes } }),
    // DELETE /api/sadmin/faculty/delete { facultyid }
    delete: (facultyid) => facultyRequest('DELETE', '/delete', { json: { facultyid } }),
    // POST /api/sadmin/faculty/upload — multipart, file field name "file"
    upload: (file) => {
        const formData = new FormData();
        formData.append('file', file);
        return facultyRequest('POST', '/upload', { formData });
    },
};
