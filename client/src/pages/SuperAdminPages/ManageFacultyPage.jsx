import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    AlertCircle, AlertTriangle, Briefcase, Check, ChevronDown, ChevronLeft, ChevronRight, Download, Edit, Eye, FileSpreadsheet,
    Loader2, Search, ServerCrash, Trash2, UploadCloud, UserCheck, UserPlus, Users, X, XCircle,
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext';
import { facultyApi } from '../../api/superAdminApi';

const LIMIT = 20;
// Branch values as stored on faculty records (bulk upload still accepts whatever the file contains).
const FACULTY_BRANCHES = ['CSE', 'CSE-AIML', 'ECE', 'EEE', 'IT', 'MECH', 'CIVIL', 'AERONAUTICAL'];
const REQUIRED_COLUMNS = ['id', 'name', 'branch'];
const ACCEPTED_EXTENSIONS = ['.csv', '.xlsx'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const EXAMPLE_ROWS = [['IARE001', 'Ravi Kumar', 'CSE'], ['IARE002', 'Priya Sharma', 'ECE'], ['IARE003', 'Arjun Reddy', 'CSE-AIML'], ['IARE004', 'Sneha Rao', 'IT']];

const text = (value) => (typeof value === 'string' ? value : '');
const initials = (name) => text(name).trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('') || '?';
const formatDate = (value) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
        ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
        : '—';
};

// batches is { semester: { sector: [batch, ...] } }; subjects_assigned is a list. Both are turned into readable rows, never raw JSON.
const batchGroups = (faculty) => Object.entries(faculty?.batches && typeof faculty.batches === 'object' ? faculty.batches : {})
    .map(([semester, sectors]) => ({
        semester,
        sectors: Object.entries(sectors && typeof sectors === 'object' ? sectors : {})
            .map(([sector, batches]) => ({ sector, batches: Array.isArray(batches) ? batches.filter((batch) => typeof batch === 'string' && batch) : [] }))
            .filter((entry) => entry.batches.length),
    }))
    .filter((group) => group.sectors.length);
const subjectLabels = (faculty) => (Array.isArray(faculty?.subjects_assigned) ? faculty.subjects_assigned : [])
    .map((subject) => (typeof subject === 'string' ? subject : (subject && typeof subject === 'object' ? Object.values(subject).filter((value) => typeof value === 'string').join(' · ') : '')))
    .filter(Boolean);

