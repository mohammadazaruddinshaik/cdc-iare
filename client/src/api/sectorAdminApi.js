// Sector Admin (role SECTOR_ADMIN) API: the sector-scoped /api/admin/* endpoints plus the shared semester-info lookup.
// Uses fetch so a per-action 5xx does not trigger the app-wide server-error screen. Errors carry { status, message, data }.
// `body` is sent as JSON; `formData` as multipart (the browser sets the Content-Type and boundary itself).
const request = async (method, path, body, formData) => {
    let response;
    try {
        response = await fetch(`${import.meta.env.VITE_BASE_URL}${path}`, {
            method,
            credentials: 'include',
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: formData ?? (body ? JSON.stringify(body) : undefined),
        });
    } catch {
        const failure = new Error('Network error. Check your connection and try again.');
        failure.status = 0;
        throw failure;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
        const failure = new Error(data.message || data.msg || data.error || `Request failed (HTTP ${response.status}).`);
        failure.status = response.status;
        failure.data = data;
        throw failure;
    }
    return data;
};

// File downloads (Excel / PDF / PNG). Resolves { blob, filename }; a failed request or an error body that came back as
// JSON/HTML is thrown as an Error ({ status, message }) and is never returned as a file.
const downloadFile = async (path, fallbackFilename) => {
    let response;
    try {
        response = await fetch(`${import.meta.env.VITE_BASE_URL}${path}`, { method: 'GET', credentials: 'include' });
    } catch {
        const failure = new Error('Network error. Check your connection and try again.');
        failure.status = 0;
        throw failure;
    }

    const contentType = response.headers.get('Content-Type') || '';
    if (!response.ok || /application\/json|text\/html/i.test(contentType)) {
        let message = '';
        try {
            const text = await response.text();
            try { const body = JSON.parse(text); message = body.message || body.msg || body.error || ''; } catch { message = /text\/html/i.test(contentType) ? '' : text.slice(0, 200); }
        } catch { /* no readable body */ }
        const failure = new Error(message || `The report could not be generated (HTTP ${response.status}).`);
        failure.status = response.ok ? 422 : response.status;
        throw failure;
    }

    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
    let filename = fallbackFilename;
    if (match) { try { filename = decodeURIComponent(match[1] || match[2]); } catch { filename = match[1] || match[2]; } }
    return { blob: await response.blob(), filename };
};

