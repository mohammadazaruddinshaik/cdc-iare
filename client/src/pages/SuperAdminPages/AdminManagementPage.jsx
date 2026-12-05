import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertCircle, Building, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Copy, Edit, Eye, KeyRound, Mail,
    Loader2, Plus, Search, ServerCrash, ShieldCheck, Trash2, UserCog, X, XCircle,
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext';
import { adminApi, getErrorMessage, isAuthError, sectorApi } from '../../api/superAdminApi';

const SECTOR_ROLE = 'SECTOR_ADMIN';
const SUPER_ROLE = 'SUPER_ADMIN';
const ROLES = [SECTOR_ROLE, SUPER_ROLE];
const PER_PAGE = 6;
const EMPTY_FORM = { adminId: '', name: '', email: '', role: ROLES[0], assignedSector: '' };

const text = (value) => (typeof value === 'string' ? value : '');
const titleCase = (value) => text(value)
    .split(' ')
    .map((word, index) => (index > 0 && ['and', 'of'].includes(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');

// The API can return null for fields such as assignedSector; keep them as null instead of inventing values.
const toAdmin = ({ _id, adminId, email, name, role, assignedSector, createdAt, updatedAt }) => ({
    _id,
    adminId: text(adminId),
    email: text(email),
    name: text(name),
    role: text(role) || null,
    assignedSector: text(assignedSector).trim() ? assignedSector : null,
    createdAt: createdAt ?? null,
    updatedAt: updatedAt ?? null,
});
const withCurrentSector = (options, current) => (current && !options.some((option) => option.value === current)
    ? [...options, { value: current, label: current.toUpperCase() }]
    : options);

const formatDate = (value) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
        ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
        : '—';
};

const SectionHeader = ({ title, description, animate }) => (
    <div className={`transition-all duration-1000 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
        <div className="flex items-center">
            <div className="w-1.5 h-6 bg-gradient-to-b from-blue-400 to-blue-600 rounded-full mr-3 shadow-lg shadow-blue-500/30"></div>
            <h2 className="text-xl font-bold text-white tracking-wide">{title}</h2>
        </div>
        <p className="mt-1 ml-[1.125rem] text-sm text-blue-100/60">{description}</p>
    </div>
);

const NativeSelect = ({ id, options, value, onChange, placeholder, icon: Icon, disabled = false }) => (
    <div className={`relative w-full ${disabled ? 'opacity-60' : ''}`}>
        {Icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10">{React.createElement(Icon, { size: 18 })}</div>}
        <div className="relative">
            <select
                id={id}
                value={value}
                disabled={disabled}
                onChange={(event) => onChange(event.target.value)}
                aria-label={placeholder}
                className={`w-full p-3 ${Icon ? 'pl-10' : 'pl-3'} pr-10 bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 block appearance-none outline-none transition-all cursor-pointer font-medium disabled:cursor-not-allowed`}
            >
                <option value="" disabled hidden>{placeholder}</option>
                {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500"><ChevronDown size={16} /></div>
        </div>
    </div>
);

const InfoTag = ({ icon, text, color }) => (
    <div className={`flex items-center gap-1.5 text-xs font-bold py-1 px-2.5 rounded-md border ${color}`}>
        {icon}
        <span className="uppercase text-[10px] tracking-wide">{text}</span>
    </div>
);

const RoleBadge = ({ role }) => <InfoTag icon={<ShieldCheck size={12} />} text={role || '—'} color="border-blue-100 bg-blue-50 text-blue-700" />;
const SectorBadge = ({ code }) => (text(code).trim()
    ? <InfoTag icon={<Building size={12} />} text={code.toUpperCase()} color="border-indigo-100 bg-indigo-50 text-indigo-700" />
    : <InfoTag icon={<Building size={12} />} text="Unassigned" color="border-gray-200 bg-gray-100 text-gray-500" />);

const AdminAvatar = ({ name, size = 'w-14 h-14 text-lg', className = '' }) => (
    <div className={`${size} ${className} flex-shrink-0 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold shadow-md border-2 border-white`}>
        {text(name).trim().charAt(0).toUpperCase() || '?'}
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

const ModalShell = ({ title, subtitle, onClose, size = 'max-w-lg', fullOnMobile = false, dismissOnBackdrop = true, children }) => {
    useEffect(() => {
        const handleKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [onClose]);

    return (
        <div
            className={`fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center z-[1100] sm:p-4 sm:items-center ${fullOnMobile ? 'items-stretch' : 'p-4 items-center'}`}
            onMouseDown={(event) => { if (dismissOnBackdrop && event.target === event.currentTarget) onClose(); }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`flex flex-col w-full ${size} bg-white shadow-2xl overflow-hidden border border-gray-100 ${fullOnMobile ? 'h-full sm:h-auto sm:max-h-[92vh] sm:rounded-3xl' : 'max-h-[92vh] rounded-3xl'}`}
            >
                <div className="flex items-start justify-between gap-4 px-5 sm:px-8 py-5 border-b border-gray-100 flex-shrink-0">
                    <div className="min-w-0">
                        <h3 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">{title}</h3>
                        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
                    </div>
                    <button type="button" onClick={onClose} aria-label={`Close ${title}`} className="flex-shrink-0 p-2 bg-gray-50 rounded-full hover:bg-gray-100 transition-colors"><X size={20} className="text-gray-500" /></button>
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
const secondaryButton = 'py-2.5 px-6 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-100 text-sm transition-all shadow-sm';
const primaryButton = `${priority} py-2.5 px-6 text-white bg-slate-900 hover:bg-black rounded-xl font-bold shadow-md text-sm transition-all flex items-center justify-center gap-2`;
const dangerButton = `${priority} py-2.5 px-6 text-white bg-red-600 hover:bg-red-700 rounded-xl font-bold shadow-md text-sm transition-all flex items-center justify-center gap-2`;

const Toast = ({ message, type = 'success', onDismiss }) => {
    useEffect(() => {
        if (!message) return undefined;
        const timeout = setTimeout(onDismiss, 4000);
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

const IdentityCard = ({ admin }) => (
    <div className="bg-gray-50 p-6 rounded-3xl border border-gray-200 text-center">
        <AdminAvatar name={admin.name} size="w-24 h-24 text-3xl border-4" className="mx-auto" />
        <h2 className="text-lg font-bold text-gray-900 mt-4 break-words">{admin.name}</h2>
        <p className="font-bold text-gray-400 text-sm font-mono">{admin.adminId}</p>
        <div className="mt-5 flex flex-col items-center gap-2">
            <RoleBadge role={admin.role} />
            <SectorBadge code={admin.assignedSector} />
        </div>
    </div>
);

const ProfileSection = ({ icon, title, children }) => (
    <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-gray-400 mb-4">{React.createElement(icon, { size: 14, className: 'text-blue-500' })}{title}</h4>
        {children}
    </section>
);

const Field = ({ label, children }) => (
    <div className="min-w-0">
        <dt className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">{label}</dt>
        <dd className="mt-1 text-sm font-bold text-gray-800 break-words">{children}</dd>
    </div>
);

const ViewAdminModal = ({ admin, sectorNames, onClose, onEdit, onDelete }) => (
    <ModalShell title="Admin Profile" subtitle="Administrator details" onClose={onClose} size="max-w-5xl" fullOnMobile>
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
            <IdentityCard admin={admin} />
            <div className="space-y-5">
                <ProfileSection icon={Mail} title="Contact Information">
                    <dl><Field label="Email">{admin.email}</Field></dl>
                </ProfileSection>
                <ProfileSection icon={ShieldCheck} title="Administration">
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Admin ID"><span className="font-mono">{admin.adminId}</span></Field>
                        <Field label="Role">{admin.role}</Field>
                        <div className="sm:col-span-2">
                            <Field label="Assigned Sector">
                                <span className={`block text-lg font-black ${admin.assignedSector ? '' : 'text-gray-400'}`}>{admin.assignedSector ? admin.assignedSector.toUpperCase() : 'Unassigned'}</span>
                                {admin.assignedSector && sectorNames[admin.assignedSector] && <span className="block text-sm font-semibold text-gray-500">{sectorNames[admin.assignedSector]}</span>}
                            </Field>
                        </div>
                    </dl>
                </ProfileSection>
                <ProfileSection icon={CalendarDays} title="Record Information">
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Created">{formatDate(admin.createdAt)}</Field>
                        <Field label="Last Updated">{formatDate(admin.updatedAt)}</Field>
                        <div className="sm:col-span-2"><Field label="Record ID"><span className="font-mono text-xs font-semibold text-gray-500">{admin._id}</span></Field></div>
                    </dl>
                </ProfileSection>
            </div>
        </div>
        <ModalFooter>
            <button type="button" onClick={onClose} className={secondaryButton}>Close</button>
            <button type="button" onClick={() => onDelete(admin)} className="py-2.5 px-6 text-red-700 bg-red-50 hover:bg-red-100 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"><Trash2 size={16} /> Delete</button>
            <button type="button" onClick={() => onEdit(admin)} className={primaryButton}><Edit size={16} /> Edit Admin</button>
        </ModalFooter>
    </ModalShell>
);

const inputClass = 'w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-50 focus:border-blue-300 outline-none';

const FormField = ({ id, label, error, hint, children }) => (
    <div>
        <label htmlFor={id} className="block text-xs font-bold text-gray-500 mb-1 ml-1 uppercase">{label}{hint && <span className="ml-2 normal-case font-semibold text-gray-400">{hint}</span>}</label>
        {children}
        {error && <p className="mt-1.5 ml-1 text-xs font-semibold text-rose-600">{error}</p>}
    </div>
);

const AdminFormModal = ({ mode, admin, existingAdmins, sectorOptions, onClose, onSubmit }) => {
    const isEdit = mode === 'edit';
    const [form, setForm] = useState(isEdit
        ? { adminId: admin.adminId, name: admin.name, email: admin.email, role: admin.role || ROLES[0], assignedSector: admin.role === SUPER_ROLE ? '' : (admin.assignedSector ?? '') }
        : EMPTY_FORM);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        const next = {};
        const adminId = form.adminId.trim();
        const name = form.name.trim();
        const email = form.email.trim();

        if (!isEdit) {
            if (!adminId) next.adminId = 'Admin ID is required.';
            else if (existingAdmins.some((item) => item.adminId.toLowerCase() === adminId.toLowerCase())) next.adminId = 'This Admin ID already exists.';
        }
        if (!name) next.name = 'Name is required.';
        if (!email) next.email = 'Email is required.';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email address.';
        else if (existingAdmins.some((item) => item.email.toLowerCase() === email.toLowerCase() && item.adminId !== admin?.adminId)) next.email = 'An admin with this email already exists.';
        if (!ROLES.includes(form.role)) next.role = 'Select a role.';
        if (form.role === SECTOR_ROLE && !form.assignedSector) next.assignedSector = 'Select an assigned sector.';

        setErrors(next);
        if (Object.keys(next).length > 0) return;

        if (isEdit) {
            const changes = {};
            if (name !== admin.name) changes.name = name;
            if (email !== admin.email) changes.email = email;
            if (form.role !== admin.role) changes.role = form.role;
            const nextSector = form.role === SUPER_ROLE ? null : form.assignedSector;
            if (nextSector !== admin.assignedSector) changes.assignedSector = nextSector;
            setSubmitting(true);
            const failure = await onSubmit(changes);
            if (failure) { setErrors({ form: failure }); setSubmitting(false); }
        } else {
            setSubmitting(true);
            const failure = await onSubmit({ adminId, name, email, role: form.role, assignedSector: form.role === SUPER_ROLE ? null : form.assignedSector });
            if (failure) { setErrors({ form: failure }); setSubmitting(false); }
        }
    };

    const fields = (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormField id="admin-id" label="Admin ID" hint={isEdit ? '(read-only)' : undefined} error={errors.adminId}>
                <input id="admin-id" type="text" value={form.adminId} onChange={update('adminId')} readOnly={isEdit} placeholder="ADM100" className={`${inputClass} ${isEdit ? 'text-gray-500 cursor-not-allowed bg-gray-100' : ''}`} />
            </FormField>
            <FormField id="admin-name" label="Name" error={errors.name}>
                <input id="admin-name" type="text" value={form.name} onChange={update('name')} placeholder="Test Admin" className={inputClass} />
            </FormField>
            <div className="sm:col-span-2">
                <FormField id="admin-email" label="Email" error={errors.email}>
                    <input id="admin-email" type="email" value={form.email} onChange={update('email')} placeholder="name@example.com" className={inputClass} />
                </FormField>
            </div>
            <FormField id="admin-role" label="Role" error={errors.role}>
                <NativeSelect id="admin-role" options={ROLES.map((role) => ({ value: role, label: role }))} value={form.role} onChange={(value) => setForm((current) => ({ ...current, role: value, assignedSector: value === SUPER_ROLE ? '' : current.assignedSector }))} placeholder="Role" icon={ShieldCheck} />
            </FormField>
            <FormField id="admin-sector" label="Assigned Sector" error={errors.assignedSector}>
                <NativeSelect id="admin-sector" options={withCurrentSector(sectorOptions, form.assignedSector)} value={form.assignedSector} onChange={(value) => setForm((current) => ({ ...current, assignedSector: value }))} placeholder={form.role === SUPER_ROLE ? 'None (Super Admin)' : 'Select Sector'} icon={Building} disabled={form.role === SUPER_ROLE} />
            </FormField>
        </div>
    );

    return (
        <ModalShell
            title={isEdit ? 'Edit Admin' : 'Create Admin'}
            subtitle={isEdit ? `Update details for ${admin.adminId}.` : 'Add a new administrator.'}
            onClose={onClose}
            size={isEdit ? 'max-w-5xl' : 'max-w-3xl'}
            fullOnMobile
        >
            <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
                <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8">
                    {isEdit ? (
                        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
                            <IdentityCard admin={admin} />
                            {fields}
                        </div>
                    ) : fields}
                    {errors.form && <p role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{errors.form}</p>}
                </div>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={submitting} className={`${secondaryButton} col-span-2 sm:col-span-1`}>Cancel</button>
                    <button type="submit" disabled={submitting} className={`${primaryButton} disabled:opacity-60`}>{submitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {submitting ? (isEdit ? 'Saving...' : 'Creating...') : (isEdit ? 'Save Changes' : 'Create Admin')}</button>
                </ModalFooter>
            </form>
        </ModalShell>
    );
};

const CreatedRow = ({ label, children }) => (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
        <dt className="w-32 flex-shrink-0 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">{label}</dt>
        <dd className="min-w-0 break-words text-sm font-bold text-gray-800">{children}</dd>
    </div>
);

// Shown once after a successful create. The password comes only from the create response and is never stored elsewhere.
const AdminCreatedModal = ({ result, sectorNames, onClose }) => {
    const [copied, setCopied] = useState(false);
    const { admin, password, message } = result;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(password);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch { /* clipboard unavailable; the password stays visible to copy manually */ }
    };

    return (
        <ModalShell title="Admin Created Successfully" subtitle={message} onClose={onClose} size="max-w-xl" dismissOnBackdrop={false}>
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8">
                <dl className="space-y-3 rounded-2xl border border-gray-100 bg-gray-50/60 p-4 sm:p-5">
                    <CreatedRow label="Admin ID"><span className="font-mono">{admin.adminId}</span></CreatedRow>
                    <CreatedRow label="Name">{admin.name}</CreatedRow>
                    <CreatedRow label="Email">{admin.email}</CreatedRow>
                    <CreatedRow label="Role">{admin.role}</CreatedRow>
                    <CreatedRow label="Assigned Sector">
                        {admin.assignedSector
                            ? <>{admin.assignedSector.toUpperCase()}{sectorNames[admin.assignedSector] && <span className="font-semibold text-gray-500"> · {sectorNames[admin.assignedSector]}</span>}</>
                            : <span className="text-gray-400">Unassigned</span>}
                    </CreatedRow>
                </dl>

                <div className="mt-5">
                    <p className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-gray-400"><KeyRound size={14} className="text-blue-500" /> Initial Password</p>
                    {password ? (
                        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-blue-200 bg-blue-50/60 px-4 py-4">
                            <span className="min-w-0 break-all font-mono text-xl font-black tracking-wide text-gray-900 sm:text-2xl">{password}</span>
                            <button type="button" onClick={handleCopy} className="flex flex-shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-100">
                                {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                            </button>
                        </div>
                    ) : (
                        <p className="rounded-2xl border border-dashed border-gray-200 px-4 py-4 text-sm font-semibold text-gray-500">Password was not returned by the server.</p>
                    )}
                </div>

                <p className="mt-5 text-center text-xs font-medium text-gray-500">Please securely share these credentials with the administrator.</p>
            </div>
            <ModalFooter>
                <button type="button" onClick={onClose} className={primaryButton}><Check size={16} /> Done</button>
            </ModalFooter>
        </ModalShell>
    );
};

const DeleteAdminModal = ({ admin, deleting, onClose, onConfirm }) => (
    <ModalShell title="Delete Admin?" onClose={onClose} size="max-w-lg">
        <div className="p-5 sm:p-8">
            <p className="text-sm text-gray-600 mb-4">You are about to permanently delete:</p>
            <div className="flex items-center gap-4 rounded-2xl border border-red-100 bg-red-50/60 p-4">
                <AdminAvatar name={admin.name} />
                <div className="min-w-0">
                    <p className="text-base font-bold text-gray-900 break-words">{admin.name}</p>
                    <p className="text-xs font-semibold text-gray-500 font-mono">{admin.adminId}</p>
                    <p className="mt-1 text-xs font-semibold text-gray-600">Assigned Sector: <span className="font-bold">{admin.assignedSector ? admin.assignedSector.toUpperCase() : 'Unassigned'}</span></p>
                </div>
            </div>
            <p className="mt-4 text-sm font-semibold text-red-600">This action cannot be undone.</p>
        </div>
        <ModalFooter>
            <button type="button" onClick={onClose} disabled={deleting} className={`${secondaryButton} col-span-2 sm:col-span-1`}>Cancel</button>
            <button type="button" onClick={() => onConfirm(admin)} disabled={deleting} className={`${dangerButton} disabled:opacity-60`}>{deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} {deleting ? 'Deleting...' : 'Delete Admin'}</button>
        </ModalFooter>
    </ModalShell>
);

const AdminCard = ({ admin, onView, onEdit, onDelete }) => (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col hover:shadow-lg hover:border-blue-200 transition-all duration-300 overflow-hidden">
        <div className="p-6 flex-grow">
            <div className="flex items-center gap-4">
                <AdminAvatar name={admin.name} />
                <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-900 truncate">{admin.name}</h3>
                    <p className="text-xs font-semibold text-gray-500 font-mono uppercase tracking-wide">{admin.adminId}</p>
                </div>
            </div>
            <div className="mt-6">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">Email</p>
                <p className="mt-1 text-sm font-semibold text-gray-700 truncate" title={admin.email}>{admin.email}</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
                <RoleBadge role={admin.role} />
                <SectorBadge code={admin.assignedSector} />
            </div>
            <p className="mt-6 flex items-center gap-1.5 text-xs font-semibold text-gray-400"><Clock3 size={13} /> Created {formatDate(admin.createdAt)}</p>
        </div>
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center gap-2">
            <button type="button" onClick={() => onView(admin)} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap">
                <Eye size={14} /> View Profile
            </button>
            <button type="button" onClick={() => onEdit(admin)} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5">
                <Edit size={14} /> Edit
            </button>
            <button type="button" onClick={() => onDelete(admin)} className="p-2.5 rounded-xl text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 transition-colors flex items-center justify-center" aria-label={`Delete ${admin.name}`} title="Delete">
                <Trash2 size={16} />
            </button>
        </div>
    </div>
);

const AdminManagementPage = () => {
    const [animate, setAnimate] = useState(false);
    const { logout } = useAuth();
    const [admins, setAdmins] = useState([]);
    const [sectors, setSectors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [sectorFilter, setSectorFilter] = useState('All');
    const [page, setPage] = useState(1);
    const [modal, setModal] = useState({ type: null, adminId: null });
    const [toast, setToast] = useState({ message: '', type: 'success' });
    const [createdResult, setCreatedResult] = useState(null);

    useEffect(() => {
        const timeout = setTimeout(() => setAnimate(true), 50);
        return () => clearTimeout(timeout);
    }, []);

    const showToast = (message, type = 'success') => setToast({ message, type });

    const loadData = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const [adminBody, sectorBody] = await Promise.all([adminApi.list(), sectorApi.list()]);
            setAdmins((Array.isArray(adminBody.data) ? adminBody.data : []).map(toAdmin));
            setSectors((Array.isArray(sectorBody.data) ? sectorBody.data : []).map(({ sectorCode, sectorName }) => ({ sectorCode, sectorName })));
        } catch (error) {
            if (isAuthError(error)) { logout(); return; }
            setLoadError(getErrorMessage(error, 'Could not load administrators.'));
        } finally {
            setLoading(false);
        }
    }, [logout]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const sectorOptions = useMemo(() => sectors.filter((sector) => text(sector.sectorCode)).map((sector) => ({ value: sector.sectorCode, label: sector.sectorCode.toUpperCase() })), [sectors]);
    const sectorNames = useMemo(() => Object.fromEntries(sectors.filter((sector) => text(sector.sectorCode)).map((sector) => [sector.sectorCode, titleCase(sector.sectorName)])), [sectors]);

    const modalAdmin = admins.find((admin) => admin.adminId === modal.adminId) || null;
    const openModal = (type, admin = null) => setModal({ type, adminId: admin ? admin.adminId : null });
    const closeModal = () => setModal({ type: null, adminId: null });
    const dismissToast = () => setToast((current) => ({ ...current, message: '' }));

    const filtered = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();
        return admins.filter((admin) => (
            (sectorFilter === 'All' || admin.assignedSector === sectorFilter)
            && ([admin.name, admin.adminId, admin.email].some((value) => text(value).toLowerCase().includes(search)))
        ));
    }, [admins, searchTerm, sectorFilter]);

    const totalPages = Math.max(Math.ceil(filtered.length / PER_PAGE), 1);
    const currentPage = Math.min(page, totalPages);
    const pageStart = (currentPage - 1) * PER_PAGE;
    const paginated = filtered.slice(pageStart, pageStart + PER_PAGE);

    const handleCreate = async ({ adminId, name, email, role, assignedSector }) => {
        try {
            const body = await adminApi.create({ adminId, email, name, role, assignedSector });
            setSearchTerm('');
            setSectorFilter('All');
            setPage(1);
            const created = body.data ?? {};
            setCreatedResult({
                message: body.message || 'Admin created successfully.',
                password: typeof created.password === 'string' && created.password ? created.password : null,
                admin: {
                    adminId: text(created.adminId) || adminId,
                    name: text(created.name) || name,
                    email: text(created.email) || email,
                    role: text(created.role) || role,
                    assignedSector: text(created.assignedSector).trim() ? created.assignedSector : null,
                },
            });
            closeModal();
            await loadData();
            return null;
        } catch (error) {
            if (isAuthError(error)) { logout(); return null; }
            return getErrorMessage(error, 'Could not create admin.');
        }
    };

    const handleUpdate = async (changes) => {
        const targetId = modal.adminId;
        if (Object.keys(changes).length === 0) {
            setModal({ type: 'view', adminId: targetId });
            return null;
        }
        try {
            const body = await adminApi.update(targetId, changes);
            if (body.data) setAdmins((current) => current.map((admin) => (admin.adminId === targetId ? toAdmin(body.data) : admin)));
            showToast(body.message || 'Admin updated successfully.');
            setModal({ type: 'view', adminId: targetId });
            return null;
        } catch (error) {
            if (isAuthError(error)) { logout(); return null; }
            return getErrorMessage(error, 'Could not update admin.');
        }
    };

    const handleDelete = async (target) => {
        setDeleting(true);
        try {
            const body = await adminApi.remove(target.adminId);
            showToast(body.message || 'Admin deleted successfully.');
            closeModal();
            await loadData();
        } catch (error) {
            if (isAuthError(error)) { logout(); return; }
            showToast(getErrorMessage(error, 'Could not delete admin.'), 'error');
        } finally {
            setDeleting(false);
        }
    };

    const handleView = async (admin) => {
        openModal('view', admin);
        try {
            const body = await adminApi.get(admin.adminId);
            if (body.data) setAdmins((current) => current.map((item) => (item.adminId === admin.adminId ? toAdmin(body.data) : item)));
        } catch (error) {
            if (isAuthError(error)) logout();
        }
    };

    const resetFilters = () => { setSearchTerm(''); setSectorFilter('All'); setPage(1); };
    const sectorFilterOptions = [{ value: 'All', label: 'All Assigned Sectors' }, ...sectorOptions];

    const renderContent = () => {
        if (loading) {
            return <div className="flex flex-col items-center justify-center py-24"><Loader2 className="animate-spin text-blue-600 mb-4" size={36} /><p className="text-gray-500 font-medium">Loading administrators...</p></div>;
        }
        if (loadError) {
            return <StatusDisplay title="Could not load administrators" message={loadError} icon={ServerCrash} colorClass="red" action={<button type="button" onClick={loadData} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Retry</button>} />;
        }
        if (admins.length === 0) {
            return <StatusDisplay title="No Admins Yet" message="Create an admin to get started." icon={UserCog} colorClass="amber" action={<button type="button" onClick={() => openModal('create')} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Create Admin</button>} />;
        }
        if (filtered.length === 0) {
            return <StatusDisplay title="No admins found" message="Try adjusting your search or filters." icon={Search} colorClass="gray" action={<button type="button" onClick={resetFilters} className="text-blue-600 font-bold underline decoration-2 underline-offset-4">Reset Filters</button>} />;
        }
        return (
            <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {paginated.map((admin) => (
                        <AdminCard key={admin.adminId} admin={admin} onView={handleView} onEdit={(item) => openModal('edit', item)} onDelete={(item) => openModal('delete', item)} />
                    ))}
                </div>
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-8 pt-6 border-t border-gray-100">
                    <p className="text-sm font-semibold text-gray-500">Showing {pageStart + 1}–{pageStart + paginated.length} of {filtered.length} admins</p>
                    <div className="flex items-center gap-4">
                        <button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"><ChevronLeft size={16} /> Previous</button>
                        <span className="text-sm font-bold text-gray-900 whitespace-nowrap">Page {currentPage} of {totalPages}</span>
                        <button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === totalPages} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">Next <ChevronRight size={16} /></button>
                    </div>
                </div>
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
                        <SectionHeader title="Admin Management" description="Manage administrators" animate={animate} />
                        <button type="button" onClick={() => openModal('create')} className={`self-start sm:self-auto px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 bg-white text-gray-900 shadow-xl hover:scale-105 transition-all duration-300 ${animate ? 'opacity-100' : 'opacity-0'}`}>
                            <Plus size={16} /> Create Admin
                        </button>
                    </div>
                </div>
            </div>

            <main className="relative z-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                <div className="bg-white rounded-3xl p-6 lg:p-8 shadow-xl border border-gray-100 min-h-[500px]">
                    <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-5 mb-8 border-b border-gray-100 pb-6">
                        <div>
                            <h3 className="text-2xl font-bold text-gray-800 flex flex-wrap items-center gap-3 tracking-tight">
                                Administrators
                                <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-0.5 rounded-full font-bold">{filtered.length} Admins</span>
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">Search by name, admin ID or email.</p>
                        </div>
                        {admins.length > 0 && (
                            <div className="w-full xl:w-auto flex flex-col md:flex-row gap-3">
                                <div className="relative w-full md:w-72">
                                    <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    <input type="text" placeholder="Search admins..." aria-label="Search admins" value={searchTerm} onChange={(event) => { setSearchTerm(event.target.value); setPage(1); }} className="w-full p-3 pl-10 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-300 transition-all" />
                                </div>
                                <div className="w-full md:w-60"><NativeSelect options={sectorFilterOptions} value={sectorFilter} onChange={(value) => { setSectorFilter(value); setPage(1); }} placeholder="Assigned Sector" icon={Building} /></div>
                            </div>
                        )}
                    </div>
                    {renderContent()}
                </div>
            </main>

            {modal.type === 'view' && modalAdmin && <ViewAdminModal admin={modalAdmin} sectorNames={sectorNames} onClose={closeModal} onEdit={(admin) => openModal('edit', admin)} onDelete={(admin) => openModal('delete', admin)} />}
            {modal.type === 'create' && <AdminFormModal mode="create" existingAdmins={admins} sectorOptions={sectorOptions} onClose={closeModal} onSubmit={handleCreate} />}
            {modal.type === 'edit' && modalAdmin && <AdminFormModal key={modalAdmin.adminId} mode="edit" admin={modalAdmin} existingAdmins={admins} sectorOptions={sectorOptions} onClose={closeModal} onSubmit={handleUpdate} />}
            {createdResult && <AdminCreatedModal result={createdResult} sectorNames={sectorNames} onClose={() => setCreatedResult(null)} />}
            {modal.type === 'delete' && modalAdmin && <DeleteAdminModal admin={modalAdmin} deleting={deleting} onClose={closeModal} onConfirm={handleDelete} />}
        </div>
    );
};

export default AdminManagementPage;