const SectionHeader = ({ title, description, animate }) => (
    <div className={`transition-all duration-1000 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
        <div className="flex items-center">
            <div className="w-1.5 h-6 bg-gradient-to-b from-blue-400 to-blue-600 rounded-full mr-3 shadow-lg shadow-blue-500/30"></div>
            <h2 className="text-xl font-bold text-white tracking-wide">{title}</h2>
        </div>
        <p className="mt-1 ml-[1.125rem] text-sm text-blue-100/60">{description}</p>
    </div>
);

const NativeSelect = ({ id, options, value, onChange, placeholder }) => (
    <div className="relative w-full">
        <select id={id} value={value} aria-label={placeholder} onChange={(event) => onChange(event.target.value)} className="w-full p-3 pr-10 bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 block appearance-none outline-none transition-all cursor-pointer font-bold">
            <option value="" disabled hidden>{placeholder}</option>
            {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500"><ChevronDown size={16} /></div>
    </div>
);

const InfoTag = ({ icon, text: label, color }) => (
    <div className={`flex items-center gap-1.5 text-xs font-bold py-1 px-2.5 rounded-md border ${color}`}>
        {icon}
        <span className="uppercase text-[10px] tracking-wide">{label}</span>
    </div>
);

const FacultyAvatar = ({ name, size = 'w-16 h-16 text-xl', className = '' }) => (
    <div className={`${size} ${className} flex-shrink-0 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold shadow-md border-2 border-white`}>
        {initials(name)}
    </div>
);

const SkeletonCard = () => (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col h-[201px] animate-pulse">
        <div className="flex items-center gap-4 mb-5">
            <div className="w-16 h-16 rounded-full bg-gray-200"></div>
            <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-100 rounded w-1/2"></div>
            </div>
        </div>
        <div className="flex gap-2 mb-auto">
            <div className="h-6 bg-gray-100 rounded w-16"></div>
            <div className="h-6 bg-gray-100 rounded w-20"></div>
        </div>
        <div className="flex gap-2 mt-4 pt-3 border-t border-gray-50">
            <div className="h-8 bg-gray-100 rounded flex-1"></div>
            <div className="h-8 bg-gray-100 rounded flex-1"></div>
            <div className="h-8 bg-gray-100 rounded w-10"></div>
        </div>
    </div>
);

const StatusDisplay = ({ title, message, icon: Icon, colorClass, action }) => {
    const colors = { amber: 'bg-amber-50 text-amber-600', gray: 'bg-gray-100 text-gray-500', red: 'bg-red-50 text-red-600' };
    return (
        <div className="flex flex-col items-center justify-center py-20 px-4">
            <div className={`p-4 rounded-3xl mb-4 ${colors[colorClass]}`}>{React.createElement(Icon, { size: 40 })}</div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">{title}</h3>
            <p className="text-gray-500 text-center max-w-sm mb-8 font-medium">{message}</p>
            {action}
        </div>
    );
};

const Toast = ({ message, type = 'success', onDismiss }) => {
    useEffect(() => {
        if (!message) return undefined;
        const timeout = setTimeout(onDismiss, 5000);
        return () => clearTimeout(timeout);
    }, [message, onDismiss]);

    if (!message) return null;
    return (
        <div role="status" className={`fixed bottom-6 right-4 left-4 sm:left-auto sm:right-6 flex items-center gap-4 p-4 pr-12 rounded-xl shadow-2xl z-[1200] text-white ${type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'}`}>
            <div className="p-1 bg-white/20 rounded-full">{type === 'error' ? <AlertCircle size={16} strokeWidth={3} /> : <Check size={16} strokeWidth={3} />}</div>
            <div className="font-bold text-sm">{message}</div>
            <button type="button" onClick={onDismiss} aria-label="Dismiss" className="absolute top-4 right-4 opacity-60 hover:opacity-100 transition-opacity"><XCircle size={16} /></button>
        </div>
    );
};

const ModalShell = ({ title, subtitle, onClose, size = 'max-w-lg', busy = false, children }) => {
    useEffect(() => {
        const handleKeyDown = (event) => { if (event.key === 'Escape' && !busy) onClose(); };
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [onClose, busy]);

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 z-[1100]" onMouseDown={(event) => { if (!busy && event.target === event.currentTarget) onClose(); }}>
            <div role="dialog" aria-modal="true" aria-label={title} className={`flex flex-col w-full ${size} bg-white shadow-2xl overflow-hidden border border-gray-100 max-h-[92vh] rounded-3xl`}>
                <div className="flex items-start justify-between gap-4 px-5 sm:px-8 py-5 border-b border-gray-100 flex-shrink-0">
                    <div className="min-w-0">
                        <h3 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">{title}</h3>
                        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
                    </div>
                    <button type="button" onClick={onClose} disabled={busy} aria-label={`Close ${title}`} className="flex-shrink-0 p-2 bg-gray-50 rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"><X size={20} className="text-gray-500" /></button>
                </div>
                {children}
            </div>
        </div>
    );
};

const ModalFooter = ({ children }) => (
    <div className="bg-gray-50 px-5 sm:px-8 py-4 grid grid-cols-2 sm:flex sm:flex-row sm:justify-end gap-3 border-t border-gray-100 flex-shrink-0">{children}</div>
);

const priority = 'col-span-2 order-first sm:col-span-1 sm:order-none';
const secondaryButton = 'py-2.5 px-6 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-100 text-sm transition-all shadow-sm disabled:opacity-60';
const primaryButton = `${priority} py-2.5 px-6 text-white bg-slate-900 hover:bg-black rounded-xl font-bold shadow-md text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed`;
const dangerButton = `${priority} py-2.5 px-6 text-white bg-red-600 hover:bg-red-700 rounded-xl font-bold shadow-md text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60`;
const inputClass = 'w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-50 focus:border-blue-300 outline-none disabled:text-gray-400 disabled:bg-gray-100';

const Field = ({ label, htmlFor, error, hint, children }) => (
    <div>
        <label htmlFor={htmlFor} className="block text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-1.5">{label}</label>
        {children}
        {hint && !error && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
        {error && <p className="text-xs font-semibold text-rose-600 mt-1">{error}</p>}
    </div>
);

const Detail = ({ label, children }) => (
    <div className="bg-white p-3 rounded-xl border border-gray-100 min-w-0">
        <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1">{label}</span>
        <span className="text-sm font-bold text-gray-800 break-words">{children || '—'}</span>
    </div>
);

const GroupTitle = ({ children }) => <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">{children}</p>;

// View/Modify always load the full record from GET /faculty/get-faculty; the list row is never the source of truth.
const useFacultyDetail = (facultyid) => {
    const [state, setState] = useState({ faculty: null, error: null, loading: true });
    const [attempt, setAttempt] = useState(0);
    const { logout } = useAuth();
    const logoutRef = useRef(logout);
    useEffect(() => { logoutRef.current = logout; }, [logout]);

    useEffect(() => {
        let cancelled = false;
        setState({ faculty: null, error: null, loading: true });
        facultyApi.getById(facultyid)
            .then((body) => { if (!cancelled) setState({ faculty: body.faculty, error: null, loading: false }); })
            .catch((failure) => {
                if (cancelled) return;
                if (failure.status === 401) { logoutRef.current(); return; }
                setState({ faculty: null, error: failure.message, loading: false });
            });
        return () => { cancelled = true; };
    }, [facultyid, attempt]);

    return { ...state, retry: () => setAttempt((count) => count + 1) };
};

const DetailState = ({ loading, error, onRetry }) => (
    <div className="flex-1 min-h-0 p-8 flex flex-col items-center justify-center gap-4 text-center">
        {loading ? (
            <><Loader2 size={32} className="animate-spin text-blue-600" /><p className="text-sm font-semibold text-gray-500">Loading faculty...</p></>
        ) : (
            <><div className="p-3 rounded-2xl bg-red-50 text-red-600"><AlertCircle size={28} /></div><p role="alert" className="text-sm font-semibold text-gray-700 max-w-xs">{error}</p><button type="button" onClick={onRetry} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Retry</button></>
        )}
    </div>
);

const ViewFacultyModal = ({ facultyid, onClose, onEdit, onDelete }) => {
    const { faculty, error, loading, retry } = useFacultyDetail(facultyid);
    const groups = faculty ? batchGroups(faculty) : [];
    const subjects = faculty ? subjectLabels(faculty) : [];

    return (
        <ModalShell title="Faculty Profile" subtitle="Faculty record" onClose={onClose} size="max-w-3xl">
            {!faculty ? <DetailState loading={loading} error={error} onRetry={retry} /> : (
                <>
                    <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            <div className="bg-gray-50 p-6 rounded-3xl border border-gray-200 text-center self-start">
                                <FacultyAvatar name={faculty.name} size="w-24 h-24 text-3xl" className="mx-auto" />
                                <h2 className="text-lg font-bold text-gray-900 mt-4 break-words">{faculty.name}</h2>
                                <p className="font-bold text-gray-400 text-sm font-mono break-all">{faculty.facultyid}</p>
                                <div className="mt-4 flex flex-wrap justify-center gap-2">
                                    <InfoTag icon={<Briefcase size={12} />} text={faculty.branch || 'N/A'} color="border-indigo-100 bg-indigo-50 text-indigo-700" />
                                    {text(faculty.designation).trim() && <InfoTag icon={<UserCheck size={12} />} text={faculty.designation} color="border-teal-100 bg-teal-50 text-teal-700" />}
                                </div>
                            </div>

                            <div className="md:col-span-2 space-y-5 min-w-0">
                                <div>
                                    <GroupTitle>Contact Information</GroupTitle>
                                    <Detail label="Email"><span className="break-all">{faculty.email}</span></Detail>
                                </div>
                                <div>
                                    <GroupTitle>Academic / Professional</GroupTitle>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Detail label="Branch">{faculty.branch}</Detail>
                                        <Detail label="Designation">{text(faculty.designation).trim()}</Detail>
                                    </div>
                                </div>
                                <div>
                                    <GroupTitle>Assignments</GroupTitle>
                                    <div className="space-y-3">
                                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                                            <span className="text-[10px] uppercase font-bold text-gray-400 block mb-2">Subjects Assigned</span>
                                            {subjects.length ? <div className="flex flex-wrap gap-2">{subjects.map((subject) => <span key={subject} className="rounded-md border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 break-all">{subject}</span>)}</div> : <span className="text-sm font-semibold text-gray-400">No subjects assigned</span>}
                                        </div>
                                        <div className="bg-white p-3 rounded-xl border border-gray-100">
                                            <span className="text-[10px] uppercase font-bold text-gray-400 block mb-2">Batches</span>
                                            {groups.length ? (
                                                <div className="space-y-3">
                                                    {groups.map((group) => (
                                                        <div key={group.semester}>
                                                            <p className="text-sm font-bold text-gray-800">Semester {group.semester}</p>
                                                            <div className="mt-1.5 space-y-1.5 border-l-2 border-gray-100 pl-3">
                                                                {group.sectors.map((entry) => (
                                                                    <div key={entry.sector} className="flex flex-wrap items-center gap-2">
                                                                        <span className="rounded-md border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-indigo-700">{entry.sector}</span>
                                                                        {entry.batches.map((batch) => <span key={batch} className="rounded bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600">{batch}</span>)}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : <span className="text-sm font-semibold text-gray-400">No batches assigned</span>}
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <GroupTitle>Record Information</GroupTitle>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <Detail label="Created">{formatDate(faculty.createdAt)}</Detail>
                                        <Detail label="Last Updated">{formatDate(faculty.updatedAt)}</Detail>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <ModalFooter>
                        <button type="button" onClick={onClose} className={secondaryButton}>Close</button>
                        <button type="button" onClick={() => onDelete(faculty)} className="py-2.5 px-6 rounded-xl font-bold text-sm text-red-600 bg-red-50 hover:bg-red-100 transition-colors flex items-center justify-center gap-2"><Trash2 size={16} /> Delete Faculty</button>
                        <button type="button" onClick={() => onEdit(faculty)} className={primaryButton}><Edit size={16} /> Modify Faculty</button>
                    </ModalFooter>
                </>
            )}
        </ModalShell>
    );
};

// Modify: the backend accepts name, branch, email and designation. Faculty ID identifies the record and is read-only.
const EditFacultyForm = ({ faculty, onClose, onSubmit }) => {
    const [form, setForm] = useState({ name: text(faculty.name), email: text(faculty.email), branch: text(faculty.branch), designation: text(faculty.designation) });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    // A legacy value already stored on this record stays selectable so it is never silently changed; nothing else can be typed.
    const branchOptions = FACULTY_BRANCHES.includes(faculty.branch) || !text(faculty.branch).trim() ? FACULTY_BRANCHES : [...FACULTY_BRANCHES, faculty.branch];

    const handleSubmit = async (event) => {
        event.preventDefault();
        const next = {};
        if (!form.name.trim()) next.name = 'Name is required.';
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
        if (!form.branch.trim()) next.branch = 'Branch is required.';
        setErrors(next);
        if (Object.keys(next).length) return;

        const changes = {};
        if (form.name.trim() !== text(faculty.name)) changes.name = form.name.trim();
        if (form.email.trim().toLowerCase() !== text(faculty.email).toLowerCase()) changes.email = form.email.trim();
        if (form.branch.trim() !== text(faculty.branch)) changes.branch = form.branch.trim();
        if (form.designation.trim() !== text(faculty.designation).trim()) changes.designation = form.designation.trim();
        if (!Object.keys(changes).length) { setFormError('No changes to save.'); return; }

        setSaving(true);
        setFormError('');
        const failure = await onSubmit(changes);
        if (failure) { setFormError(failure); setSaving(false); }
    };

    return (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col min-h-0 flex-1">
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-4">
                <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <FacultyAvatar name={faculty.name} size="w-14 h-14 text-lg" />
                    <div className="min-w-0"><p className="font-bold text-gray-900 break-words">{faculty.name}</p><p className="font-mono text-xs font-bold text-gray-400 break-all">{faculty.facultyid}</p></div>
                </div>
                {formError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {formError}</div>}
                <Field label="Faculty ID" htmlFor="fac-id"><input id="fac-id" value={faculty.facultyid} disabled className={`${inputClass} font-mono`} /></Field>
                <Field label="Name" htmlFor="fac-name" error={errors.name}><input id="fac-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} /></Field>
                <Field label="Email" htmlFor="fac-email" error={errors.email}><input id="fac-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={inputClass} /></Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Branch" htmlFor="fac-branch" error={errors.branch}><NativeSelect id="fac-branch" options={branchOptions} value={form.branch} onChange={(value) => setForm({ ...form, branch: value })} placeholder="Select branch" /></Field>
                    <Field label="Designation" htmlFor="fac-designation" hint="Optional"><input id="fac-designation" value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} className={inputClass} /></Field>
                </div>
            </div>
            <ModalFooter>
                <button type="button" onClick={onClose} disabled={saving} className={secondaryButton}>Cancel</button>
                <button type="submit" disabled={saving} className={primaryButton}>{saving ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : <><Check size={16} /> Save Changes</>}</button>
            </ModalFooter>
        </form>
    );
};

const EditFacultyModal = ({ facultyid, onClose, onSubmit }) => {
    const { faculty, error, loading, retry } = useFacultyDetail(facultyid);
    return (
        <ModalShell title="Modify Faculty" subtitle={facultyid} onClose={onClose}>
            {!faculty ? <DetailState loading={loading} error={error} onRetry={retry} /> : <EditFacultyForm faculty={faculty} onClose={onClose} onSubmit={onSubmit} />}
        </ModalShell>
    );
};

const DeleteFacultyModal = ({ faculty, onClose, onConfirm }) => {
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState('');

    const handleConfirm = async () => {
        setDeleting(true);
        setError('');
        const failure = await onConfirm();
        if (failure) { setError(failure); setDeleting(false); }
    };

    return (
        <ModalShell title="Delete Faculty?" onClose={onClose} busy={deleting} size="max-w-md">
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-4">
                <div className="mx-auto w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center"><Trash2 size={26} /></div>
                {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {error}</div>}
                <div className="rounded-2xl border border-red-100 bg-red-50/60 p-4 text-center">
                    <p className="text-base font-bold text-gray-900 break-words">{faculty.name}</p>
                    <p className="text-sm font-bold font-mono text-gray-500 break-all">{faculty.facultyid}</p>
                    {faculty.branch && <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mt-1">{faculty.branch}</p>}
                </div>
                <p className="text-sm text-center text-gray-600">This action will permanently remove this faculty record. This cannot be undone.</p>
            </div>
            <ModalFooter>
                <button type="button" onClick={onClose} disabled={deleting} className={secondaryButton}>Cancel</button>
                <button type="button" onClick={handleConfirm} disabled={deleting} className={dangerButton}>{deleting ? <><Loader2 size={16} className="animate-spin" /> Deleting...</> : <><Trash2 size={16} /> Delete Faculty</>}</button>
            </ModalFooter>
        </ModalShell>
    );
};

// ---- Single create ----------------------------------------------------------------------------------------------

const AddFacultyModal = ({ onClose, onSubmit }) => {
    const [form, setForm] = useState({ facultyid: '', name: '', branch: '', email: '' });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const submitting = useRef(false); // synchronous guard: state alone is stale between rapid clicks

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submitting.current) return;
        const next = {};
        if (!form.facultyid.trim()) next.facultyid = 'Faculty ID is required.';
        if (!form.name.trim()) next.name = 'Name is required.';
        if (!form.branch) next.branch = 'Select a branch.';
        if (!form.email.trim()) next.email = 'Email is required.';
        else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
        setErrors(next);
        if (Object.keys(next).length) return;

        submitting.current = true;
        setSaving(true);
        setFormError('');
        const failure = await onSubmit({ facultyid: form.facultyid.trim(), name: form.name.trim(), branch: form.branch, email: form.email.trim() });
        if (failure) { setFormError(failure); setSaving(false); submitting.current = false; }
    };

    return (
        <ModalShell title="Add Faculty" subtitle="Create a faculty account by entering the faculty details." onClose={onClose} busy={saving}>
            <form onSubmit={handleSubmit} noValidate className="flex flex-col min-h-0 flex-1">
                <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-4">
                    {formError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {formError}</div>}
                    <Field label="Faculty ID" htmlFor="new-fac-id" error={errors.facultyid}><input id="new-fac-id" value={form.facultyid} onChange={(event) => setForm({ ...form, facultyid: event.target.value })} placeholder="e.g. IARE011" disabled={saving} className={`${inputClass} font-mono`} /></Field>
                    <Field label="Name" htmlFor="new-fac-name" error={errors.name}><input id="new-fac-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Faculty's full name" disabled={saving} className={inputClass} /></Field>
                    <Field label="Branch" htmlFor="new-fac-branch" error={errors.branch}><NativeSelect id="new-fac-branch" options={FACULTY_BRANCHES} value={form.branch} onChange={(value) => setForm({ ...form, branch: value })} placeholder="Select branch" /></Field>
                    <Field label="Email" htmlFor="new-fac-email" error={errors.email}><input id="new-fac-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@iare.ac.in" disabled={saving} className={inputClass} /></Field>
                </div>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={saving} className={secondaryButton}>Cancel</button>
                    <button type="submit" disabled={saving} className={primaryButton}>{saving ? <><Loader2 size={16} className="animate-spin" /> Creating Faculty...</> : <><UserPlus size={16} /> Add Faculty</>}</button>
                </ModalFooter>
            </form>
        </ModalShell>
    );
};

const CreatedFacultyModal = ({ faculty, message, onClose }) => (
    <ModalShell title="Faculty Created Successfully" subtitle={message} onClose={onClose} size="max-w-xl">
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-5">
            <div className="bg-gray-50 p-5 rounded-3xl border border-gray-200 flex items-center gap-4">
                <FacultyAvatar name={faculty.name} size="w-14 h-14 text-lg" />
                <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 break-words">{faculty.name}</h4>
                    <p className="text-sm text-gray-500 font-mono break-all">{faculty.facultyid}</p>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <Detail label="Faculty ID"><span className="font-mono break-all">{faculty.facultyid}</span></Detail>
                <Detail label="Name">{faculty.name}</Detail>
                <Detail label="Branch">{faculty.branch}</Detail>
                {text(faculty.designation).trim() && <Detail label="Designation">{faculty.designation}</Detail>}
                <div className="col-span-2"><Detail label="Email"><span className="break-all">{faculty.email}</span></Detail></div>
            </div>
        </div>
        <ModalFooter><button type="button" onClick={onClose} className={primaryButton}><Check size={16} /> Done</button></ModalFooter>
    </ModalShell>
);

// ---- Bulk upload -------------------------------------------------------------------------------------------------

const normalizeHeader = (header) => String(header).trim().toLowerCase().replace(/[\s_-]+/g, '');

// Friendly pre-checks. Column names can only be read client-side for CSV; for Excel the server validates every row.
const validateFile = async (file) => {
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ACCEPTED_EXTENSIONS.includes(extension)) return 'Please choose a CSV or Excel (.xlsx) file.';
    if (file.size === 0) return 'This file is empty.';
    if (file.size > MAX_FILE_BYTES) return 'This file is too large. The limit is 10 MB.';
    if (extension === '.csv') {
        const lines = (await file.text()).replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
        if (!lines.length) return 'This file is empty.';
        const headers = lines[0].split(',').map((cell) => normalizeHeader(cell.replace(/^"|"$/g, '')));
        const missing = [['id', headers.includes('id') || headers.includes('facultyid')], ['name', headers.includes('name')], ['branch', headers.includes('branch')]].filter(([, present]) => !present).map(([column]) => column);
        if (missing.length) return `Your file is missing the required ${missing.map((column) => `'${column}'`).join(', ')} column${missing.length > 1 ? 's' : ''}. Put the column names in the first row.`;
        if (lines.length < 2) return 'Your file has the column names but no faculty rows.';
    }
    return null;
};

const downloadTemplate = () => {
    const blob = new Blob(['id,name,branch\nIARE001,Ravi Kumar,CSE\nIARE002,Priya Sharma,ECE\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'faculty-upload-template.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};

const ExampleTable = ({ columns, rows }) => (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[320px] text-left text-xs">
            <thead className="bg-gray-100 text-[10px] uppercase tracking-wider text-gray-500"><tr>{columns.map((column) => <th key={column} className="px-3 py-2 font-extrabold font-mono normal-case text-xs">{column}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-100">{rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className="px-3 py-2 font-semibold text-gray-700 whitespace-nowrap">{cell}</td>)}</tr>)}</tbody>
        </table>
    </div>
);

const BulkUploadModal = ({ onClose, onResult }) => {
    const { logout } = useAuth();
    const [file, setFile] = useState(null);
    const [fileError, setFileError] = useState('');
    const [dragging, setDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const inputRef = useRef(null);

    const choose = async (candidate) => {
        if (!candidate) return;
        const problem = await validateFile(candidate);
        setFileError(problem || '');
        setFile(problem ? null : candidate);
    };

    const handleUpload = async () => {
        if (!file) return;
        setUploading(true);
        try {
            onResult({ kind: 'success', data: await facultyApi.upload(file) });
        } catch (failure) {
            if (failure.status === 401) { logout(); return; }
            onResult({ kind: 'error', message: failure.message, validationErrors: failure.data?.validationErrors, retryable: failure.status === 0 || failure.status >= 500 });
        } finally {
            setUploading(false);
        }
    };

    return (
        <ModalShell title="Bulk Add Faculty" subtitle="Upload multiple faculty records at once." onClose={onClose} busy={uploading} size="max-w-2xl">
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-6">
                <div
                    onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(event) => { event.preventDefault(); setDragging(false); if (!uploading) choose(event.dataTransfer.files?.[0]); }}
                    className={`rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors ${dragging ? 'border-blue-400 bg-blue-50' : file ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200 bg-gray-50/50'}`}
                >
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">{file ? <FileSpreadsheet size={24} /> : <UploadCloud size={24} />}</div>
                    {file ? (
                        <>
                            <p className="text-sm font-bold text-gray-800 break-all">{file.name}</p>
                            <p className="text-xs text-gray-400 mt-0.5">{(file.size / 1024).toFixed(1)} KB</p>
                            <button type="button" disabled={uploading} onClick={() => { setFile(null); setFileError(''); if (inputRef.current) inputRef.current.value = ''; }} className="mt-2 text-xs font-bold text-blue-600 hover:underline disabled:opacity-50">Choose a different file</button>
                        </>
                    ) : (
                        <>
                            <p className="text-base font-bold text-gray-800">Upload CSV / Excel</p>
                            <p className="text-sm text-gray-500 mt-1">Drag &amp; drop your file here, or</p>
                            <button type="button" onClick={() => inputRef.current?.click()} className="mt-3 rounded-xl border border-gray-200 bg-white px-5 py-2 text-sm font-bold text-gray-700 shadow-sm hover:bg-gray-100">Browse Files</button>
                            <p className="mt-3 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">CSV • XLSX</p>
                        </>
                    )}
                    <input ref={inputRef} type="file" accept=".csv,.xlsx" className="hidden" disabled={uploading} onChange={(event) => choose(event.target.files?.[0])} />
                </div>
                {fileError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {fileError}</div>}

                <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <p className="text-sm font-bold text-gray-800">How to prepare your file</p>
                        <button type="button" onClick={downloadTemplate} className="flex items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"><Download size={14} /> Download Template</button>
                    </div>
                    <ol className="space-y-1.5 text-sm text-gray-600 list-decimal pl-5">
                        <li>Create a CSV or Excel (.xlsx) file.</li>
                        <li>Put the column names in the first row.</li>
                        <li>Use these three columns exactly: <span className="font-mono font-bold text-gray-800">id, name, branch</span></li>
                        <li>Add one faculty member per row.</li>
                        <li>Do not leave any value empty.</li>
                    </ol>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[['id', "Faculty's unique ID", 'IARE001'], ['name', "Faculty's full name", 'Ravi Kumar'], ['branch', "Faculty's branch", 'CSE']].map(([column, description, example]) => (
                        <div key={column} className="rounded-xl border border-gray-100 bg-white p-3">
                            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">{column}</span>
                            <p className="mt-2 text-xs font-semibold text-gray-600">{description}</p>
                            <p className="text-xs text-gray-400">e.g. {example}</p>
                        </div>
                    ))}
                </div>

                <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">Example (CSV or Excel)</p>
                    <ExampleTable columns={REQUIRED_COLUMNS} rows={EXAMPLE_ROWS} />
                    <p className="mt-2 text-xs text-gray-400">Make sure the first row contains the column names. In Excel, save the sheet as .xlsx.</p>
                </div>
            </div>
            <ModalFooter>
                <button type="button" onClick={onClose} disabled={uploading} className={secondaryButton}>Cancel</button>
                <button type="button" onClick={handleUpload} disabled={!file || uploading} className={primaryButton}>{uploading ? <><Loader2 size={16} className="animate-spin" /> Uploading...</> : <><UploadCloud size={16} /> Upload Faculty</>}</button>
            </ModalFooter>
        </ModalShell>
    );
};

const ResultTable = ({ title, caption, count, tone, columns, rows }) => {
    const styles = tone === 'green' ? { box: 'border-emerald-100 bg-emerald-50/40', pill: 'bg-emerald-100 text-emerald-700' } : tone === 'red' ? { box: 'border-red-100 bg-red-50/40', pill: 'bg-red-100 text-red-700' } : { box: 'border-amber-100 bg-amber-50/50', pill: 'bg-amber-100 text-amber-700' };
    return (
        <div className={`rounded-2xl border p-4 text-left ${styles.box}`}>
            <div className="flex items-center justify-between gap-3 mb-1">
                <p className="text-xs font-bold text-gray-800 uppercase tracking-widest">{title}</p>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${styles.pill}`}>{count}</span>
            </div>
            {caption && <p className="text-xs text-gray-500 mb-3">{caption}</p>}
            <div className="max-h-56 overflow-auto rounded-xl border border-gray-200 bg-white">
                <table className="w-full min-w-[360px] text-left text-xs">
                    <thead className="sticky top-0 bg-gray-100 text-[10px] uppercase tracking-wider text-gray-500"><tr>{columns.map((column) => <th key={column} className="px-3 py-2 font-extrabold whitespace-nowrap">{column}</th>)}</tr></thead>
                    <tbody className="divide-y divide-gray-100">{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className={`px-3 py-2 font-semibold text-gray-700 ${cellIndex === 0 ? 'whitespace-nowrap font-mono' : 'break-words'}`}>{cell}</td>)}</tr>)}</tbody>
                </table>
            </div>
        </div>
    );
};

const SummaryTile = ({ label, value, tone }) => {
    const tones = { gray: 'bg-gray-50 border-gray-100 text-gray-800', green: 'bg-emerald-50 border-emerald-100 text-emerald-700', amber: 'bg-amber-50 border-amber-100 text-amber-700', red: 'bg-red-50 border-red-100 text-red-700' };
    return <div className={`p-4 rounded-2xl border text-left ${tones[tone]}`}><p className="text-[10px] uppercase font-bold tracking-wider mb-1 opacity-70">{label}</p><p className="text-3xl font-black">{value}</p></div>;
};

const UploadResultModal = ({ result, onClose, onRetry }) => {
    if (result.kind === 'success') {
        const { data } = result;
        const created = Array.isArray(data.created) ? data.created : [];
        const skipped = Array.isArray(data.skipped) ? data.skipped : [];
        const summary = data.summary || {};
        return (
            <ModalShell title="Faculty Upload Complete" subtitle={data.message} onClose={onClose} size="max-w-2xl">
                <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-5">
                    <div className="grid grid-cols-3 gap-3">
                        <SummaryTile label="Total Rows" value={summary.totalRows ?? created.length + skipped.length} tone="gray" />
                        <SummaryTile label="Created" value={summary.created ?? created.length} tone="green" />
                        <SummaryTile label="Skipped" value={summary.skipped ?? skipped.length} tone={skipped.length ? 'amber' : 'gray'} />
                    </div>
                    {created.length > 0 && <ResultTable title="Created Faculty" caption={`${created.length} faculty ${created.length === 1 ? 'member was' : 'members were'} added successfully.`} count={created.length} tone="green" columns={['Faculty ID', 'Name', 'Branch', 'Email']} rows={created.map((item) => [item.facultyid, item.name, item.branch, item.email])} />}
                    {skipped.length > 0 && <ResultTable title="Skipped Faculty" caption="These rows were not added. Nothing was changed for them." count={skipped.length} tone="amber" columns={['Faculty ID', 'Reason']} rows={skipped.map((item) => [item.facultyid, item.reason])} />}
                    {created.length === 0 && skipped.length === 0 && <p className="text-center text-sm font-semibold text-gray-500">No faculty rows were processed.</p>}
                </div>
                <ModalFooter><button type="button" onClick={onClose} className={primaryButton}><Check size={16} /> Done</button></ModalFooter>
            </ModalShell>
        );
    }

    const errors = Array.isArray(result.validationErrors) ? result.validationErrors : [];
    return (
        <ModalShell title={errors.length ? 'Please Fix Your File' : 'Upload Failed'} onClose={onClose} size="max-w-2xl">
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-5">
                <div className="flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"><AlertTriangle size={18} className="mt-0.5 flex-shrink-0" /> <span>{result.message}</span></div>
                {errors.length > 0 && <ResultTable title="Rows To Fix" count={errors.length} tone="red" columns={['Row', 'Faculty ID', 'Problem']} rows={errors.map((item) => [item.row ?? '—', item.facultyid ?? '—', Array.isArray(item.errors) ? item.errors.join(' ') : '—'])} />}
                <div><p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">Expected columns</p><div className="flex gap-2">{REQUIRED_COLUMNS.map((column) => <span key={column} className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">{column}</span>)}</div></div>
            </div>
            <ModalFooter>
                <button type="button" onClick={onClose} className={secondaryButton}>Close</button>
                {(errors.length > 0 || result.retryable) && <button type="button" onClick={onRetry} className={primaryButton}><UploadCloud size={16} /> {result.retryable ? 'Try Again' : 'Choose Another File'}</button>}
            </ModalFooter>
        </ModalShell>
    );
};

// ---- Page --------------------------------------------------------------------------------------------------------

const ManageFacultyPage = () => {
    const { logout } = useAuth();
    const [animate, setAnimate] = useState(false);
    const [page, setPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState('');
    const [search, setSearch] = useState('');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [modal, setModal] = useState({ type: null, faculty: null });
    const [uploadResult, setUploadResult] = useState(null);
    const [created, setCreated] = useState(null);
    const [toast, setToast] = useState({ message: '', type: 'success' });
    const requestId = useRef(0);
    const logoutRef = useRef(logout);
    useEffect(() => { logoutRef.current = logout; }, [logout]);

    useEffect(() => { const timeout = setTimeout(() => setAnimate(true), 50); return () => clearTimeout(timeout); }, []);
    useEffect(() => { const handle = setTimeout(() => { setSearch(searchTerm.trim()); setPage(1); }, 400); return () => clearTimeout(handle); }, [searchTerm]);

    // Always fetch from the backend; a request counter drops responses that arrive after a newer request started.
    useEffect(() => {
        const id = ++requestId.current;
        setLoading(true);
        setError(null);
        facultyApi.getAll({ page, limit: LIMIT, search })
            .then((body) => { if (id === requestId.current) setData(body); })
            .catch((failure) => {
                if (id !== requestId.current) return;
                if (failure.status === 401) { logoutRef.current(); return; }
                setData(null);
                setError({ status: failure.status, message: failure.message });
            })
            .finally(() => { if (id === requestId.current) setLoading(false); });
    }, [page, search, reloadKey]);

    const reload = useCallback(() => setReloadKey((key) => key + 1), []);
    const showToast = (message, type = 'success') => setToast({ message, type });
    const dismissToast = useCallback(() => setToast({ message: '', type: 'success' }), []);
    const closeModal = useCallback(() => setModal({ type: null, faculty: null }), []);

    const faculty = data?.faculty ?? [];
    const pagination = data?.pagination;

    const handleUploadResult = (result) => {
        setModal({ type: null, faculty: null });
        setUploadResult(result);
        if (result.kind === 'success') reload();
    };

    const handleCreate = async (payload) => {
        try {
            const body = await facultyApi.create(payload);
            setCreated({ message: body.message || 'Faculty created successfully.', faculty: body.faculty });
            closeModal();
            reload();
            return null;
        } catch (failure) {
            if (failure.status === 401) { logoutRef.current(); return null; }
            return failure.message;
        }
    };

    const handleUpdate = async (changes) => {
        try {
            const body = await facultyApi.update(modal.faculty.facultyid, changes);
            showToast(body.message || 'Faculty updated successfully.');
            closeModal();
            reload();
            return null;
        } catch (failure) {
            if (failure.status === 401) { logoutRef.current(); return null; }
            return failure.message;
        }
    };

    const handleDelete = async () => {
        try {
            const body = await facultyApi.delete(modal.faculty.facultyid);
            showToast(body.message || 'Faculty deleted successfully.');
            closeModal();
            // If that was the last record on this page, step back one page; otherwise reload in place.
            if (faculty.length === 1 && page > 1) setPage(page - 1); else reload();
            return null;
        } catch (failure) {
            if (failure.status === 401) { logoutRef.current(); return null; }
            return failure.message;
        }
    };

    const openUpload = () => setModal({ type: 'upload', faculty: null });

    const renderContent = () => {
        if (loading) {
            return <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-in fade-in">{Array(8).fill(0).map((_, index) => <SkeletonCard key={index} />)}</div>;
        }
        if (error) {
            return <StatusDisplay title="Could Not Load Faculty" message={error.message} icon={ServerCrash} colorClass="red" action={<button type="button" onClick={reload} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Retry</button>} />;
        }
        if (faculty.length === 0) {
            return search
                ? <StatusDisplay title="No Matching Faculty" message="No faculty match your current search." icon={Search} colorClass="gray" action={<button type="button" onClick={() => { setSearchTerm(''); setSearch(''); }} className="text-blue-600 font-bold underline decoration-2 underline-offset-4">Clear Search</button>} />
                : <StatusDisplay title="No Faculty Found" message="There are currently no faculty records to display." icon={Users} colorClass="amber" action={<button type="button" onClick={openUpload} className="px-6 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl font-bold text-sm shadow-md flex items-center gap-2"><UploadCloud size={16} /> Bulk Add Faculty</button>} />;
        }

        return (
            <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-in fade-in slide-in-from-bottom-4">
                    {faculty.map((member) => (
                        <div key={member.facultyid} className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col hover:shadow-lg hover:border-blue-200 transition-all duration-300 overflow-hidden">
                            <div className="p-6 flex-grow min-w-0">
                                <div className="flex items-center gap-4">
                                    <FacultyAvatar name={member.name} />
                                    <div className="min-w-0">
                                        <h3 className="text-base font-bold text-gray-900 truncate" title={member.name}>{member.name}</h3>
                                        <p className="mt-0.5 text-xs font-semibold text-gray-500 font-mono uppercase tracking-wide truncate">{member.facultyid}</p>
                                    </div>
                                </div>
                                <div className="mt-5 flex flex-wrap gap-2">
                                    <InfoTag icon={<Briefcase size={12} />} text={member.branch || 'N/A'} color="border-indigo-100 bg-indigo-50 text-indigo-700" />
                                    {text(member.designation).trim() && <InfoTag icon={<UserCheck size={12} />} text={member.designation} color="border-teal-100 bg-teal-50 text-teal-700" />}
                                </div>
                            </div>
                            <div className="p-3 bg-white border-t border-gray-100 flex items-center gap-2">
                                <button type="button" onClick={() => setModal({ type: 'view', faculty: member })} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors flex items-center justify-center gap-1.5"><Eye size={14} /> View</button>
                                <button type="button" onClick={() => setModal({ type: 'edit', faculty: member })} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"><Edit size={14} /> Modify</button>
                                <button type="button" onClick={() => setModal({ type: 'delete', faculty: member })} aria-label={`Delete ${member.name}`} title="Delete" className="p-2.5 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 transition-colors flex items-center justify-center"><Trash2 size={16} /></button>
                            </div>
                        </div>
                    ))}
                </div>
                {pagination && (
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-8 pt-6 border-t border-gray-100">
                        <p className="text-sm font-medium text-gray-500">Showing {(pagination.page - 1) * pagination.limit + 1}–{(pagination.page - 1) * pagination.limit + faculty.length} of {pagination.total}</p>
                        <div className="flex items-center gap-4">
                            <button type="button" onClick={() => setPage(pagination.page - 1)} disabled={pagination.page <= 1} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"><ChevronLeft size={16} /> Previous</button>
                            <span className="text-sm font-bold text-gray-900 whitespace-nowrap">Page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
                            <button type="button" onClick={() => setPage(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">Next <ChevronRight size={16} /></button>
                        </div>
                    </div>
                )}
            </>
        );
    };

    return (
        <div className="min-h-screen font-sans bg-[#F3F4F6] pb-10">
            <Toast message={toast.message} type={toast.type} onDismiss={dismissToast} />

            <div className="relative overflow-hidden rounded-bl-[1.5rem] rounded-br-[1.5rem] bg-gradient-to-br from-[#071225] via-[#0A1B3A] to-[#071225] shadow-2xl sm:rounded-bl-[2rem] sm:rounded-br-[2rem]">
                <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-blue-500/10 blur-xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-blue-600/10 blur-xl" />
                <div className="relative z-10 px-4 pb-6 pt-2 sm:px-6 lg:px-8 lg:pb-8">
                    <Header animate={animate} />
                    <div className="my-3 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                    <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <SectionHeader title="Manage Faculty" description="Manage and maintain faculty records across the institution" animate={animate} />
                        <div className={`self-start sm:self-auto flex flex-wrap gap-3 transition-all duration-300 ${animate ? 'opacity-100' : 'opacity-0'}`}>
                            <button type="button" onClick={() => setModal({ type: 'add', faculty: null })} className="px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 bg-white text-gray-900 shadow-xl hover:scale-105 transition-all duration-300">
                                <UserPlus size={16} /> Add Faculty
                            </button>
                            <button type="button" onClick={openUpload} className="px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 bg-white/10 text-white border border-white/20 shadow-xl hover:bg-white/20 hover:scale-105 transition-all duration-300">
                                <UploadCloud size={16} /> Bulk Add Faculty
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <main className="relative z-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                <div className="bg-white rounded-3xl p-6 lg:p-8 shadow-xl border border-gray-100 min-h-[500px]">
                    <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-5 mb-8 border-b border-gray-100 pb-6">
                        <div className="min-w-0">
                            <h3 className="text-2xl font-bold text-gray-800 flex flex-wrap items-center gap-3 tracking-tight">
                                Faculty
                                {pagination && <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-0.5 rounded-full font-bold">{pagination.total} Faculty</span>}
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">Search by faculty ID, name, email or branch.</p>
                        </div>
                        {!error && (
                            <div className="relative w-full xl:w-80">
                                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                <input type="text" placeholder="Search faculty..." aria-label="Search faculty" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} className="w-full p-3 pl-10 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-300 transition-all" />
                            </div>
                        )}
                    </div>
                    {renderContent()}
                </div>
            </main>

            {modal.type === 'view' && <ViewFacultyModal key={modal.faculty.facultyid} facultyid={modal.faculty.facultyid} onClose={closeModal} onEdit={() => setModal({ type: 'edit', faculty: modal.faculty })} onDelete={() => setModal({ type: 'delete', faculty: modal.faculty })} />}
            {modal.type === 'edit' && <EditFacultyModal key={modal.faculty.facultyid} facultyid={modal.faculty.facultyid} onClose={closeModal} onSubmit={handleUpdate} />}
            {modal.type === 'delete' && <DeleteFacultyModal faculty={modal.faculty} onClose={closeModal} onConfirm={handleDelete} />}
            {modal.type === 'add' && <AddFacultyModal onClose={closeModal} onSubmit={handleCreate} />}
            {created && <CreatedFacultyModal faculty={created.faculty} message={created.message} onClose={() => setCreated(null)} />}
            {modal.type === 'upload' && <BulkUploadModal onClose={closeModal} onResult={handleUploadResult} />}
            {uploadResult && <UploadResultModal result={uploadResult} onClose={() => setUploadResult(null)} onRetry={() => { setUploadResult(null); openUpload(); }} />}
        </div>
    );
};

export default ManageFacultyPage;