export const sectorAdminApi = {
    // GET /api/admin/dashboard-data -> { success, data: { attendanceSummary[], totalStudentCount, totalFaculty } }
    getDashboardData: () => request('GET', '/api/admin/dashboard-data'),
    // GET /api/admin/view-students/:semname -> { success, sector, count, AllStudents[] }
    getStudents: (semname) => request('GET', `/api/admin/view-students/${encodeURIComponent(semname)}`),
    // GET /api/get-sem-info?semname= -> { success, data: { semester, sector, batches[], courses[], isActive } } (only semname is sent)
    getSemesterInfo: (semname) => request('GET', `/api/get-sem-info?${new URLSearchParams({ semname })}`),
    // Faculty: GET /api/get-sem-info?semname=&sector= (the backend requires the sector for Faculty; it is the one picked from getAccessibleSectors)
    getFacultySemesterInfo: ({ semname, sector }) => request('GET', `/api/get-sem-info?${new URLSearchParams({ semname, sector })}`),
    // POST /api/admin/add-student { semname, rollno, batch } — adds an already-registered student to the sector's attendance collection
    addStudent: ({ semname, rollno, batch }) => request('POST', '/api/admin/add-student', { semname, rollno, batch }),
    // PATCH /api/admin/update-student { semname, rollno, newBatch } — the batch is the only editable field
    updateStudent: ({ semname, rollno, newBatch }) => request('PATCH', '/api/admin/update-student', { semname, rollno, newBatch }),
    // DELETE /api/admin/delete-student { semname, rollno, batch } — removes from the attendance collection; master registry unchanged
    deleteStudent: ({ semname, rollno, batch }) => request('DELETE', '/api/admin/delete-student', { semname, rollno, batch }),

    // System administration (sector-scoped)
    // GET /api/admin/getcollections -> { success, sector, totalCollections, collections: [{ collectionName, semester, sector, batch, documents }], batches: { [semester]: [{ batch, collectionName, documents }] } }
    getCollections: () => request('GET', '/api/admin/getcollections'),
    // POST /api/admin/create-sem { semname, batches } — links batches (creates this sector's attendance collections) for an existing semester
    linkBatches: ({ semname, batches }) => request('POST', '/api/admin/create-sem', { semname, batches }),
    // PATCH /api/admin/modify-collection { semname, batch, courses } — overwrites the courses of one attendance collection -> { success, msg, ... }
    modifyCollection: ({ semname, batch, courses }) => request('PATCH', '/api/admin/modify-collection', { semname, batch, courses }),
    // DELETE /api/admin/deletecollections { collectionNames: [] } — always an array, even for one collection
    deleteCollections: ({ collectionNames }) => request('DELETE', '/api/admin/deletecollections', { collectionNames }),
    // POST /api/admin/addstudents/upload (multipart: collectionName, courses (JSON string), file)
    uploadStudents: ({ collectionName, courses, file }) => {
        const formData = new FormData();
        formData.append('collectionName', collectionName);
        formData.append('courses', JSON.stringify(courses));
        formData.append('file', file);
        return request('POST', '/api/admin/addstudents/upload', null, formData);
    },

    // Timetables (sector comes from the session; none of these send a sector)
    // POST /api/admin/createtimetable { sem, batch, weekSchedule } -> { success, message, timetable }
    createTimetable: ({ sem, batch, weekSchedule }) => request('POST', '/api/admin/createtimetable', { sem, batch, weekSchedule }),
    // PATCH /api/admin/modifytimetable { sem, batch, weekSchedule } -> { success, message, timetable }
    modifyTimetable: ({ sem, batch, weekSchedule }) => request('PATCH', '/api/admin/modifytimetable', { sem, batch, weekSchedule }),
    // GET /api/admin/gettimetable?sem=&batch= -> { success, sector, timeTable: { sem, sector, batch, weekSchedule } }
    getTimetable: ({ sem, batch }) => request('GET', `/api/admin/gettimetable?${new URLSearchParams({ sem, batch })}`),
    // GET /api/admin/get-all-timetables -> { success, sector, count, data: [{ semester, batches: [{ sem, batch, weekSchedule, ... }] }] }
    getAllTimetables: () => request('GET', '/api/admin/get-all-timetables'),
    // DELETE /api/admin/delete-timetable { sem, batch } -> { success, message, deletedData }
    deleteTimetable: ({ sem, batch }) => request('DELETE', '/api/admin/delete-timetable', { sem, batch }),

    // Mark Attendance (Sector Admin): the backend resolves the sector from the session, so none is ever sent.
    // GET /api/students-by-batch?semname=&batch= -> { success, semester, sector, batch, total, students: ["<rollno>", ...] }
    getStudentsByBatch: ({ semname, batch }) => request('GET', `/api/students-by-batch?${new URLSearchParams({ semname, batch })}`),
    // POST /api/attendance-session-post { semname, course, students, batch, date, status: "present" }
    //   -> { success, message, presentCount, absentCount, updatedCount, ... }; success:false (e.g. already posted) is thrown as an Error carrying { status, message, data }
    postAttendanceSession: ({ semname, course, students, batch, date }) => request('POST', '/api/attendance-session-post', { semname, course, students, batch, date, status: 'present' }),
    // Faculty: POST /api/attendance-session-post { semname, course, students, batch, date, sector, status: "present" } (sector = the one picked from getAccessibleSectors)
    postFacultyAttendanceSession: ({ semname, course, students, batch, date, sector }) => request('POST', '/api/attendance-session-post', { semname, course, students, batch, date, sector, status: 'present' }),
    // Single-batch QR attendance. Role-explicit on purpose: the Sector Admin helpers cannot carry a sector at all.
    // Sector Admin: GET /api/students-by-batch?semname=&batch= (the backend resolves the sector)
    //   (getStudentsByBatch above). Faculty: the sector is the one picked from getAccessibleSectors.
    // GET /api/students-by-batch?semname=&batch=&sector=
    getFacultyStudentsByBatch: ({ semname, batch, sector }) => request('GET', `/api/students-by-batch?${new URLSearchParams({ semname, batch, sector })}`),
    // POST /api/attendance-mark-qr { semname, batch, date, course, presentMap } -> { success, message, presentCount, absentCount, mismatchedStudents, ... }
    postAttendanceMarkQr: ({ semname, batch, date, course, presentMap }) => request('POST', '/api/attendance-mark-qr', { semname, batch, date, course, presentMap }),
    // POST /api/attendance-mark-qr { semname, batch, date, course, sector, presentMap }
    postFacultyAttendanceMarkQr: ({ semname, batch, date, course, sector, presentMap }) => request('POST', '/api/attendance-mark-qr', { semname, batch, date, course, sector, presentMap }),
    // POST /api/backup-att { studentRolls, batch, sem, session, date } -> { success, message, data: { ..., studentsRecorded } }
    backupAttendance: ({ studentRolls, batch, sem, session, date }) => request('POST', '/api/backup-att', { studentRolls, batch, sem, session, date }),
    // POST /api/backup-att { studentRolls, batch, sem, sector, session, date }
    backupFacultyAttendance: ({ studentRolls, batch, sem, sector, session, date }) => request('POST', '/api/backup-att', { studentRolls, batch, sem, sector, session, date }),
    // Per-batch course config for the QR attendance screens, in the { name, availableCourses } shape those screens use,
    // built from GET /api/get-sem-info?semname= (every batch of a semester shares its course list).
    getSemesterBatchConfig: (semname) => request('GET', `/api/get-sem-info?${new URLSearchParams({ semname })}`).then(({ data }) => {
        const courses = Array.isArray(data?.courses) ? data.courses : [];
        return (Array.isArray(data?.batches) ? data.batches : []).map((name) => ({ name, availableCourses: courses }));
    }),

    // Attendance records (sector comes from the session; none of these send a sector)
    // GET /api/admin/get-students-for-attendance-updation?semname&batch&date&course&status -> { success, ..., students: ["<rollno>", ...] }
    getStudentsForAttendanceUpdation: ({ semname, batch, date, course, status }) => request('GET', `/api/admin/get-students-for-attendance-updation?${new URLSearchParams({ semname, batch, date, course, status })}`),
    // PATCH /api/admin/handle-update-attendance { semname, course, students, batch, date, status } -> { success, message, updatedCount, ... }
    handleUpdateAttendance: ({ semname, course, students, batch, date, status }) => request('PATCH', '/api/admin/handle-update-attendance', { semname, course, students, batch, date, status }),
    // DELETE /api/admin/delete-attendance-log { semname, batch, date, course } -> { success, message, updatedCount, ... }
    deleteAttendanceLog: ({ semname, batch, date, course }) => request('DELETE', '/api/admin/delete-attendance-log', { semname, batch, date, course }),

    // Reports (file downloads). Only the batch-wise report needs a sector; the others must not send one.
    // GET /api/accessible-sectors -> { success, role, data: { [semester]: ["<sector>", ...] } }
    getAccessibleSectors: () => request('GET', '/api/accessible-sectors'),
    // Sector Admin: GET /api/view-students?semname= -> { success, semname, sector, AllStudents: [...] } (no sector is sent)
    getViewAttendanceStudents: ({ semname }) => request('GET', `/api/view-students?${new URLSearchParams({ semname })}`),
    // Faculty: GET /api/view-students?semname=&sector= (sector is the one picked from getAccessibleSectors)
    getFacultyViewAttendanceStudents: ({ semname, sector }) => request('GET', `/api/view-students?${new URLSearchParams({ semname, sector })}`),
    // GET /api/admin/session-attendance-report-excel/?semname&date&session&format=excel
    downloadSessionAttendanceReportExcel: ({ semname, date, session }) => downloadFile(`/api/admin/session-attendance-report-excel/?${new URLSearchParams({ semname, date, session, format: 'excel' })}`, `session-attendance-${semname}-${date}-${session}.xlsx`),
    // GET /api/admin/session-attendance-report-pdf/?semname&date&session&format=pdf
    downloadSessionAttendanceReportPdf: ({ semname, date, session }) => downloadFile(`/api/admin/session-attendance-report-pdf/?${new URLSearchParams({ semname, date, session, format: 'pdf' })}`, `session-attendance-${semname}-${date}-${session}.pdf`),
    // Sector Admin batch-wise: the backend resolves the sector from the session, so none is sent.
    // GET /api/attendance-report-excel?semname&batch&date&session
    downloadBatchAttendanceReportExcel: ({ semname, batch, date, session }) => downloadFile(`/api/attendance-report-excel?${new URLSearchParams({ semname, batch, date, session })}`, `batch-attendance-${semname}-${batch}-${date}-${session}.xlsx`),
    // GET /api/attendance-report-pdf?semname&batch&date&session
    downloadBatchAttendanceReportPdf: ({ semname, batch, date, session }) => downloadFile(`/api/attendance-report-pdf?${new URLSearchParams({ semname, batch, date, session })}`, `batch-attendance-${semname}-${batch}-${date}-${session}.pdf`),
    // Faculty batch-wise: sector is the one picked from getAccessibleSectors.
    // GET /api/attendance-report-excel?semname&batch&date&session&sector
    downloadFacultyBatchAttendanceReportExcel: ({ semname, batch, date, session, sector }) => downloadFile(`/api/attendance-report-excel?${new URLSearchParams({ semname, batch, date, session, sector })}`, `batch-attendance-${semname}-${batch}-${date}-${session}.xlsx`),
    // GET /api/attendance-report-pdf?semname&batch&date&session&sector
    downloadFacultyBatchAttendanceReportPdf: ({ semname, batch, date, session, sector }) => downloadFile(`/api/attendance-report-pdf?${new URLSearchParams({ semname, batch, date, session, sector })}`, `batch-attendance-${semname}-${batch}-${date}-${session}.pdf`),
    // GET /api/admin/monthly-attendance-report-excel?semname&from&to
    downloadMonthlyAttendanceReport: ({ semname, from, to }) => downloadFile(`/api/admin/monthly-attendance-report-excel?${new URLSearchParams({ semname, from, to })}`, `monthly-attendance-${semname}-${from}-to-${to}.xlsx`),
    // GET /api/admin/combined-attendance-report?date&format=png
    downloadCombinedAttendanceSummary: ({ date }) => downloadFile(`/api/admin/combined-attendance-report?${new URLSearchParams({ date, format: 'png' })}`, `cdc-day-attendance-summary-${date}.png`),

    // Attendance backups (no sector is sent; the backend resolves it)
    // GET /api/admin/get-all-backups -> { success, message, totalSemesters, totalSectors, totalBatches, data: { [sem]: { sectors: { [sector]: { batches: { [batch]: { FN: { [date]: { presentCount, rollnos } }, AN: {...} } } } } } } }
    //   "No backup attendance records found." comes back as success:false and is thrown as an Error carrying { status, message, data }.
    getAllBackups: () => request('GET', '/api/admin/get-all-backups'),
    // DELETE /api/admin/delete-backup { sem, batch, session, date } -> { success, message, data: { sem, sector, batch, session, date } }
    deleteBackup: ({ sem, batch, session, date }) => request('DELETE', '/api/admin/delete-backup', { sem, batch, session, date }),

    // Faculty (sector-scoped)
    // GET /api/admin/view-faculty -> { success, sector, count, faculty: [{ facultyid, name, email, branch, designation, batches: { [sem]: string[] } }] }
    getFaculty: () => request('GET', '/api/admin/view-faculty'),
    // POST /api/admin/add-faculty { facultyid, sem, batches } — assigns a faculty member to batches of one semester in this sector
    addFaculty: ({ facultyid, sem, batches }) => request('POST', '/api/admin/add-faculty', { facultyid, sem, batches }),
    // PATCH /api/admin/update-faculty { facultyid, sem, batches } — replaces the batches for ONE semester
    updateFaculty: ({ facultyid, sem, batches }) => request('PATCH', '/api/admin/update-faculty', { facultyid, sem, batches }),
    // DELETE /api/admin/delete-faculty { facultyid } — sector-level removal; the backend decides which assignments go
    deleteFaculty: ({ facultyid }) => request('DELETE', '/api/admin/delete-faculty', { facultyid }),
};
