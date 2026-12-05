import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
    Database, Trash2, X, CheckCircle, Terminal, LayoutDashboard, Activity, PlusCircle, Archive,
    Loader2, AlertCircle, AlertTriangle, Layers, UploadCloud, Download, FileSpreadsheet, ClipboardList, GraduationCap, Info, Building2
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext'; 

// --- CONFIGURATION ---
const API_URL = import.meta.env.VITE_BASE_URL;

const SEMESTERS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

// Upload is only available for non-attendance collections (decided from the collection name returned by the backend).
const isUploadAllowed = (collectionName) => !String(collectionName).toLowerCase().includes('attendance');

const SectionHeader = ({ title, subtitle }) => (
    <div className="mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">{title}</h2>
        <p className="text-gray-500 text-sm mt-1">{subtitle}</p>
    </div>
);

const DbStatCard = ({ label, value, icon: Icon, color }) => (
    <div className={`bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-center gap-4 transition-all hover:shadow-md`}>
        <div className={`p-3 rounded-lg bg-${color}-50 text-${color}-600`}>{React.createElement(Icon, { size: 20 })}</div>
        <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{label}</p>
            <p className="text-xl font-bold text-gray-800">{value}</p>
        </div>
    </div>
);


// --- RESULT / ALERT MODAL ---
const tileTone = {
    green: 'bg-green-50 border-green-100 text-green-700',
    red: 'bg-red-50 border-red-100 text-red-700',
    amber: 'bg-amber-50 border-amber-100 text-amber-700',
    gray: 'bg-gray-50 border-gray-100 text-gray-800',
};

const RESULT_VARIANTS = {
    success: { Icon: CheckCircle, ring: 'bg-green-100 text-green-600', title: 'Upload Complete', button: 'bg-gray-900 hover:bg-black', buttonText: 'Acknowledged & Close' },
    rejected: { Icon: AlertTriangle, ring: 'bg-amber-100 text-amber-600', title: 'Upload Rejected', button: 'bg-gray-900 hover:bg-black', buttonText: 'Close' },
    validation: { Icon: AlertCircle, ring: 'bg-red-100 text-red-600', title: 'Validation Failed', button: 'bg-gray-900 hover:bg-black', buttonText: 'Close' },
    error: { Icon: AlertCircle, ring: 'bg-red-100 text-red-600', title: 'System Alert', button: 'bg-red-600 hover:bg-red-700', buttonText: 'Close' },
};

