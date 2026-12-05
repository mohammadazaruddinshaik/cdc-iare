import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeft, DatabaseBackup, Trash2, Loader2, AlertTriangle,
    CalendarDays, Layers, Users, RefreshCw, Inbox,
    Search, X, ShieldCheck, Eye, Send, BookOpen, CheckCircle2, AlertCircle,
    UserCheck, UserX
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext';
import { sectorAdminApi } from '../../api/sectorAdminApi';

// --- Toast ---
const Toast = ({ message, type, onDismiss }) => {
    useEffect(() => {
        const timer = setTimeout(onDismiss, 5000);
        return () => clearTimeout(timer);
    }, [onDismiss]);

    const typeStyle = type === 'error' ? 'bg-red-500' : 'bg-emerald-500';
    return (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-5 py-3 text-white rounded-lg shadow-xl text-sm font-semibold z-[100] ${typeStyle}`}>
            {message}
        </div>
    );
};

// Semesters are roman numerals; sort them by value (VIII before IX), unknown labels last.
const SEM_ORDER = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const compareSem = (a, b) => ((SEM_ORDER.indexOf(a) + 1) || 99) - ((SEM_ORDER.indexOf(b) + 1) || 99) || a.localeCompare(b);

const formatDate = (dateStr) => {
    try {
        const d = new Date(`${dateStr}T00:00:00`);
        if (Number.isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
        return dateStr;
    }
};

const calculatePercentage = (present, total) => {
    if (!total || total === 0) return 0;
    return Math.round((present / total) * 100);
};

// Same donut-ring treatment as the QR PostAttendancePage summary screen, so a posted result
// here feels like the same product instead of a bare toast.
const CircularProgress = ({ percentage, size = 120, strokeWidth = 10 }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percentage / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="transform -rotate-90">
                <circle cx={size / 2} cy={size / 2} r={radius} stroke="#E2E8F0" strokeWidth={strokeWidth} fill="transparent" />
                <circle cx={size / 2} cy={size / 2} r={radius} stroke="url(#postGradient)" strokeWidth={strokeWidth} fill="transparent" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-1000 ease-out" />
                <defs><linearGradient id="postGradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#34D399" /><stop offset="100%" stopColor="#059669" /></linearGradient></defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-gray-800 tracking-tight">{percentage}%</span>
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Present</span>
            </div>
        </div>
    );
};

const SessionBadge = ({ session }) => {
    const isFN = session === 'FN';
    return (
        <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full border whitespace-nowrap ${isFN ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
            {isFN ? 'Forenoon' : 'Afternoon'}
        </span>
    );
};

// --- Roll Number Preview Modal ---
// Purpose: this is the ONLY place roll numbers are ever shown. The table just shows a count.
const RollPreviewModal = ({ record, onClose }) => (
    <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-[999] p-4" onClick={onClose}>
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
                <div>
                    <h3 className="text-base font-bold text-gray-900">Sem {record.sem} · {record.sector.toUpperCase()} · {record.batch}</h3>
                    <p className="text-xs text-gray-400 font-medium mt-0.5">{formatDate(record.date)} &middot; {record.session === 'FN' ? 'Forenoon' : 'Afternoon'}</p>
                </div>
                <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
                    <X size={18} />
                </button>
            </div>
            <div className="px-6 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-2">
                <Users size={14} className="text-gray-500" />
                <span className="text-sm font-bold text-gray-700">{record.presentCount} student{record.presentCount === 1 ? '' : 's'}</span>
            </div>
            <div className="px-6 py-4 overflow-y-auto">
                {record.rollnos.length === 0 ? (
                    <p className="text-sm text-gray-400 font-medium text-center py-6">No roll numbers recorded.</p>
                ) : (
                    <div className="flex flex-wrap gap-2">
                        {record.rollnos.map((roll, i) => (
                            <span key={i} className="bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-mono font-bold text-gray-700">{roll}</span>
                        ))}
                    </div>
                )}
            </div>
        </div>
    </div>
);

// --- Delete Confirmation Modal ---
const DeleteConfirmationModal = ({ target, onClose, onConfirm, isDeleting }) => {
    const [confirmInput, setConfirmInput] = useState('');
    const isMatch = confirmInput.trim().toLowerCase() === 'delete';
    const details = [
        ['Semester', target.sem],
        ['Sector', target.sector.toUpperCase()],
        ['Batch', target.batch],
        ['Session', `${target.session} · ${target.session === 'FN' ? 'Forenoon' : 'Afternoon'}`],
        ['Date', formatDate(target.date)],
        ['Present', `${target.presentCount} student${target.presentCount === 1 ? '' : 's'}`],
    ];

    return (
        <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center z-[999] p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-y-auto p-6 sm:p-8">
                <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-5 mx-auto">
                    <Trash2 size={28} />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-1 text-center">Delete Attendance Backup?</h3>
                <p className="text-gray-500 text-sm mb-5 text-center">This backup record will be permanently removed.</p>
                <div className="grid grid-cols-2 gap-3 mb-5">
                    {details.map(([label, value]) => (
                        <div key={label} className="min-w-0 rounded-xl border border-red-100 bg-red-50/50 px-4 py-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-red-400">{label}</p>
                            <p className="mt-0.5 text-sm font-bold text-gray-900 break-words">{value}</p>
                        </div>
                    ))}
                </div>
                <p className="text-sm text-gray-500 mb-3 text-center">Type <span className="font-bold text-red-600">"delete"</span> to confirm.</p>
                <input
                    type="text"
                    placeholder="Type delete..."
                    value={confirmInput}
                    onChange={(e) => setConfirmInput(e.target.value)}
                    disabled={isDeleting}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl mb-4 text-center font-bold focus:border-red-500 outline-none focus:ring-2 focus:ring-red-100 transition-all disabled:bg-gray-50"
                    autoFocus
                    autoComplete="off"
                />
                <div className="flex flex-col-reverse sm:flex-row gap-3">
                    <button onClick={onClose} disabled={isDeleting} className="flex-1 py-3 rounded-xl font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-60">
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={!isMatch || isDeleting}
                        className={`flex-[1.5] py-3 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 ${isMatch ? 'bg-red-600 hover:bg-red-700 shadow-lg shadow-red-500/20' : 'bg-gray-300 cursor-not-allowed'}`}
                    >
                        {isDeleting ? <><Loader2 className="animate-spin" size={18} /> Deleting...</> : 'Confirm Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Post Attendance Modal ---
// Course is never guessed — it's whatever the admin explicitly picks from this batch's
// course list for the semester (GET /api/get-sem-info?semname=).
const PostAttendanceModal = ({ target, onClose, onConfirm, isPosting }) => {
    const [course, setCourse] = useState('');
    const hasCourses = target.candidates.length > 0;

    return (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center z-[999] p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 sm:p-8">
                <div className="w-14 h-14 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mb-5 mx-auto">
                    <Send size={24} />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-1 text-center">Post Attendance</h3>
                <p className="text-gray-500 text-sm mb-5 text-center">
                    Sem {target.record.sem} · {target.record.batch} · {target.record.session === 'FN' ? 'Forenoon' : 'Afternoon'} · {formatDate(target.record.date)}
                </p>

                <div className="bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500 uppercase">Students to mark present</span>
                    <span className="text-sm font-black text-gray-800">{target.record.presentCount}</span>
                </div>
                <p className="flex items-start gap-1.5 text-[11px] text-gray-400 font-medium mb-4 px-1">
                    <AlertCircle size={12} className="mt-0.5 shrink-0" />
                    Every other enrolled student in this batch will be marked absent for this course on this date.
                </p>

                <label className="text-xs font-bold text-gray-500 uppercase mb-1.5 block">Course</label>
                {hasCourses ? (
                    <select
                        value={course}
                        onChange={(e) => setCourse(e.target.value)}
                        className="w-full bg-gray-50 border-2 border-gray-200 rounded-xl py-3 px-4 font-bold text-gray-700 outline-none focus:border-indigo-400 transition-all mb-1"
                        autoFocus
                    >
                        <option value="">Select course...</option>
                        {target.candidates.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                ) : (
                    <>
                        <div className="flex items-center gap-2 bg-gray-100 border border-gray-200 rounded-xl px-4 py-3 mb-1 opacity-70 cursor-not-allowed" aria-disabled="true">
                            <BookOpen size={16} className="text-gray-400" />
                            <span className="text-sm font-bold text-gray-400">No courses configured</span>
                        </div>
                        <p className="flex items-center gap-1.5 text-[11px] text-amber-600 font-semibold mb-1">
                            <AlertCircle size={12} />
                            Sem {target.record.sem} has no courses configured.
                        </p>
                    </>
                )}

                <div className="flex gap-3 mt-5">
                    <button onClick={onClose} disabled={isPosting} className="flex-1 py-3 rounded-xl font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50">
                        Cancel
                    </button>
                    <button
                        onClick={() => onConfirm(course)}
                        disabled={!course || isPosting}
                        className={`flex-[1.5] py-3 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 ${course ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                    >
                        {isPosting ? <><Loader2 className="animate-spin" size={18} /> Posting...</> : <>Post Attendance</>}
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Post Attendance Result Modal ---
// Mirrors PostAttendancePage.jsx's post-submit summary card, but built from the real
// HandleSessionPostAttendance response: no `success` flag (a 200 status is the only success
// signal), and counts come back as presentCount/absentCount/updatedCount for the WHOLE batch
// roster — not just the roll numbers we sent as present.
const PostResultModal = ({ result, onClose }) => {
    const { record, course, status, message, presentCount, absentCount, updatedCount } = result;
    const hasBreakdown = typeof presentCount === 'number' && typeof absentCount === 'number';
    const total = hasBreakdown ? presentCount + absentCount : null;
    const rate = hasBreakdown ? calculatePercentage(presentCount, total) : null;
    const hasMismatch = hasBreakdown && typeof updatedCount === 'number' && updatedCount < total;

    if (status !== 'success') {
        return (
            <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center z-[999] p-4">
                <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6 sm:p-8 text-center">
                    <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-5">
                        <AlertTriangle className="w-8 h-8 text-rose-500" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Posting Failed</h3>
                    <p className="text-gray-500 text-sm mb-2">{message || 'Something went wrong while posting attendance.'}</p>
                    <p className="text-xs text-gray-400 font-medium mb-6">Sem {record.sem} · {record.batch} · {course} · {formatDate(record.date)}</p>
                    <button onClick={onClose} className="w-full bg-gray-900 hover:bg-black text-white py-3.5 rounded-2xl font-bold transition-colors">
                        Close
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center z-[999] p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden">
                <div className="bg-gray-50 px-6 py-5 text-center border-b border-gray-100">
                    <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
                        <CheckCircle2 size={22} />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900">Attendance Posted</h3>
                    <p className="text-xs text-gray-400 font-semibold mt-1">Sem {record.sem} · {record.batch} · {course}</p>
                    <p className="text-[11px] text-gray-400 font-medium">{formatDate(record.date)} &middot; {record.session === 'FN' ? 'Forenoon' : 'Afternoon'}</p>
                </div>

                <div className="p-6">
                    {message && <p className="text-xs text-center text-gray-500 font-medium mb-5">{message}</p>}

                    {hasBreakdown ? (
                        <>
                            <div className="flex justify-center mb-5">
                                <CircularProgress percentage={rate} />
                            </div>
                            <div className="grid grid-cols-3 gap-2 mb-5">
                                <div className="bg-gray-50 p-3 rounded-2xl text-center border border-gray-100">
                                    <p className="text-[9px] text-gray-400 font-black uppercase tracking-wider mb-1">Total</p>
                                    <p className="text-lg font-black text-gray-900">{total}</p>
                                </div>
                                <div className="bg-emerald-50 p-3 rounded-2xl text-center border border-emerald-100">
                                    <p className="text-[9px] text-emerald-600 font-black uppercase tracking-wider mb-1">Present</p>
                                    <p className="text-lg font-black text-emerald-700">{presentCount}</p>
                                </div>
                                <div className="bg-rose-50 p-3 rounded-2xl text-center border border-rose-100">
                                    <p className="text-[9px] text-rose-600 font-black uppercase tracking-wider mb-1">Absent</p>
                                    <p className="text-lg font-black text-rose-700">{absentCount}</p>
                                </div>
                            </div>
                            <p className="text-[10px] text-gray-400 font-medium text-center mb-5">
                                Present/Absent reflects every student enrolled in Sem {record.sem} {record.batch}, not just this backup's {record.presentCount}.
                            </p>
                        </>
                    ) : (
                        <div className="flex items-center justify-center gap-2 bg-emerald-50 border border-emerald-100 rounded-2xl py-4 mb-5">
                            <UserCheck size={18} className="text-emerald-600" />
                            <span className="text-sm font-bold text-emerald-700">{record.presentCount} student{record.presentCount === 1 ? '' : 's'} marked present</span>
                        </div>
                    )}

                    {hasMismatch && (
                        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-start gap-2">
                            <UserX size={14} className="text-amber-700 mt-0.5 shrink-0" />
                            <p className="text-[11px] text-amber-800 font-semibold">
                                Only {updatedCount} of {total} student records were actually updated — the rest didn't match a roll number in this batch's roster.
                            </p>
                        </div>
                    )}

                    <button onClick={onClose} className="w-full bg-gray-900 hover:bg-black text-white py-3.5 rounded-2xl font-bold transition-colors">
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Main Page Component ---

const AttendanceBackupsPage = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [animate, setAnimate] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [rawData, setRawData] = useState(null);
    const [summary, setSummary] = useState({ totalSemesters: 0, totalSectors: 0, totalBatches: 0 });
    const [emptyMessage, setEmptyMessage] = useState('');

    const [semFilter, setSemFilter] = useState('All');
    const [sectorFilter, setSectorFilter] = useState('All');
    const [sessionFilter, setSessionFilter] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [previewRecord, setPreviewRecord] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });

    const [semConfigCache, setSemConfigCache] = useState({});
    const [resolvingKey, setResolvingKey] = useState(null);
    const [postTarget, setPostTarget] = useState(null);
    const [isPosting, setIsPosting] = useState(false);
    const [postedKeys, setPostedKeys] = useState(new Set());
    const [postResult, setPostResult] = useState(null);

    const showToast = (type, message) => setToast({ visible: true, type, message });

    const fetchBackups = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const result = await sectorAdminApi.getAllBackups();
            setRawData(result.data || {});
            setSummary({ totalSemesters: result.totalSemesters || 0, totalSectors: result.totalSectors || 0, totalBatches: result.totalBatches || 0 });
            setEmptyMessage('');
        } catch (err) {
            if (err.status === 401) { logout(); return; }
            if (err.data?.success === false && /no backup/i.test(err.message)) {
                // "No backup attendance records found." is an empty state, not a failure.
                setRawData({});
                setSummary({ totalSemesters: 0, totalSectors: 0, totalBatches: 0 });
                setEmptyMessage(err.message);
            } else {
                setError(err.message);
            }
        } finally {
            setIsLoading(false);
            setAnimate(true);
        }
    }, [logout]);

    useEffect(() => {
        if (!user) { navigate('/'); return; }
        fetchBackups();
    }, [user, navigate, fetchBackups]);

    // The payload is { sem -> sectors -> sector -> batches -> batch -> session -> date -> { presentCount, rollnos } }.
    // It is flattened into one row per real backup (empty sessions/dates produce nothing); rawData itself is never mutated.
    const records = useMemo(() => {
        if (!rawData) return [];
        const list = [];
        Object.entries(rawData).forEach(([sem, semObj]) => {
            Object.entries(semObj?.sectors || {}).forEach(([sector, sectorObj]) => {
                Object.entries(sectorObj?.batches || {}).forEach(([batch, sessions]) => {
                    ['FN', 'AN'].forEach(session => {
                        Object.entries(sessions?.[session] || {}).forEach(([date, info]) => {
                            const rollnos = Array.isArray(info?.rollnos) ? info.rollnos : [];
                            const presentCount = typeof info?.presentCount === 'number' ? info.presentCount : rollnos.length;
                            list.push({ key: `${sem}|${sector}|${batch}|${session}|${date}`, sem, sector, batch, session, date, presentCount, rollnos });
                        });
                    });
                });
            });
        });
        return list;
    }, [rawData]);

    const semesters = useMemo(() => Array.from(new Set(records.map(r => r.sem))).sort(compareSem), [records]);
    const sectors = useMemo(() => Array.from(new Set(records.map(r => r.sector))).sort(), [records]);
    const totalStudents = useMemo(() => records.reduce((sum, r) => sum + r.presentCount, 0), [records]);

    const visibleRecords = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        return records.filter(r => {
            if (semFilter !== 'All' && r.sem !== semFilter) return false;
            if (sectorFilter !== 'All' && r.sector !== sectorFilter) return false;
            if (sessionFilter !== 'All' && r.session !== sessionFilter) return false;
            if (term && !r.rollnos.some(roll => roll.toLowerCase().includes(term))) return false;
            return true;
        });
    }, [records, semFilter, sectorFilter, sessionFilter, searchTerm]);

    // Semester -> Sector -> Batch -> records (newest date first, FN before AN).
    const groups = useMemo(() => {
        const sorted = [...visibleRecords].sort((a, b) => compareSem(a.sem, b.sem) || a.sector.localeCompare(b.sector) || a.batch.localeCompare(b.batch, undefined, { numeric: true }) || b.date.localeCompare(a.date) || a.session.localeCompare(b.session));
        const result = [];
        sorted.forEach(record => {
            let sem = result[result.length - 1];
            if (!sem || sem.sem !== record.sem) { sem = { sem: record.sem, sectors: [], count: 0 }; result.push(sem); }
            let sector = sem.sectors[sem.sectors.length - 1];
            if (!sector || sector.sector !== record.sector) { sector = { sector: record.sector, batches: [] }; sem.sectors.push(sector); }
            let batch = sector.batches[sector.batches.length - 1];
            if (!batch || batch.batch !== record.batch) { batch = { batch: record.batch, records: [] }; sector.batches.push(batch); }
            batch.records.push(record);
            sem.count += 1;
        });
        return result;
    }, [visibleRecords]);

    const handleDeleteConfirm = async () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            // DELETE /api/admin/delete-backup { sem, batch, session, date } (no sector)
            const result = await sectorAdminApi.deleteBackup({ sem: deleteTarget.sem, batch: deleteTarget.batch, session: deleteTarget.session, date: deleteTarget.date });
            showToast('success', result.message || 'Backup deleted successfully.');
            setDeleteTarget(null);
            fetchBackups();
        } catch (err) {
            if (err.status === 401) { logout(); return; }
            // A business failure (e.g. "Backup does not exist for ...") is shown as-is and nothing is treated as deleted.
            showToast('error', err.message);
            if (err.data?.success === false) fetchBackups();
        } finally {
            setIsDeleting(false);
        }
    };

    // Courses for a backup's semester come from GET /api/get-sem-info?semname= (cached per semester).
    const ensureCoursesLoaded = async (sem) => {
        if (semConfigCache[sem]) return semConfigCache[sem];
        const info = await sectorAdminApi.getSemesterInfo(sem);
        const courses = Array.isArray(info.data?.courses) ? info.data.courses : [];
        setSemConfigCache(prev => ({ ...prev, [sem]: courses }));
        return courses;
    };

    const handlePostAttendanceClick = async (record) => {
        setResolvingKey(record.key);
        try {
            const candidates = await ensureCoursesLoaded(record.sem);
            setPostTarget({ record, candidates });
        } catch (err) {
            if (err.status === 401) { logout(); return; }
            showToast('error', err.message || 'Could not load this semester\'s courses.');
        } finally {
            setResolvingKey(null);
        }
    };

    const handlePostAttendanceConfirm = async (course) => {
        if (!postTarget || !course) return;
        const { record } = postTarget;
        setIsPosting(true);
        try {
            // POST /api/attendance-session-post { semname, course, students, batch, date, status: "present" } (the backend resolves the sector)
            const result = await sectorAdminApi.postAttendanceSession({ semname: record.sem, course, students: record.rollnos, batch: record.batch, date: record.date });
            setPostTarget(null);
            setPostResult({ status: 'success', message: result.message, presentCount: result.presentCount, absentCount: result.absentCount, updatedCount: result.updatedCount, record, course });
            setPostedKeys(prev => new Set([...prev, record.key]));
        } catch (err) {
            if (err.status === 401) { logout(); return; }
            setPostTarget(null);
            setPostResult({ status: 'error', message: err.message, record, course });
        } finally {
            setIsPosting(false);
        }
    };

    if (!user) return null;

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#F0F2F5] to-[#E5E7EB] text-gray-800 font-sans">
            {toast.visible && <Toast message={toast.message} type={toast.type} onDismiss={() => setToast({ ...toast, visible: false })} />}
            {previewRecord && <RollPreviewModal record={previewRecord} onClose={() => setPreviewRecord(null)} />}
            {deleteTarget && (
                <DeleteConfirmationModal
                    target={deleteTarget}
                    isDeleting={isDeleting}
                    onClose={() => !isDeleting && setDeleteTarget(null)}
                    onConfirm={handleDeleteConfirm}
                />
            )}
            {postTarget && (
                <PostAttendanceModal
                    target={postTarget}
                    isPosting={isPosting}
                    onClose={() => !isPosting && setPostTarget(null)}
                    onConfirm={handlePostAttendanceConfirm}
                />
            )}
            {postResult && <PostResultModal result={postResult} onClose={() => setPostResult(null)} />}

            <header className="bg-gradient-to-br from-[#071225] via-[#0A1B3A] to-[#071225] w-full rounded-bl-[1.5rem] rounded-br-[1.5rem] sm:rounded-bl-[2rem] sm:rounded-br-[2rem] relative overflow-hidden shadow-2xl">
                <div className="absolute inset-0 overflow-hidden">
                    <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-pulse"></div>
                    <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500 rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-pulse animation-delay-2000"></div>
                </div>
                <div className="px-4 sm:px-6 lg:px-8 relative z-10 pb-6 lg:pb-8 pt-2">
                    <Header animate={animate} />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-white/30 to-transparent my-3"></div>

                    <button onClick={() => navigate('/admin/dashboard')} className="group flex items-center text-slate-400 hover:text-white transition-colors mb-4 text-sm font-medium">
                        <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" /> Back to Dashboard
                    </button>

                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 bg-white/10 rounded-xl flex items-center justify-center border border-white/10">
                            <DatabaseBackup className="w-6 h-6 text-blue-300" />
                        </div>
                        <div>
                            <h1 className="text-xl lg:text-2xl font-bold text-white">Attendance Backup</h1>
                            <p className="text-slate-400 text-xs lg:text-sm">Review and manage previously backed-up attendance records.</p>
                        </div>
                    </div>
                </div>
            </header>

            <main className="px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
                {/* Stats (counts straight from the backend, plus what is derived from the records) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
                    {[
                        ['Semesters', summary.totalSemesters, Layers, 'bg-blue-50 text-blue-600'],
                        ['Sectors', summary.totalSectors, ShieldCheck, 'bg-indigo-50 text-indigo-600'],
                        ['Batches', summary.totalBatches, Users, 'bg-purple-50 text-purple-600'],
                        ['Backup Records', records.length, CalendarDays, 'bg-emerald-50 text-emerald-600'],
                        ['Students Recorded', totalStudents, UserCheck, 'bg-rose-50 text-rose-600'],
                    ].map(([label, value, StatIcon, tone]) => (
                        <div key={label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-3 min-w-0">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${tone}`}>{React.createElement(StatIcon, { className: 'w-5 h-5' })}</div>
                            <div className="min-w-0"><p className="text-xl font-black text-gray-800 leading-none">{value}</p><p className="mt-1 text-[11px] text-gray-400 font-semibold truncate">{label}</p></div>
                        </div>
                    ))}
                </div>

                {/* Filters + Search + Refresh */}
                {records.length > 0 && (
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6 flex flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-2">
                            {['All', ...semesters].map(sem => (
                                <button key={sem} onClick={() => setSemFilter(sem)} className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${semFilter === sem ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-500 border border-gray-200 hover:bg-gray-100'}`}>
                                    {sem === 'All' ? 'All Semesters' : `Semester ${sem}`}
                                </button>
                            ))}
                        </div>
                        <div className="flex flex-col md:flex-row md:items-center gap-3">
                            {sectors.length > 1 && (
                                <select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)} aria-label="Filter by sector" className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 md:w-44">
                                    <option value="All">All Sectors</option>
                                    {sectors.map(sector => <option key={sector} value={sector}>{sector.toUpperCase()}</option>)}
                                </select>
                            )}
                            <div className="grid grid-cols-3 gap-1 bg-gray-50 border border-gray-200 rounded-xl p-1 md:w-60">
                                {[['All', 'All'], ['FN', 'FN'], ['AN', 'AN']].map(([value, label]) => (
                                    <button key={value} onClick={() => setSessionFilter(value)} aria-pressed={sessionFilter === value} className={`py-1.5 rounded-lg text-xs font-bold transition-all ${sessionFilter === value ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:bg-white/60'}`}>{label}</button>
                                ))}
                            </div>
                            <div className="relative flex-1 min-w-0">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Search roll number..."
                                    className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
                                />
                                {searchTerm && (
                                    <button onClick={() => setSearchTerm('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                            <button onClick={fetchBackups} disabled={isLoading} className="flex items-center justify-center gap-2 text-xs font-bold text-gray-600 bg-white border border-gray-200 px-4 py-2.5 rounded-xl shadow-sm hover:bg-gray-50 transition-colors disabled:opacity-60">
                                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
                            </button>
                        </div>
                    </div>
                )}

                {/* Content */}
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center py-24 text-gray-400">
                        <Loader2 className="w-8 h-8 animate-spin mb-3" />
                        <p className="text-sm font-semibold">Loading backups...</p>
                    </div>
                ) : error ? (
                    <div className="bg-white rounded-2xl shadow-sm border border-red-100 p-8 text-center">
                        <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                        <p className="text-red-600 font-semibold mb-4">{error}</p>
                        <button onClick={fetchBackups} className="text-sm font-bold text-white bg-gray-900 px-5 py-2.5 rounded-xl">Retry</button>
                    </div>
                ) : records.length === 0 ? (
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-12 text-center">
                        <div className="w-16 h-16 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-4"><Inbox className="w-8 h-8" /></div>
                        <h3 className="text-xl font-bold text-gray-800 mb-1">No Attendance Backups</h3>
                        <p className="text-sm text-gray-500 max-w-md mx-auto">No backup attendance records are currently available.</p>
                        {emptyMessage && <p className="mt-2 text-xs font-medium text-gray-400">{emptyMessage}</p>}
                    </div>
                ) : visibleRecords.length === 0 ? (
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-12 text-center text-gray-400">
                        <Inbox className="w-10 h-10 mx-auto mb-3" />
                        <p className="text-sm font-semibold">{searchTerm ? `No backups found for roll numbers matching "${searchTerm}".` : 'No backups match the selected filters.'}</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {groups.map(semGroup => (
                            <section key={semGroup.sem} className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                                <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-gray-50 border-b border-gray-100">
                                    <h2 className="text-lg font-bold text-gray-900">Semester {semGroup.sem}</h2>
                                    <span className="text-xs font-bold text-gray-500 bg-white border border-gray-200 px-3 py-1 rounded-full">{semGroup.count} backup{semGroup.count === 1 ? '' : 's'}</span>
                                </div>
                                <div className="p-4 sm:p-6 space-y-6">
                                    {semGroup.sectors.map(sectorGroup => (
                                        <div key={sectorGroup.sector}>
                                            <div className="flex items-center gap-2 mb-3">
                                                <span className="text-xs font-extrabold uppercase tracking-widest text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-lg">Sector {sectorGroup.sector.toUpperCase()}</span>
                                            </div>
                                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                                                {sectorGroup.batches.map(batchGroup => (
                                                    <div key={batchGroup.batch} className="min-w-0 rounded-2xl border border-gray-100 bg-gray-50/50 p-4">
                                                        <h3 className="text-sm font-bold text-gray-800 mb-1">Batch {batchGroup.batch}</h3>
                                                        <div className="divide-y divide-gray-100">
                                                            {batchGroup.records.map(record => {
                                                                const isPosted = postedKeys.has(record.key);
                                                                const isResolving = resolvingKey === record.key;
                                                                return (
                                                                    <div key={record.key} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-3 justify-between">
                                                                        <div className="flex flex-wrap items-center gap-3 min-w-0">
                                                                            <SessionBadge session={record.session} />
                                                                            <span className="text-sm font-semibold text-gray-700">{formatDate(record.date)}</span>
                                                                            <button onClick={() => setPreviewRecord(record)} className="flex items-center gap-1.5 text-sm font-bold text-gray-700 bg-white hover:bg-gray-100 border border-gray-200 rounded-full px-3 py-1.5 transition-colors">
                                                                                <Users size={13} className="text-gray-400" /> {record.presentCount} present <Eye size={13} className="text-gray-400 ml-0.5" />
                                                                            </button>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 ml-auto">
                                                                            {isPosted ? (
                                                                                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                                                                                    <CheckCircle2 size={15} /> Posted
                                                                                </span>
                                                                            ) : (
                                                                                <button
                                                                                    onClick={() => handlePostAttendanceClick(record)}
                                                                                    disabled={isResolving}
                                                                                    title="Post this backup as official attendance"
                                                                                    className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-500 hover:text-white border border-indigo-100 rounded-lg px-3 py-2 transition-colors disabled:opacity-60"
                                                                                >
                                                                                    {isResolving ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Post Attendance
                                                                                </button>
                                                                            )}
                                                                            <button
                                                                                onClick={() => setDeleteTarget(record)}
                                                                                title="Delete Backup"
                                                                                aria-label={`Delete backup ${record.batch} ${record.session} ${record.date}`}
                                                                                className="p-2 bg-red-50 text-red-500 hover:bg-red-500 hover:text-white rounded-lg border border-red-100 transition-colors"
                                                                            >
                                                                                <Trash2 size={16} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
};

export default AttendanceBackupsPage;
