import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    AlertCircle, Briefcase, Building, Check, ChevronDown, ChevronLeft, ChevronRight, Edit, Eye, FolderOpen,
    Loader2, Plus, Search, ServerCrash, Trash2, Users, X, XCircle,
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext';
import { studentApi } from '../../api/superAdminApi';

const SEMESTERS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const BRANCHES = ['CSE', 'CSE (AI&ML)', 'CSE (CS)', 'CSE (DS)', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL'];
const LIMIT = 20;
const text = (value) => (typeof value === 'string' ? value : '');
// Section is stored canonically as trimmed UPPERCASE. Older records may hold "a" or " A ", so comparisons normalize too.
const normalizeSection = (value) => text(value).trim().toUpperCase();

const SectionHeader = ({ title, description, animate }) => (
    <div className={`transition-all duration-1000 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
        <div className="flex items-center">
            <div className="w-1.5 h-6 bg-gradient-to-b from-blue-400 to-blue-600 rounded-full mr-3 shadow-lg shadow-blue-500/30"></div>
            <h2 className="text-xl font-bold text-white tracking-wide">{title}</h2>
        </div>
        <p className="mt-1 ml-[1.125rem] text-sm text-blue-100/60">{description}</p>
    </div>
);

const NativeSelect = ({ options, value, onChange, placeholder, icon: Icon, id }) => (
    <div className="relative w-full">
        {Icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10">{React.createElement(Icon, { size: 18 })}</div>}
        <div className="relative">
            <select id={id} value={value} aria-label={placeholder} onChange={(event) => onChange(event.target.value)} className={`w-full p-3 ${Icon ? 'pl-10' : 'pl-3'} pr-10 bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 block appearance-none outline-none transition-all cursor-pointer font-medium`}>
                <option value="" disabled hidden>{placeholder}</option>
                {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500"><ChevronDown size={16} /></div>
        </div>
    </div>
);

const InfoTag = ({ icon, text: label, color }) => (
    <div className={`flex items-center gap-1.5 text-xs font-bold py-1 px-2.5 rounded-md border ${color}`}>
        {icon}
        <span className="uppercase text-[10px] tracking-wide">{label}</span>
    </div>
);

// Profile photos live at a deterministic S3 path built from the roll number; no extra backend call is needed.
const getStudentProfileUrl = (rollno) => `https://iare-data.s3.ap-south-1.amazonaws.com/uploads/STUDENTS/${encodeURIComponent(rollno)}/${encodeURIComponent(rollno)}.jpg`;

// Initials are always rendered underneath; the photo fades in only once it has loaded.
// A failed image is marked once and never retried, so the box never changes size or shows a broken icon.
const StudentAvatar = ({ rollno, name, size = 'w-16 h-16 text-xl', className = '' }) => {
    const [photo, setPhoto] = useState({ rollno: null, status: 'loading' });
    const status = photo.rollno === rollno ? photo.status : 'loading';
    return (
        <div className={`${size} ${className} relative flex-shrink-0 overflow-hidden rounded-full border-2 border-white shadow-md bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold`}>
            {text(name).trim().charAt(0).toUpperCase() || '?'}
            {rollno && status !== 'error' && (
                <img src={getStudentProfileUrl(rollno)} alt={name} loading="lazy"
                    onLoad={() => setPhoto({ rollno, status: 'loaded' })}
                    onError={() => setPhoto({ rollno, status: 'error' })}
                    className={`absolute inset-0 h-full w-full object-cover bg-gray-100 transition-opacity duration-300 ${status === 'loaded' ? 'opacity-100' : 'opacity-0'}`} />
            )}
        </div>
    );
};

const SkeletonCard = () => (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col h-[196px] animate-pulse">
        <div className="flex items-center gap-4 mb-5">
            <div className="w-14 h-14 rounded-full bg-gray-200"></div>
            <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-100 rounded w-1/2"></div>
            </div>
        </div>
        <div className="flex gap-2 mb-auto">
            <div className="h-6 bg-gray-100 rounded w-16"></div>
            <div className="h-6 bg-gray-100 rounded w-16"></div>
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
const primaryButton = `${priority} py-2.5 px-6 text-white bg-slate-900 hover:bg-black rounded-xl font-bold shadow-md text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60`;
const dangerButton = `${priority} py-2.5 px-6 text-white bg-red-600 hover:bg-red-700 rounded-xl font-bold shadow-md text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60`;
const inputClass = 'w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-50 focus:border-blue-300 outline-none disabled:text-gray-400 disabled:bg-gray-100';

const Field = ({ label, htmlFor, error, children }) => (
    <div>
        <label htmlFor={htmlFor} className="block text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-1.5">{label}</label>
        {children}
        {error && <p className="text-xs font-semibold text-rose-600 mt-1">{error}</p>}
    </div>
);

const Detail = ({ label, children }) => (
    <div className="bg-white p-3 rounded-xl border border-gray-100 min-w-0">
        <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1">{label}</span>
        <span className="text-sm font-bold text-gray-800 break-words">{children || '—'}</span>
    </div>
);

// `batches` is a list of { sector, batch } assignments; `batch` is a legacy plain string.
const assignments = (student) => (Array.isArray(student.batches) ? student.batches.filter((entry) => entry && text(entry.batch)) : []);
const batchLabel = (student) => text(student.batch).trim() || [...new Set(assignments(student).map((entry) => entry.batch))].join(', ');
const batchDetail = (student) => assignments(student).map((entry) => `${text(entry.sector).toUpperCase() || '—'} · ${entry.batch}`).join(', ') || text(student.batch).trim();

// View/Modify always load the full record from GET /students/get-student; the list row is never the source of truth.
const useStudentDetail = (semester, rollno) => {
    const [state, setState] = useState({ student: null, error: null, loading: true });
    const [attempt, setAttempt] = useState(0);
    const { logout } = useAuth();
    const logoutRef = useRef(logout);
    useEffect(() => { logoutRef.current = logout; }, [logout]);

    useEffect(() => {
        let cancelled = false;
        setState({ student: null, error: null, loading: true });
        studentApi.get(semester, rollno)
            .then((body) => { if (!cancelled) setState({ student: body.student, error: null, loading: false }); })
            .catch((failure) => {
                if (cancelled) return;
                if (failure.status === 401) { logoutRef.current(); return; }
                setState({ student: null, error: failure.message, loading: false });
            });
        return () => { cancelled = true; };
    }, [semester, rollno, attempt]);

    return { ...state, retry: () => setAttempt((count) => count + 1) };
};

const DetailState = ({ loading, error, onRetry }) => (
    <div className="flex-1 min-h-0 p-8 flex flex-col items-center justify-center gap-4 text-center">
        {loading ? (
            <><Loader2 size={32} className="animate-spin text-blue-600" /><p className="text-sm font-semibold text-gray-500">Loading student...</p></>
        ) : (
            <><div className="p-3 rounded-2xl bg-red-50 text-red-600"><AlertCircle size={28} /></div><p role="alert" className="text-sm font-semibold text-gray-700 max-w-xs">{error}</p><button type="button" onClick={onRetry} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Retry</button></>
        )}
    </div>
);

const ViewStudentModal = ({ semester, rollno, onClose, onEdit, onDelete }) => {
    const { student, error, loading, retry } = useStudentDetail(semester, rollno);
    return (
        <ModalShell title="Student Details" subtitle={`Semester ${semester} · master registry`} onClose={onClose} size="max-w-xl">
            {!student ? <DetailState loading={loading} error={error} onRetry={retry} /> : (
                <>
                    <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-5">
                        <div className="bg-gray-50 p-5 rounded-3xl border border-gray-200 flex items-center gap-4">
                            <StudentAvatar rollno={student.rollno} name={student.name} size="w-20 h-20 text-3xl" />
                            <div className="min-w-0">
                                <h2 className="text-lg font-bold text-gray-900 break-words">{student.name}</h2>
                                <p className="font-bold text-gray-400 text-sm font-mono break-all">{student.rollno}</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Detail label="Branch">{student.branch}</Detail>
                            <Detail label="Batch">{batchDetail(student)}</Detail>
                            <Detail label="Section">{text(student.section).trim()}</Detail>
                            <div className="col-span-2"><Detail label="Email"><span className="break-all">{student.email}</span></Detail></div>
                        </div>
                    </div>
                    <ModalFooter>
                        <button type="button" onClick={onClose} className={secondaryButton}>Close</button>
                        <button type="button" onClick={() => onDelete(student)} className="py-2.5 px-6 rounded-xl font-bold text-sm text-red-600 bg-red-50 hover:bg-red-100 transition-colors flex items-center justify-center gap-2"><Trash2 size={16} /> Delete Student</button>
                        <button type="button" onClick={() => onEdit(student)} className={primaryButton}><Edit size={16} /> Modify Student</button>
                    </ModalFooter>
                </>
            )}
        </ModalShell>
    );
};

// Modify: the backend accepts name, email, branch and section. Roll number and semester identify the student and are read-only.
const EditStudentForm = ({ student, semester, branchOptions, onClose, onSubmit }) => {
    const [form, setForm] = useState({ name: text(student.name), email: text(student.email), branch: text(student.branch), section: text(student.section) });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const options = branchOptions.includes(form.branch) || !form.branch ? branchOptions : [...branchOptions, form.branch];

    const handleSubmit = async (event) => {
        event.preventDefault();
        const next = {};
        if (!form.name.trim()) next.name = 'Name is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
        if (!form.branch.trim()) next.branch = 'Branch is required.';
        const section = normalizeSection(form.section);
        const previousSection = normalizeSection(student.section);
        if (!section && previousSection) next.section = 'Section is required.';
        setErrors(next);
        if (Object.keys(next).length) return;

        const changes = {};
        if (form.name.trim() !== student.name) changes.name = form.name.trim();
        if (form.email.trim().toLowerCase() !== text(student.email).toLowerCase()) changes.email = form.email.trim();
        if (form.branch.trim() !== student.branch) changes.branch = form.branch.trim();
        if (section && section !== previousSection) changes.section = section; // trimmed + uppercase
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
                    <StudentAvatar rollno={student.rollno} name={student.name} size="w-14 h-14 text-xl" />
                    <div className="min-w-0"><p className="font-bold text-gray-900 break-words">{student.name}</p><p className="font-mono text-xs font-bold text-gray-400 break-all">{student.rollno}</p></div>
                </div>
                {formError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {formError}</div>}
                <div className="grid grid-cols-2 gap-4">
                    <Field label="Roll Number" htmlFor="stu-roll"><input id="stu-roll" value={student.rollno} disabled className={`${inputClass} font-mono`} /></Field>
                    <Field label="Semester" htmlFor="stu-sem"><input id="stu-sem" value={semester} disabled className={inputClass} /></Field>
                </div>
                <Field label="Name" htmlFor="stu-name" error={errors.name}><input id="stu-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} /></Field>
                <Field label="Email" htmlFor="stu-email" error={errors.email}><input id="stu-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={inputClass} /></Field>
                <Field label="Branch" htmlFor="stu-branch" error={errors.branch}><NativeSelect id="stu-branch" options={options.map((value) => ({ value, label: value }))} value={form.branch} onChange={(value) => setForm({ ...form, branch: value })} placeholder="Select branch" /></Field>
                <Field label="Section" htmlFor="stu-section" error={errors.section}><input id="stu-section" value={form.section} onChange={(event) => setForm({ ...form, section: event.target.value })} placeholder="e.g. A" autoComplete="off" className={inputClass} /></Field>
            </div>
            <ModalFooter>
                <button type="button" onClick={onClose} disabled={saving} className={secondaryButton}>Cancel</button>
                <button type="submit" disabled={saving} className={primaryButton}>{saving ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : <><Check size={16} /> Save Changes</>}</button>
            </ModalFooter>
        </form>
    );
};

const EditStudentModal = ({ semester, rollno, branchOptions, onClose, onSubmit }) => {
    const { student, error, loading, retry } = useStudentDetail(semester, rollno);
    return (
        <ModalShell title="Modify Student" subtitle={`${rollno} · Semester ${semester}`} onClose={onClose}>
            {!student ? <DetailState loading={loading} error={error} onRetry={retry} /> : <EditStudentForm student={student} semester={semester} branchOptions={branchOptions} onClose={onClose} onSubmit={onSubmit} />}
        </ModalShell>
    );
};

const AddStudentModal = ({ semester, branchOptions, onClose, onSubmit }) => {
    const [form, setForm] = useState({ rollno: '', name: '', branch: '', section: '' });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        const next = {};
        const roll = form.rollno.trim();
        if (!roll) next.rollno = 'Roll number is required.';
        else if (!/^[A-Za-z0-9]+$/.test(roll)) next.rollno = 'Use letters and numbers only.';
        if (!form.name.trim()) next.name = 'Name is required.';
        if (!form.branch) next.branch = 'Select a branch.';
        const section = normalizeSection(form.section);
        if (!section) next.section = 'Section is required.';
        setErrors(next);
        if (Object.keys(next).length) return;

        setSaving(true);
        setFormError('');
        const failure = await onSubmit({ semname: semester, rollno: roll, name: form.name.trim(), branch: form.branch, section });
        if (failure) { setFormError(failure); setSaving(false); }
    };

    return (
        <ModalShell title="Add Student" subtitle={`Register a student in Semester ${semester}`} onClose={onClose} busy={saving}>
            <form onSubmit={handleSubmit} noValidate className="flex flex-col min-h-0 flex-1">
                <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-4">
                    {formError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {formError}</div>}
                    <Field label="Roll Number" htmlFor="new-roll" error={errors.rollno}><input id="new-roll" value={form.rollno} onChange={(event) => setForm({ ...form, rollno: event.target.value })} placeholder="e.g. 23CS001" className={`${inputClass} font-mono`} /></Field>
                    <Field label="Name" htmlFor="new-name" error={errors.name}><input id="new-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Student name" className={inputClass} /></Field>
                    <Field label="Branch" htmlFor="new-branch" error={errors.branch}><NativeSelect id="new-branch" options={branchOptions.map((value) => ({ value, label: value }))} value={form.branch} onChange={(value) => setForm({ ...form, branch: value })} placeholder="Select branch" /></Field>
                    <Field label="Section" htmlFor="new-section" error={errors.section}><input id="new-section" value={form.section} onChange={(event) => setForm({ ...form, section: event.target.value })} placeholder="e.g. A" autoComplete="off" className={inputClass} /></Field>
                </div>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={saving} className={secondaryButton}>Cancel</button>
                    <button type="submit" disabled={saving} className={primaryButton}>{saving ? <><Loader2 size={16} className="animate-spin" /> Registering...</> : <><Plus size={16} /> Add Student</>}</button>
                </ModalFooter>
            </form>
        </ModalShell>
    );
};

const CreatedStudentModal = ({ result, onClose, onAddAnother }) => (
    <ModalShell title="Student Registered Successfully" subtitle={result.message} onClose={onClose} size="max-w-xl">
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-5">
            <div className="bg-gray-50 p-5 rounded-3xl border border-gray-200 flex items-center gap-4">
                <StudentAvatar rollno={result.student.rollno} name={result.student.name} size="w-14 h-14 text-xl" />
                <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 break-words">{result.student.name}</h4>
                    <p className="text-sm text-gray-500 font-mono break-all">{result.student.rollno}</p>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <Detail label="Semester">{result.student.sem}</Detail>
                <Detail label="Branch">{result.student.branch}</Detail>
                <Detail label="Section">{text(result.student.section).trim()}</Detail>
                <Detail label="Email"><span className="break-all">{result.student.email}</span></Detail>
                <Detail label="Collection"><span className="font-mono text-xs break-all">{result.collectionName}</span></Detail>
            </div>
        </div>
        <ModalFooter>
            <button type="button" onClick={onAddAnother} className={secondaryButton}>Add Another Student</button>
            <button type="button" onClick={onClose} className={primaryButton}><Check size={16} /> Done</button>
        </ModalFooter>
    </ModalShell>
);

const DeleteStudentModal = ({ student, semester, onClose, onConfirm }) => {
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState('');

    const handleConfirm = async () => {
        setDeleting(true);
        setError('');
        const failure = await onConfirm();
        if (failure) { setError(failure); setDeleting(false); }
    };

    return (
        <ModalShell title="Delete Student?" onClose={onClose} busy={deleting} size="max-w-md">
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-4">
                <div className="mx-auto w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center"><Trash2 size={26} /></div>
                {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {error}</div>}
                <div className="rounded-2xl border border-red-100 bg-red-50/60 p-4 text-center">
                    <p className="text-base font-bold text-gray-900 break-words">{student.name}</p>
                    <p className="text-sm font-bold font-mono text-gray-500 break-all">{student.rollno}</p>
                </div>
                <p className="text-sm text-center text-gray-600">This will remove the student from the <strong>Semester {semester}</strong> master registry and remove matching attendance records for this semester. This cannot be undone.</p>
            </div>
            <ModalFooter>
                <button type="button" onClick={onClose} disabled={deleting} className={secondaryButton}>Cancel</button>
                <button type="button" onClick={handleConfirm} disabled={deleting} className={dangerButton}>{deleting ? <><Loader2 size={16} className="animate-spin" /> Deleting...</> : <><Trash2 size={16} /> Delete Student</>}</button>
            </ModalFooter>
        </ModalShell>
    );
};

const ManageStudentsPage = () => {
    const { logout } = useAuth();
    const [animate, setAnimate] = useState(false);
    const [semester, setSemester] = useState('I');
    const [page, setPage] = useState(1);
    const [searchTerm, setSearchTerm] = useState('');
    const [search, setSearch] = useState('');
    const [branch, setBranch] = useState('');
    const [section, setSection] = useState('');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [modal, setModal] = useState({ type: null, student: null });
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
        studentApi.list({ semname: semester, page, limit: LIMIT, search, branch, section })
            .then((body) => { if (id === requestId.current) setData(body); })
            .catch((failure) => {
                if (id !== requestId.current) return;
                if (failure.status === 401) { logoutRef.current(); return; }
                setData(null);
                setError({ status: failure.status, message: failure.message });
            })
            .finally(() => { if (id === requestId.current) setLoading(false); });
    }, [semester, page, search, branch, section, reloadKey]);

    const reload = useCallback(() => setReloadKey((key) => key + 1), []);
    const showToast = (message, type = 'success') => setToast({ message, type });
    const dismissToast = useCallback(() => setToast({ message: '', type: 'success' }), []);
    const closeModal = useCallback(() => setModal({ type: null, student: null }), []);

    const loadedStudents = data?.students ?? [];
    // The Section filter is sent to the server; the same normalized comparison is applied to the returned page as a guard.
    const students = section ? loadedStudents.filter((student) => normalizeSection(student.section) === section) : loadedStudents;
    const pagination = data?.pagination;
    const branchOptions = Array.from(new Set([...BRANCHES, ...loadedStudents.map((student) => student.branch).filter(Boolean)]));
    // Section choices come from the loaded records (no hardcoded list), keeping the active choice selectable.
    const sectionOptions = Array.from(new Set([...loadedStudents.map((student) => normalizeSection(student.section)), section].filter(Boolean))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const filtering = Boolean(search || branch || section);

    const changeSemester = (value) => { setSemester(value); setPage(1); setSearchTerm(''); setSearch(''); setBranch(''); setSection(''); };

    const handleCreate = async (payload) => {
        try {
            const body = await studentApi.create(payload);
            setCreated({ message: body.message, collectionName: body.collectionName, student: body.student });
            closeModal();
            reload();
            return null;
        } catch (failure) {
            if (failure.status === 401) { logout(); return null; }
            return failure.message;
        }
    };

    const handleUpdate = async (changes) => {
        try {
            const body = await studentApi.update(semester, modal.student.rollno, changes);
            showToast(body.message || 'Student updated successfully.');
            closeModal();
            reload();
            return null;
        } catch (failure) {
            if (failure.status === 401) { logout(); return null; }
            reload(); // the list always reflects what the backend actually stored
            return failure.status >= 500 ? `${failure.message} The list was refreshed, so check whether the change was applied.` : failure.message;
        }
    };

    const handleDelete = async () => {
        try {
            const body = await studentApi.remove(semester, modal.student.rollno);
            showToast(body.message || 'Student deleted.');
            closeModal();
            // If that was the last student on this page, go back one page; otherwise reload in place.
            if (students.length === 1 && page > 1) setPage(page - 1); else reload();
            return null;
        } catch (failure) {
            if (failure.status === 401) { logout(); return null; }
            return failure.message;
        }
    };

    const renderContent = () => {
        if (loading) {
            return <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-in fade-in">{Array(8).fill(0).map((_, index) => <SkeletonCard key={index} />)}</div>;
        }
        if (error) {
            const missing = error.status === 404;
            return <StatusDisplay
                title={missing ? 'No Student Collection' : 'Could Not Load Students'}
                message={missing ? `Semester ${semester} has no student collection yet. Create it from System Administration.` : error.message}
                icon={missing ? FolderOpen : ServerCrash}
                colorClass={missing ? 'amber' : 'red'}
                action={!missing && <button type="button" onClick={reload} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Retry</button>}
            />;
        }
        if (students.length === 0) {
            return filtering
                ? <StatusDisplay title="No Matching Students" message="No students match your current search or filter." icon={Search} colorClass="gray" action={<button type="button" onClick={() => { setSearchTerm(''); setSearch(''); setBranch(''); setSection(''); }} className="text-blue-600 font-bold underline decoration-2 underline-offset-4">Reset Filters</button>} />
                : <StatusDisplay title="No Students Found" message={`There are no students registered for Semester ${semester}.`} icon={Users} colorClass="amber" />;
        }

        return (
            <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-in fade-in slide-in-from-bottom-4">
                    {students.map((student) => (
                        <div key={student.rollno} className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col hover:shadow-lg hover:border-blue-200 transition-all duration-300 overflow-hidden">
                            <div className="p-6 flex-grow min-w-0">
                                <div className="flex items-center gap-4">
                                    <StudentAvatar rollno={student.rollno} name={student.name} size="w-16 h-16 text-xl" />
                                    <div className="min-w-0">
                                        <h3 className="text-base font-bold text-gray-900 truncate" title={student.name}>{student.name}</h3>
                                        <p className="mt-0.5 text-xs font-semibold text-gray-500 font-mono uppercase tracking-wide truncate">{student.rollno}</p>
                                    </div>
                                </div>
                                <div className="mt-5 flex flex-wrap gap-2">
                                    <InfoTag icon={<Briefcase size={12} />} text={student.branch || 'N/A'} color="border-indigo-100 bg-indigo-50 text-indigo-700" />
                                    <InfoTag icon={<Building size={12} />} text={batchLabel(student) ? `Batch ${batchLabel(student)}` : 'Batch —'} color="border-teal-100 bg-teal-50 text-teal-700" />
                                    {normalizeSection(student.section) && <InfoTag icon={<Users size={12} />} text={`Section ${normalizeSection(student.section)}`} color="border-amber-100 bg-amber-50 text-amber-700" />}
                                </div>
                            </div>
                            <div className="p-3 bg-white border-t border-gray-100 flex items-center gap-2">
                                <button type="button" onClick={() => setModal({ type: 'view', student })} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors flex items-center justify-center gap-1.5"><Eye size={14} /> View</button>
                                <button type="button" onClick={() => setModal({ type: 'edit', student })} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"><Edit size={14} /> Modify</button>
                                <button type="button" onClick={() => setModal({ type: 'delete', student })} aria-label={`Delete ${student.name}`} title="Delete" className="p-2.5 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 transition-colors flex items-center justify-center"><Trash2 size={16} /></button>
                            </div>
                        </div>
                    ))}
                </div>
                {pagination && (
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-8 pt-6 border-t border-gray-100">
                        <p className="text-sm font-medium text-gray-500">Showing {(pagination.page - 1) * pagination.limit + 1}–{(pagination.page - 1) * pagination.limit + students.length} of {pagination.total}</p>
                        <div className="flex items-center gap-4">
                            <button type="button" onClick={() => setPage(pagination.page - 1)} disabled={!pagination.hasPreviousPage} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"><ChevronLeft size={16} /> Previous</button>
                            <span className="text-sm font-bold text-gray-900 whitespace-nowrap">Page {pagination.page} of {pagination.totalPages}</span>
                            <button type="button" onClick={() => setPage(pagination.page + 1)} disabled={!pagination.hasNextPage} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">Next <ChevronRight size={16} /></button>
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
                        <SectionHeader title="Manage Students" description="Manage and maintain students across semesters" animate={animate} />
                        <button type="button" onClick={() => setModal({ type: 'add', student: null })} className={`self-start sm:self-auto px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 bg-white text-gray-900 shadow-xl hover:scale-105 transition-all duration-300 ${animate ? 'opacity-100' : 'opacity-0'}`}>
                            <Plus size={16} /> Add Student
                        </button>
                    </div>
                </div>
            </div>

            <main className="relative z-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-6">
                <div className="bg-white rounded-2xl p-2 shadow-sm border border-gray-200 flex overflow-x-auto gap-2" role="tablist" aria-label="Semester">
                    {SEMESTERS.map((sem) => (
                        <button key={sem} type="button" role="tab" aria-selected={semester === sem} onClick={() => changeSemester(sem)} className={`flex-shrink-0 px-6 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${semester === sem ? 'bg-slate-900 text-white shadow-lg shadow-slate-200' : 'bg-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>Semester {sem}</button>
                    ))}
                </div>

                <div className="bg-white rounded-3xl p-6 lg:p-8 shadow-xl border border-gray-100 min-h-[500px]">
                    <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-5 mb-8 border-b border-gray-100 pb-6">
                        <div className="min-w-0">
                            <h3 className="text-2xl font-bold text-gray-800 flex flex-wrap items-center gap-3 tracking-tight">
                                Semester {semester}
                                {pagination && <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-0.5 rounded-full font-bold">{pagination.total} {pagination.total === 1 ? 'Student' : 'Students'}</span>}
                                {data?.collectionName && <span className="font-mono text-xs bg-gray-100 text-gray-600 border border-gray-200 px-2.5 py-0.5 rounded-full font-bold break-all">{data.collectionName}</span>}
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">Search by roll number, name or email.</p>
                        </div>
                        {!error && (
                            <div className="w-full xl:w-auto flex flex-col md:flex-row gap-3">
                                <div className="relative w-full md:w-72">
                                    <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    <input type="text" placeholder="Search students..." aria-label="Search students" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} className="w-full p-3 pl-10 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-300 transition-all" />
                                </div>
                                <div className="w-full md:w-52">
                                    <NativeSelect options={[{ value: 'All', label: 'All Branches' }, ...branchOptions.map((value) => ({ value, label: value }))]} value={branch || 'All'} onChange={(value) => { setBranch(value === 'All' ? '' : value); setPage(1); }} placeholder="All Branches" icon={Briefcase} />
                                </div>
                                <div className="w-full md:w-44">
                                    <NativeSelect options={[{ value: 'All', label: 'All Sections' }, ...sectionOptions.map((value) => ({ value, label: `Section ${value}` }))]} value={section || 'All'} onChange={(value) => { setSection(value === 'All' ? '' : value); setPage(1); }} placeholder="All Sections" icon={Users} />
                                </div>
                            </div>
                        )}
                    </div>
                    {renderContent()}
                </div>
            </main>

            {modal.type === 'view' && <ViewStudentModal key={modal.student.rollno} semester={semester} rollno={modal.student.rollno} onClose={closeModal} onEdit={() => setModal({ type: 'edit', student: modal.student })} onDelete={(student) => setModal({ type: 'delete', student })} />}
            {modal.type === 'edit' && <EditStudentModal key={modal.student.rollno} semester={semester} rollno={modal.student.rollno} branchOptions={branchOptions} onClose={closeModal} onSubmit={handleUpdate} />}
            {modal.type === 'add' && <AddStudentModal semester={semester} branchOptions={branchOptions} onClose={closeModal} onSubmit={handleCreate} />}
            {modal.type === 'delete' && <DeleteStudentModal student={modal.student} semester={semester} onClose={closeModal} onConfirm={handleDelete} />}
            {created && <CreatedStudentModal result={created} onClose={() => setCreated(null)} onAddAnother={() => { setCreated(null); setModal({ type: 'add', student: null }); }} />}
        </div>
    );
};

export default ManageStudentsPage;