const ResultSection = ({ section }) => (
    <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 text-left border border-slate-200">
        <div className="flex items-center justify-between gap-3 mb-3">
            <p className="text-xs font-bold text-slate-800 uppercase tracking-widest">{section.title}</p>
            {section.count !== undefined && <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${section.tone === 'red' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{section.count}</span>}
        </div>
        {section.kind === 'chips' ? (
            <div className="flex flex-wrap gap-2">
                {section.items.map((item) => (
                    <span key={item} className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${section.tone === 'red' ? 'bg-red-50 border-red-100 text-red-600' : 'bg-white border-slate-200 text-slate-600'}`}>{item}</span>
                ))}
            </div>
        ) : (
            <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[420px] text-left text-xs">
                    <thead className="sticky top-0 bg-slate-100 text-[10px] uppercase tracking-wider text-slate-500">
                        <tr>{section.columns.map((column) => <th key={column} className="px-3 py-2 font-extrabold whitespace-nowrap">{column}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {section.rows.map((row, rowIndex) => (
                            <tr key={rowIndex} className="hover:bg-slate-50">
                                {row.map((cell, cellIndex) => <td key={cellIndex} className={`px-3 py-2 font-semibold text-gray-700 ${cellIndex === 0 ? 'whitespace-nowrap text-slate-400' : 'break-words'}`}>{cell}</td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )}
    </div>
);

const StatusModal = ({ status, onClose, onRetry }) => {
    if (!status || !status.type) return null;
    const variant = RESULT_VARIANTS[status.variant || (status.type === 'success' ? 'success' : 'error')];
    const { Icon } = variant;

    return (
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in zoom-in-95">
            <div className="bg-white rounded-3xl shadow-2xl p-6 sm:p-8 max-w-2xl w-full text-center border border-gray-100 max-h-[92vh] overflow-y-auto">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${variant.ring}`}>
                    <Icon size={32} />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">{status.title || variant.title}</h3>
                <p className="text-gray-500 mb-6 font-medium text-sm leading-relaxed">{status.message}</p>

                {status.stats && (
                    <div className="grid grid-cols-2 gap-3 mb-6 text-left">
                        {status.stats.map((stat) => (
                            <div key={stat.label} className={`p-4 rounded-2xl border ${tileTone[stat.tone || 'gray']}`}>
                                <p className="text-[10px] uppercase font-bold tracking-wider mb-1 opacity-70">{stat.label}</p>
                                <p className={`font-black break-all ${typeof stat.value === 'number' ? 'text-3xl' : 'text-base'}`}>{stat.value}</p>
                            </div>
                        ))}
                    </div>
                )}

                {status.sections && (
                    <div className="space-y-4 mb-6">
                        {status.sections.map((section) => <ResultSection key={section.title} section={section} />)}
                    </div>
                )}

                <div className={`grid gap-3 ${onRetry ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {onRetry && <button onClick={onRetry} className="py-4 rounded-2xl font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-all">Try Again</button>}
                    <button onClick={onClose} className={`py-4 rounded-2xl font-bold text-white transition-all shadow-lg hover:shadow-xl ${variant.button}`}>{variant.buttonText}</button>
                </div>
            </div>
        </div>
    );
};

// Success response: { success, message, semester, collectionName, totalStudents, addedCount, failedCount }
const buildUploadSuccess = (data) => ({
    type: 'success',
    variant: 'success',
    message: data.message,
    stats: [
        { label: 'Semester', value: String(data.semester) },
        { label: 'Collection', value: String(data.collectionName) },
        { label: 'Total Students', value: data.totalStudents },
        { label: 'Added', value: data.addedCount, tone: 'green' },
        { label: 'Failed', value: data.failedCount, tone: data.failedCount > 0 ? 'red' : 'gray' },
    ],
});

// Failure responses carry different structured fields; turn whatever the backend returned into readable sections.
const buildUploadFailure = (data, httpStatus) => {
    const stats = [];
    const sections = [];
    if (data.semester) stats.push({ label: 'Semester', value: String(data.semester) });
    if (data.collectionName) stats.push({ label: 'Collection', value: String(data.collectionName) });

    const alreadyExists = Array.isArray(data.alreadyExists) && data.alreadyExists.length ? data.alreadyExists : null;
    if (alreadyExists) {
        stats.push({ label: 'Already Registered', value: alreadyExists.length, tone: 'amber' });
        sections.push({
            title: 'Already Registered Students',
            count: alreadyExists.length,
            columns: ['Excel Row', 'Roll No.', 'Name'],
            rows: alreadyExists.map((item) => [item.excelRow ?? '—', item.rollno ?? '—', item.name ?? '—']),
        });
    }

    const missing = data.missingFields ?? data.missingColumns;
    if (Array.isArray(missing) && missing.length) sections.push({ title: 'Missing Columns', kind: 'chips', tone: 'red', count: missing.length, items: missing });
    if (Array.isArray(missing) && missing.length && Array.isArray(data.expectedFields) && data.expectedFields.length) sections.push({ title: 'Expected Columns', kind: 'chips', items: data.expectedFields });

    if (Array.isArray(data.validationErrors) && data.validationErrors.length) {
        if (data.totalExcelStudents !== undefined) stats.push({ label: 'Rows In File', value: data.totalExcelStudents });
        stats.push({ label: 'Rows With Errors', value: data.validationErrors.length, tone: 'red' });
        sections.push({
            title: 'Row Validation Errors',
            count: data.validationErrors.length,
            tone: 'red',
            columns: ['Excel Row', 'Roll No.', 'Issues'],
            rows: data.validationErrors.map((item) => [item.excelRow ?? '—', item.rollno ?? '—', (item.errors || []).join(' ')]),
        });
    }

    if (Array.isArray(data.failedRows) && data.failedRows.length) {
        stats.push({ label: 'Failed Rows', value: data.failedRows.length, tone: 'red' });
        sections.push({
            title: 'Failed Rows',
            count: data.failedRows.length,
            tone: 'red',
            columns: ['Excel Row', 'Roll No.', 'Reason'],
            rows: data.failedRows.map((item) => [item.excelRow ?? item.row ?? '—', item.rollno ?? '—', [].concat(item.errors ?? item.error ?? item.reason ?? item.message ?? '—').join(' ')]),
        });
    }

    let variant = 'error';
    if (alreadyExists) variant = 'rejected';
    else if (sections.length) variant = 'validation';

    return {
        type: 'error',
        variant,
        message: data.message || data.error || `Upload failed (HTTP ${httpStatus}).`,
        stats: stats.length ? stats : undefined,
        sections: sections.length ? sections : undefined,
        retryable: httpStatus >= 500,
    };
};

// --- STUDENT UPLOAD MODAL ---
// Registry file columns, as the upload endpoint names them (Excel headers). Section is the newest required column.
const REGISTRY_COLUMNS = ['Roll No', 'Name of the Student', 'Branch', 'Section'];
const REGISTRY_FIELD_CARDS = [
    ['Roll No', "Student's unique roll number", '25951A0501'],
    ['Name of the Student', "Student's full name", 'Example Student'],
    ['Branch', "Student's branch", 'CSE'],
    ['Section', "Student's section", 'A'],
];
const REGISTRY_EXAMPLE_ROWS = [
    ['25951A0501', 'Example Student One', 'CSE', 'A'],
    ['25951A0502', 'Example Student Two', 'CSE', 'A'],
    ['25951A0503', 'Example Student Three', 'CSE-AIML', 'B'],
];
const REGISTRY_ACCEPTED_EXTENSIONS = ['.csv', '.xlsx', '.xls'];
const REGISTRY_MAX_FILE_BYTES = 10 * 1024 * 1024;

const normalizeHeader = (header) => String(header).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const HEADER_ALIASES = { 'Roll No': ['rollno'], 'Name of the Student': ['nameofthestudent', 'name'], 'Branch': ['branch'], 'Section': ['section'] };

// Friendly pre-checks. Column names can only be read client-side for CSV; for Excel the server validates every row
// and reports missing columns itself (shown by the result modal).
const validateRegistryFile = async (file) => {
    const extension = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';
    if (!REGISTRY_ACCEPTED_EXTENSIONS.includes(extension)) return 'Please choose a CSV or Excel (.xlsx) file.';
    if (file.size === 0) return 'This file is empty.';
    if (file.size > REGISTRY_MAX_FILE_BYTES) return 'This file is too large. The limit is 10 MB.';
    if (extension === '.csv') {
        const lines = (await file.text()).replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
        if (!lines.length) return 'This file is empty.';
        const headers = lines[0].split(',').map((cell) => normalizeHeader(cell.replace(/^"|"$/g, '')));
        const missing = REGISTRY_COLUMNS.filter((column) => !HEADER_ALIASES[column].some((alias) => headers.includes(alias)));
        if (missing.length) return `Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Put the column names in the first row.`;
        if (lines.length < 2) return 'Your file has the column names but no student rows.';
    }
    return null;
};

// Template headers are exactly the Registry column names above. Open it in Excel and save as .xlsx if you prefer Excel.
const downloadRegistryTemplate = () => {
    const rows = [REGISTRY_COLUMNS, ...REGISTRY_EXAMPLE_ROWS].map((row) => row.join(',')).join('\n') + '\n';
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'registry-upload-template.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const UploadStudentsModal = ({ semester, collectionName, onClose, onSuccess }) => {
    const { logout } = useAuth();
    const [file, setFile] = useState(null);
    const [fileError, setFileError] = useState('');
    const [dragging, setDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [status, setStatus] = useState({ type: null });
    const inputRef = useRef(null);
    const uploadInFlight = useRef(false);

    const choose = async (candidate) => {
        if (!candidate) return;
        const problem = await validateRegistryFile(candidate);
        setFileError(problem || '');
        setFile(problem ? null : candidate);
    };

    const handleUpload = async () => {
        if (!file || uploadInFlight.current) return;
        uploadInFlight.current = true;
        setIsUploading(true);
        try {
            const formData = new FormData();
            formData.append('semname', semester);
            formData.append('file', file);

            const res = await fetch(`${API_URL}/api/sadmin/students/upload`, {
                method: 'POST',
                body: formData,
                credentials: "include"
            });

            if (res.status === 401) {
                logout();
                return;
            }

            const data = await res.json().catch(() => ({}));

            if (res.ok && data.success) {
                onSuccess(data);
            } else {
                setStatus(buildUploadFailure(data, res.status));
            }
        } catch {
            setStatus({ type: 'error', variant: 'error', message: "Network error occurred. Check your connection and try again.", retryable: true });
        } finally {
            uploadInFlight.current = false;
            setIsUploading(false);
        }
    };

    useEffect(() => {
        const handleKeyDown = (event) => { if (event.key === 'Escape' && !isUploading) onClose(); };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose, isUploading]);

    if (status.type) {
        return <StatusModal status={status} onClose={onClose} onRetry={status.retryable ? () => setStatus({ type: null }) : undefined} />;
    }

    return (
        <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={(event) => { if (!isUploading && event.target === event.currentTarget) onClose(); }}>
            <div role="dialog" aria-modal="true" aria-label="Bulk Add Students" className="flex flex-col w-full max-w-2xl bg-white shadow-2xl overflow-hidden border border-gray-100 max-h-[92vh] rounded-3xl">
                <div className="flex items-start justify-between gap-4 px-5 sm:px-8 py-5 border-b border-gray-100 flex-shrink-0">
                    <div className="min-w-0">
                        <h3 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Bulk Add Students</h3>
                        <p className="text-sm text-gray-500 mt-1">Upload multiple student records at once. Semester <strong>{semester}</strong> · <span className="font-mono text-xs break-all">{collectionName}</span></p>
                    </div>
                    <button type="button" onClick={onClose} disabled={isUploading} aria-label="Close Bulk Add Students" className="flex-shrink-0 p-2 bg-gray-50 rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"><X size={20} className="text-gray-500" /></button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 space-y-6">
                    <div
                        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={(event) => { event.preventDefault(); setDragging(false); if (!isUploading) choose(event.dataTransfer.files?.[0]); }}
                        className={`rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors ${dragging ? 'border-blue-400 bg-blue-50' : file ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200 bg-gray-50/50'}`}
                    >
                        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">{file ? <FileSpreadsheet size={24} /> : <UploadCloud size={24} />}</div>
                        {file ? (
                            <>
                                <p className="text-sm font-bold text-gray-800 break-all">{file.name}</p>
                                <p className="text-xs text-gray-400 mt-0.5">{(file.size / 1024).toFixed(1)} KB</p>
                                <button type="button" disabled={isUploading} onClick={() => { setFile(null); setFileError(''); if (inputRef.current) inputRef.current.value = ''; }} className="mt-2 text-xs font-bold text-blue-600 hover:underline disabled:opacity-50">Choose a different file</button>
                            </>
                        ) : (
                            <>
                                <p className="text-base font-bold text-gray-800">Upload CSV / Excel</p>
                                <p className="text-sm text-gray-500 mt-1">Drag &amp; drop your file here, or</p>
                                <button type="button" onClick={() => inputRef.current?.click()} className="mt-3 rounded-xl border border-gray-200 bg-white px-5 py-2 text-sm font-bold text-gray-700 shadow-sm hover:bg-gray-100">Browse Files</button>
                                <p className="mt-3 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">CSV • XLSX</p>
                            </>
                        )}
                        <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" disabled={isUploading} onChange={(event) => choose(event.target.files?.[0])} />
                    </div>
                    {fileError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" /> {fileError}</div>}

                    <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <p className="text-sm font-bold text-gray-800">How to prepare your file</p>
                            <button type="button" onClick={downloadRegistryTemplate} className="flex items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"><Download size={14} /> Download Template</button>
                        </div>
                        <ol className="space-y-1.5 text-sm text-gray-600 list-decimal pl-5">
                            <li>Create a CSV or Excel (.xlsx) file.</li>
                            <li>Put the column names in the first row.</li>
                            <li>Use these four columns exactly: <span className="font-mono font-bold text-gray-800 break-words">{REGISTRY_COLUMNS.join(', ')}</span></li>
                            <li>Add one student per row.</li>
                            <li>Do not leave any value empty.</li>
                        </ol>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {REGISTRY_FIELD_CARDS.map(([column, description, example]) => (
                            <div key={column} className="rounded-xl border border-gray-100 bg-white p-3">
                                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">{column}</span>
                                <p className="mt-2 text-xs font-semibold text-gray-600">{description}</p>
                                <p className="text-xs text-gray-400">e.g. {example}</p>
                            </div>
                        ))}
                    </div>

                    <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 mb-2">Example (CSV or Excel)</p>
                        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                            <table className="w-full min-w-[420px] text-left text-xs">
                                <thead className="bg-gray-100 text-gray-500"><tr>{REGISTRY_COLUMNS.map((column) => <th key={column} className="px-3 py-2 font-extrabold font-mono text-xs whitespace-nowrap">{column}</th>)}</tr></thead>
                                <tbody className="divide-y divide-gray-100">{REGISTRY_EXAMPLE_ROWS.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index} className="px-3 py-2 font-semibold text-gray-700 whitespace-nowrap">{cell}</td>)}</tr>)}</tbody>
                            </table>
                        </div>
                        <p className="mt-2 text-xs text-gray-400">Make sure the first row contains the column names. In Excel, save the sheet as .xlsx.</p>
                    </div>
                </div>

                <div className="bg-gray-50 px-5 sm:px-8 py-4 grid grid-cols-2 sm:flex sm:flex-row sm:justify-end gap-3 border-t border-gray-100 flex-shrink-0">
                    <button type="button" onClick={onClose} disabled={isUploading} className="py-2.5 px-6 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-100 text-sm transition-all shadow-sm disabled:opacity-60">Cancel</button>
                    <button type="button" onClick={handleUpload} disabled={!file || isUploading} className="py-2.5 px-6 text-white bg-slate-900 hover:bg-black rounded-xl font-bold shadow-md text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
                        {isUploading ? <><Loader2 className="animate-spin" size={16} /> Uploading...</> : <><UploadCloud size={16} /> Upload Registry</>}
                    </button>
                </div>
            </div>
        </div>
    );
};

const DeleteSemModal = ({ semester, collections, onClose, onSuccess }) => {
    const { logout } = useAuth();
    const [confirmInput, setConfirmInput] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);
    const [status, setStatus] = useState({ type: null, message: null });
    const confirmed = confirmInput.trim().toLowerCase() === "delete";

    const handleDelete = async () => {
        if (!confirmed) return;

        try {
            setIsDeleting(true);
            const res = await fetch(`${API_URL}/api/sadmin/system/${encodeURIComponent(semester)}`, {
                method: 'DELETE',
                credentials: "include"
            });

            if (res.status === 401) {
                logout();
                return;
            }

            const data = await res.json().catch(() => ({}));

            if (res.ok && data.success) {
                onSuccess(data.message || `Semester ${semester} deleted.`);
            } else {
                setStatus({ type: 'error', message: data.message || data.error || "Delete failed" });
            }
        } catch {
            setStatus({ type: 'error', message: "Network error occurred." });
        } finally {
            setIsDeleting(false);
        }
    };

    if (status.type) {
        return <StatusModal status={status} onClose={onClose} />;
    }

    return (
        <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg p-6 sm:p-8 relative border border-red-100 max-h-[92vh] overflow-y-auto">
                {!isDeleting && <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"><X size={20}/></button>}
                <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-5 mx-auto"><Trash2 size={28} /></div>
                <h3 className="text-xl font-bold text-gray-900 text-center mb-4">Delete Semester</h3>

                <div className="mb-4 rounded-2xl border border-red-100 bg-red-50/60 px-5 py-4 text-center">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-red-500">Semester</p>
                    <p className="text-3xl font-black text-gray-900">{semester}</p>
                </div>

                <p className="text-gray-600 text-sm text-center mb-4">This will delete <strong>all collections associated with this semester</strong> — the student collection and every sector attendance collection. This action cannot be undone.</p>

                <div className="mb-5 rounded-xl border border-gray-200 bg-gray-50 p-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-500 mb-2">{collections.length} {collections.length === 1 ? 'collection' : 'collections'} will be deleted</p>
                    <ul className="max-h-32 overflow-y-auto space-y-1 pr-1">
                        {collections.map(name => <li key={name} className="text-xs font-semibold text-gray-700 break-all">{name}</li>)}
                    </ul>
                </div>

                <p className="text-gray-500 text-sm text-center mb-3">Type <span className="font-bold text-red-600">"delete"</span> to confirm.</p>
                <input type="text" placeholder="Type delete..." value={confirmInput} onChange={(e) => setConfirmInput(e.target.value)} disabled={isDeleting} className="w-full px-4 py-3 border border-gray-300 rounded-xl mb-4 text-center font-bold focus:border-red-500 outline-none focus:ring-2 focus:ring-red-100 transition-all disabled:bg-gray-50" />
                <div className="grid grid-cols-2 gap-3">
                    <button onClick={onClose} disabled={isDeleting} className="py-3 rounded-xl font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-all disabled:opacity-60">Cancel</button>
                    <button onClick={handleDelete} disabled={!confirmed || isDeleting} className={`py-3 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2 ${confirmed ? 'bg-red-600 hover:bg-red-700 shadow-lg shadow-red-500/20' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
                        {isDeleting ? <><Loader2 className="animate-spin" size={18}/> Deleting...</> : 'Delete Semester'}
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- MAIN PAGE ---
const SuperAdminSystemAdministrationPage = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [animate, setAnimate] = useState(false);
    const [isLoading, setIsLoading] = useState(false); 
    // The active tab lives in the URL (?tab=create-sem | collections) so it survives reloads and back/forward.
    const [searchParams, setSearchParams] = useSearchParams();
    const activeMainTab = searchParams.get('tab') === 'collections' ? 'collections' : 'create';
    const [semesters, setSemesters] = useState([]);
    const [loadError, setLoadError] = useState('');

    const [newSem, setNewSem] = useState("");
    const [isInitSubmitting, setIsInitSubmitting] = useState(false);

    const [uploadTarget, setUploadTarget] = useState(null);
    const [deleteSemTarget, setDeleteSemTarget] = useState(null);
    const [globalStatus, setGlobalStatus] = useState({ type: null, message: null });

    const handleTabChange = (tab) => {
        setSearchParams({ tab: tab === 'collections' ? 'collections' : 'create-sem' });
    };

    useEffect(() => { 
        if (!user) {
            navigate('/');
            return;
        }
        setTimeout(() => setAnimate(true), 100); 
        loadData();
    }, [user, navigate]);

    // GET /api/sadmin/system/get-collections -> { success, data: [{ sem, students, sectors: { [code]: { attendance: [{ collection, batch }] } } }] }
    const loadData = async () => {
        setIsLoading(true); 
        setLoadError('');
        try {
            const res = await fetch(`${API_URL}/api/sadmin/system/get-collections`, {
                method: "GET",
                credentials: "include"
            });
            if (res.status === 401) {
                logout();
                return;
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                setSemesters([]);
                setLoadError(data.message || data.error || `Could not load collections (HTTP ${res.status}).`);
                return;
            }
            if (!Array.isArray(data.data)) {
                setSemesters([]);
                setLoadError('Unexpected collections response format.');
                return;
            }
            setSemesters(data.data.map((item) => ({
                sem: String(item.sem),
                students: item.students || null,
                sectors: Object.entries(item.sectors || {}).map(([code, value]) => ({
                    code,
                    attendance: Array.isArray(value?.attendance) ? value.attendance : [],
                })),
            })));
        } catch {
            setSemesters([]);
            setLoadError('Network error while loading collections.');
        }
        finally { setIsLoading(false); } 
    };

    const stats = useMemo(() => {
        const sectorCodes = new Set();
        let attendanceCollections = 0;
        semesters.forEach((item) => item.sectors.forEach((sector) => {
            sectorCodes.add(sector.code);
            attendanceCollections += sector.attendance.length;
        }));
        return {
            semesters: semesters.length,
            studentCollections: semesters.filter((item) => item.students).length,
            attendanceCollections,
            sectors: sectorCodes.size,
        };
    }, [semesters]);

    const handleDeleteSemSuccess = (message) => {
        setDeleteSemTarget(null);
        setGlobalStatus({ type: 'success', title: 'Processing Results', message });
        loadData();
    };

    const handleUploadSuccess = (data) => {
        setUploadTarget(null);
        setGlobalStatus(buildUploadSuccess(data));
        loadData();
    };

    const handleInitSubmit = async () => {
        if (!newSem) return;
        setIsInitSubmitting(true);
        const payload = { semname: newSem };
        try {
            const res = await fetch(`${API_URL}/api/sadmin/system/create-sem`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                credentials: "include"
            });

            if (res.status === 401) {
                logout();
                return;
            }

            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
                setGlobalStatus({ type: 'success', title: 'Processing Results', message: data.message || "Semester Initialized Successfully" });
                handleTabChange('collections');
                loadData(); 
            } else {
                setGlobalStatus({ type: 'error', message: data.message || data.error || "Initialization failed" });
            }
        } catch {
            setGlobalStatus({ type: 'error', message: "Network Error" });
        } finally {
            setIsInitSubmitting(false);
            setNewSem(""); 
        }
    };

    if (!user) return null;

    return (
        <div className="min-h-screen font-sans bg-slate-50 pb-20">
            <div className="bg-slate-900 pb-32 rounded-b-[2.5rem] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-blue-600/10 rounded-full blur-3xl -mr-32 -mt-32"></div>
                <div className="px-6 pt-6 relative z-10 max-w-[95%] mx-auto">
                    <Header animate={animate} />
                    <div className="mt-10 mb-8">
                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                            <div className={`transition-all duration-1000 ${animate ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'}`}>
                                <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight mb-2">System <span className="text-blue-500">Administration</span></h1>
                                <p className="text-slate-400 text-lg">Manage academic sessions and database integrity.</p>
                            </div>
                            <div className={`bg-white/5 backdrop-blur-md p-1 rounded-xl border border-white/10 flex gap-1 transition-all duration-1000 ${animate ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-10'}`}>
                                <button onClick={() => handleTabChange('create')} className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${activeMainTab === 'create' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/10'}`}><PlusCircle size={16} /> Create Sem</button>
                                <button onClick={() => handleTabChange('collections')} className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${activeMainTab === 'collections' ? 'bg-white text-slate-900 shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/10'}`}><Database size={16} /> Collections</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <main className="px-4 -mt-24 relative z-20 max-w-[95%] mx-auto">
                {activeMainTab === 'create' && (
                    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden transition-all duration-500 animate-in fade-in slide-in-from-bottom-8">
                        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[500px]">
                            <div className="lg:col-span-8 p-8 lg:p-10 border-r border-gray-100">
                                <SectionHeader title="Create New Semester" subtitle="Configure and initialize the database for a new academic session." />
                                <div className="space-y-10">
                                    <div className="relative pl-8 border-l-2 border-blue-100">
                                        <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-blue-600 ring-4 ring-white"></div>
                                        <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">Step 1: Select Semester</h4>
                                        <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                                            {SEMESTERS.map(sem => (
                                                <button key={sem} onClick={() => setNewSem(sem)} className={`py-3 rounded-lg text-sm font-bold border transition-all ${newSem === sem ? 'border-blue-600 bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'border-gray-200 bg-white text-gray-600 hover:border-blue-300 hover:bg-blue-50'}`}>{sem}</button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="pt-8">
                                            <button onClick={handleInitSubmit} disabled={!newSem || isInitSubmitting} className="w-full md:w-auto px-10 py-3 bg-gray-900 hover:bg-black text-white rounded-xl font-bold shadow-xl hover:-translate-y-1 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                                                {isInitSubmitting ? <Activity className="animate-spin" size={20} /> : <Terminal size={20} />} 
                                                {isInitSubmitting ? 'Initializing...' : 'Initialize Database'}
                                            </button>
                                    </div>
                                </div>
                            </div>
                            <div className="lg:col-span-4 bg-gray-50 p-6 flex flex-col h-full border-l border-gray-200">
                                {newSem ? (
                                    <div className="w-full h-full flex flex-col animate-in fade-in">
                                        <h3 className="font-bold text-gray-800 mb-6 flex items-center gap-2"><LayoutDashboard className="text-blue-600" size={18} /> Configuration Preview</h3>
                                        <div className="bg-white p-5 rounded-xl border border-blue-100 shadow-sm mb-4 relative overflow-hidden group">
                                           <div className="absolute top-0 right-0 p-2 opacity-10 text-blue-600 transform translate-x-2 -translate-y-2 group-hover:scale-110 transition-transform"><Archive size={60} /></div>
                                           <div className="text-xs text-blue-500 uppercase font-extrabold tracking-wide mb-1">Target Semester</div>
                                           <div className="text-3xl font-black text-gray-800">{newSem ? `Sem ${newSem}` : <span className="text-gray-300 text-xl">--</span>}</div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center text-center text-gray-400">
                                            <div className="w-20 h-20 rounded-full bg-white border-2 border-dashed border-gray-200 flex items-center justify-center mb-4"><Layers size={32} className="opacity-30 text-gray-400"/></div>
                                            <p className="font-bold text-gray-500">No configuration selected</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {activeMainTab === 'collections' && (
                    <div className="space-y-6 transition-all duration-500 animate-in fade-in slide-in-from-bottom-8">
                        {isLoading ? (
                        <div className="flex flex-col items-center mt-24 py-20">
                        <Loader2 className="animate-spin text-blue-600 mb-8" size={40} />
                        <p className="text-gray-500 font-medium">
                            Fetching database collections...
                        </p>
                        </div>
                        ) : (
                            <>
                                {loadError && (
                                    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-5 py-4">
                                        <div className="flex items-center gap-3 text-sm font-semibold text-red-700"><AlertCircle size={18} /> {loadError}</div>
                                        <button onClick={loadData} className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition-colors">Retry</button>
                                    </div>
                                )}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <DbStatCard label="Semesters" value={stats.semesters} icon={GraduationCap} color="blue" />
                                    <DbStatCard label="Student Collections" value={stats.studentCollections} icon={Database} color="violet" />
                                    <DbStatCard label="Attendance Collections" value={stats.attendanceCollections} icon={ClipboardList} color="emerald" />
                                    <DbStatCard label="Sectors" value={stats.sectors} icon={Building2} color="orange" />
                                </div>

                                {!loadError && semesters.length === 0 && (
                                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-12 text-center">
                                        <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4"><Layers size={28} /></div>
                                        <p className="font-bold text-gray-700">No semesters found</p>
                                        <p className="text-sm text-gray-400 mt-1">Create a semester to get started.</p>
                                    </div>
                                )}

                                {semesters.map((item) => {
                                    const attendanceTotal = item.sectors.reduce((total, sector) => total + sector.attendance.length, 0);
                                    return (
                                        <section key={item.sem} className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden mb-6">
                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-gray-100 bg-gradient-to-r from-slate-50 to-white px-6 py-5 lg:px-8">
                                                <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black text-lg shadow-md flex-shrink-0">{item.sem}</div>
                                                <div className="min-w-0">
                                                    <h3 className="text-xl font-bold text-gray-800">Semester {item.sem}</h3>
                                                    <div className="mt-1 flex flex-wrap gap-2">
                                                        <span className="bg-slate-100 text-slate-600 text-[11px] font-bold px-2 py-0.5 rounded-full">{item.sectors.length} {item.sectors.length === 1 ? 'Sector' : 'Sectors'}</span>
                                                        <span className="bg-blue-50 text-blue-600 text-[11px] font-bold px-2 py-0.5 rounded-full">{attendanceTotal} Attendance {attendanceTotal === 1 ? 'Collection' : 'Collections'}</span>
                                                    </div>
                                                </div>
                                                <button onClick={() => setDeleteSemTarget({ semester: item.sem, collections: [item.students, ...item.sectors.flatMap((sector) => sector.attendance.map((entry) => entry.collection))].filter(Boolean) })} className="ml-auto flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 transition-colors hover:bg-red-600 hover:text-white"><Trash2 size={14} /> Delete Semester</button>
                                            </div>

                                            <div className="space-y-8 p-6 lg:p-8">
                                                <div>
                                                    <div className="mb-3 flex items-center gap-2">
                                                        <span className="flex items-center gap-1.5 rounded-md border border-violet-100 bg-violet-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-violet-700"><GraduationCap size={12} /> Student Collection</span>
                                                    </div>
                                                    {item.students ? (
                                                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-100 bg-gradient-to-br from-violet-50/60 to-white p-4 sm:p-5">
                                                            <div className="flex items-center gap-4 min-w-0">
                                                                <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-violet-100 text-violet-600 flex-shrink-0"><Database size={20} /></div>
                                                                <div className="min-w-0">
                                                                    <p className="font-mono text-sm sm:text-base font-bold text-gray-800 break-all">{item.students}</p>
                                                                    <p className="text-[11px] font-semibold text-gray-500">Master student registry for this semester</p>
                                                                </div>
                                                            </div>
                                                            {isUploadAllowed(item.students) && (
                                                                <button onClick={() => setUploadTarget({ semester: item.sem, collectionName: item.students })} className="flex items-center gap-2 rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition-all hover:bg-black hover:-translate-y-0.5"><UploadCloud size={16} /> Upload</button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <p className="rounded-xl border border-dashed border-gray-200 px-4 py-5 text-center text-sm font-semibold text-gray-400">No student collection</p>
                                                    )}
                                                </div>

                                                <div>
                                                    <div className="mb-3 flex items-center gap-2">
                                                        <span className="flex items-center gap-1.5 rounded-md border border-blue-100 bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-blue-700"><ClipboardList size={12} /> Sector Collections</span>
                                                    </div>
                                                    {item.sectors.length === 0 ? (
                                                        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-gray-200 bg-gray-50/50 px-4 py-8 text-center">
                                                            <div className="w-10 h-10 rounded-full bg-white border border-gray-200 text-gray-300 flex items-center justify-center"><Building2 size={18} /></div>
                                                            <p className="text-sm font-bold text-gray-500">No sector attendance collections</p>
                                                            <p className="text-xs text-gray-400">Attendance collections appear here once a sector sets up batches for this semester.</p>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-5">
                                                            {item.sectors.map((sector) => (
                                                                <div key={sector.code} className="rounded-xl border border-gray-200 bg-gray-50/40 p-3 sm:p-4">
                                                                    <div className="mb-2.5 flex items-center gap-3">
                                                                        <span className="flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-indigo-700"><Building2 size={14} /> {sector.code}</span>
                                                                        <span className="text-[11px] font-bold text-gray-400">{sector.attendance.length} attendance {sector.attendance.length === 1 ? 'collection' : 'collections'}</span>
                                                                    </div>
                                                                    {sector.attendance.length === 0 ? (
                                                                        <p className="text-sm text-gray-400 italic pl-1">No attendance collections</p>
                                                                    ) : (
                                                                        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                                                                            {sector.attendance.map((entry) => (
                                                                                <div key={entry.collection} className="flex min-w-0 items-center gap-2.5 rounded-lg border border-blue-100 bg-white px-3 py-2">
                                                                                    <ClipboardList size={14} className="flex-shrink-0 text-blue-500" />
                                                                                    <span className="hidden flex-shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-blue-600 sm:inline">Attendance Collection</span>
                                                                                    <span title={entry.collection} className="min-w-0 flex-1 truncate font-mono text-xs font-bold text-gray-800">{entry.collection}</span>
                                                                                    <span className="flex-shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-600">Batch {entry.batch}</span>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                    <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-gray-400"><Info size={12} className="flex-shrink-0" /> Only Admin can enroll/add students to attendance collections.</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </section>
                                    );
                                })}
                            </>
                        )}
                    </div>
                )}
            </main>

            {uploadTarget && <UploadStudentsModal semester={uploadTarget.semester} collectionName={uploadTarget.collectionName} onClose={() => setUploadTarget(null)} onSuccess={handleUploadSuccess} />}
            {deleteSemTarget && <DeleteSemModal semester={deleteSemTarget.semester} collections={deleteSemTarget.collections} onClose={() => setDeleteSemTarget(null)} onSuccess={handleDeleteSemSuccess} />}
            {globalStatus.type && <StatusModal status={globalStatus} onClose={() => setGlobalStatus({ type: null, message: null })} />}
        </div>
    );
};

export default SuperAdminSystemAdministrationPage;
