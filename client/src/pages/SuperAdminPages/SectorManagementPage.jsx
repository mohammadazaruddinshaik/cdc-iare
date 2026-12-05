import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertCircle, Building2, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Eye, Hash, Loader2, Plus, Search, ServerCrash, Trash2, X, XCircle,
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage, isAuthError, sectorApi } from '../../api/superAdminApi';

const PER_PAGE = 6;
const EMPTY_FORM = { sectorCode: '', sectorName: '' };

const titleCase = (value) => value
    .split(' ')
    .map((word, index) => (index > 0 && ['and', 'of'].includes(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');

const formatDate = (value) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));

const SectionHeader = ({ title, description, animate }) => (
    <div className={`transition-all duration-1000 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
        <div className="flex items-center">
            <div className="w-1.5 h-6 bg-gradient-to-b from-blue-400 to-blue-600 rounded-full mr-3 shadow-lg shadow-blue-500/30"></div>
            <h2 className="text-xl font-bold text-white tracking-wide">{title}</h2>
        </div>
        <p className="mt-1 ml-[1.125rem] text-sm text-blue-100/60">{description}</p>
    </div>
);

const InfoTag = ({ icon, text, color }) => (
    <div className={`flex items-center gap-1.5 text-xs font-bold py-1 px-2.5 rounded-md border ${color}`}>
        {icon}
        <span className="uppercase text-[10px] tracking-wide">{text}</span>
    </div>
);

const CodeBadge = ({ code }) => <InfoTag icon={<Hash size={12} />} text={code.toUpperCase()} color="border-indigo-100 bg-indigo-50 text-indigo-700" />;

const SectorIcon = ({ size = 'w-14 h-14', iconSize = 24, className = '' }) => (
    <div className={`${size} ${className} flex-shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-md border-2 border-white`}>
        <Building2 size={iconSize} />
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

const ModalShell = ({ title, subtitle, onClose, size = 'max-w-lg', fullOnMobile = false, children }) => {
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
            onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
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

const IdentityCard = ({ sector }) => (
    <div className="bg-gray-50 p-6 rounded-3xl border border-gray-200 text-center">
        <SectorIcon size="w-24 h-24" iconSize={40} className="mx-auto border-4" />
        <h2 className="text-lg font-bold text-gray-900 mt-4 break-words">{titleCase(sector.sectorName)}</h2>
        <p className="font-bold text-gray-400 text-sm font-mono">{sector.sectorCode.toUpperCase()}</p>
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

const ViewSectorModal = ({ sector, onClose, onDelete }) => (
    <ModalShell title="Sector Details" subtitle="Sector information" onClose={onClose} size="max-w-4xl" fullOnMobile>
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
            <IdentityCard sector={sector} />
            <div className="space-y-5">
                <ProfileSection icon={Building2} title="Sector Information">
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Sector Code"><span className="font-mono">{sector.sectorCode.toUpperCase()}</span></Field>
                        <Field label="Sector Name">{titleCase(sector.sectorName)}</Field>
                    </dl>
                </ProfileSection>
                <ProfileSection icon={CalendarDays} title="Record Information">
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Created">{formatDate(sector.createdAt)}</Field>
                        <Field label="Last Updated">{formatDate(sector.updatedAt)}</Field>
                        <div className="sm:col-span-2"><Field label="Record ID"><span className="font-mono text-xs font-semibold text-gray-500">{sector._id}</span></Field></div>
                    </dl>
                </ProfileSection>
            </div>
        </div>
        <ModalFooter>
            <button type="button" onClick={onClose} className={`${secondaryButton} col-span-1`}>Close</button>
            <button type="button" onClick={() => onDelete(sector)} className="py-2.5 px-6 text-red-700 bg-red-50 hover:bg-red-100 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"><Trash2 size={16} /> Delete</button>
        </ModalFooter>
    </ModalShell>
);

const inputClass = 'w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold focus:ring-4 focus:ring-blue-50 focus:border-blue-300 outline-none';

const FormField = ({ id, label, error, children }) => (
    <div>
        <label htmlFor={id} className="block text-xs font-bold text-gray-500 mb-1 ml-1 uppercase">{label}</label>
        {children}
        {error && <p className="mt-1.5 ml-1 text-xs font-semibold text-rose-600">{error}</p>}
    </div>
);

const CreateSectorModal = ({ existingSectors, onClose, onCreate }) => {
    const [form, setForm] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        const next = {};
        const sectorCode = form.sectorCode.trim().toUpperCase();
        const sectorName = form.sectorName.trim();

        if (!sectorCode) next.sectorCode = 'Sector code is required.';
        else if (existingSectors.some((sector) => sector.sectorCode.toLowerCase() === sectorCode.toLowerCase())) next.sectorCode = 'A sector with this code already exists.';
        if (!sectorName) next.sectorName = 'Sector name is required.';

        setErrors(next);
        if (Object.keys(next).length > 0) return;
        setSubmitting(true);
        const failure = await onCreate({ sectorCode, sectorName });
        if (failure) {
            setErrors({ form: failure });
            setSubmitting(false);
        }
    };

    return (
        <ModalShell title="Create Sector" subtitle="Add a new sector to the system." onClose={onClose} size="max-w-3xl" fullOnMobile>
            <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
                <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <FormField id="sector-code" label="Sector Code" error={errors.sectorCode}>
                            <input id="sector-code" type="text" value={form.sectorCode} onChange={(event) => setForm((current) => ({ ...current, sectorCode: event.target.value }))} placeholder="CDC" className={`${inputClass} uppercase placeholder:normal-case`} />
                        </FormField>
                        <FormField id="sector-name" label="Sector Name" error={errors.sectorName}>
                            <input id="sector-name" type="text" value={form.sectorName} onChange={(event) => setForm((current) => ({ ...current, sectorName: event.target.value }))} placeholder="Career Development Centre" className={inputClass} />
                        </FormField>
                    </div>
                    {errors.form && <p role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{errors.form}</p>}
                </div>
                <ModalFooter>
                    <button type="button" onClick={onClose} disabled={submitting} className={`${secondaryButton} col-span-2 sm:col-span-1`}>Cancel</button>
                    <button type="submit" disabled={submitting} className={`${primaryButton} disabled:opacity-60`}>{submitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} {submitting ? 'Creating...' : 'Create Sector'}</button>
                </ModalFooter>
            </form>
        </ModalShell>
    );
};

const DeleteSectorModal = ({ sector, deleting, onClose, onConfirm }) => (
    <ModalShell title="Delete Sector?" onClose={onClose} size="max-w-lg">
        <div className="p-5 sm:p-8">
            <p className="text-sm text-gray-600 mb-4">You are about to permanently delete:</p>
            <div className="flex items-center gap-4 rounded-2xl border border-red-100 bg-red-50/60 p-4">
                <SectorIcon />
                <div className="min-w-0">
                    <p className="text-base font-bold text-gray-900 break-words">{titleCase(sector.sectorName)}</p>
                    <p className="text-xs font-semibold text-gray-500 font-mono">{sector.sectorCode.toUpperCase()}</p>
                </div>
            </div>
            <p className="mt-4 text-sm font-semibold text-red-600">This action cannot be undone.</p>
        </div>
        <ModalFooter>
            <button type="button" onClick={onClose} disabled={deleting} className={`${secondaryButton} col-span-2 sm:col-span-1`}>Cancel</button>
            <button type="button" onClick={() => onConfirm(sector)} disabled={deleting} className={`${dangerButton} disabled:opacity-60`}>{deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} {deleting ? 'Deleting...' : 'Delete Sector'}</button>
        </ModalFooter>
    </ModalShell>
);

const SectorCard = ({ sector, onView, onDelete }) => (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col hover:shadow-lg hover:border-blue-200 transition-all duration-300 overflow-hidden">
        <div className="p-6 flex-grow">
            <div className="flex items-center gap-4">
                <SectorIcon />
                <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-900 leading-tight break-words">{titleCase(sector.sectorName)}</h3>
                    <p className="text-xs font-semibold text-gray-500 font-mono uppercase tracking-wide">{sector.sectorCode}</p>
                </div>
            </div>
            <div className="mt-6">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">Sector Code</p>
                <div className="mt-1.5 flex"><CodeBadge code={sector.sectorCode} /></div>
            </div>
            <p className="mt-6 flex items-center gap-1.5 text-xs font-semibold text-gray-400"><Clock3 size={13} /> Created {formatDate(sector.createdAt)}</p>
        </div>
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center gap-2">
            <button type="button" onClick={() => onView(sector)} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap">
                <Eye size={14} /> View Details
            </button>
            <button type="button" onClick={() => onDelete(sector)} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 border border-red-100 hover:bg-red-100 transition-colors flex items-center justify-center gap-1.5" aria-label={`Delete ${titleCase(sector.sectorName)}`}>
                <Trash2 size={14} /> Delete
            </button>
        </div>
    </div>
);

const SectorManagementPage = () => {
    const [animate, setAnimate] = useState(false);
    const { logout } = useAuth();
    const [sectors, setSectors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const [modal, setModal] = useState({ type: null, sectorId: null });
    const [toast, setToast] = useState({ message: '', type: 'success' });

    useEffect(() => {
        const timeout = setTimeout(() => setAnimate(true), 50);
        return () => clearTimeout(timeout);
    }, []);

    const showToast = (message, type = 'success') => setToast({ message, type });

    const loadSectors = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const body = await sectorApi.list();
            const list = Array.isArray(body.data) ? body.data : [];
            setSectors(list.map(({ _id, sectorCode, sectorName, createdAt, updatedAt }) => ({ _id, sectorCode, sectorName, createdAt, updatedAt })));
        } catch (error) {
            if (isAuthError(error)) { logout(); return; }
            setLoadError(getErrorMessage(error, 'Could not load sectors.'));
        } finally {
            setLoading(false);
        }
    }, [logout]);

    useEffect(() => {
        loadSectors();
    }, [loadSectors]);

    const modalSector = sectors.find((sector) => sector._id === modal.sectorId) || null;
    const openModal = (type, sector = null) => setModal({ type, sectorId: sector ? sector._id : null });
    const closeModal = () => setModal({ type: null, sectorId: null });
    const dismissToast = () => setToast((current) => ({ ...current, message: '' }));

    const filtered = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();
        return sectors.filter((sector) => sector.sectorName.toLowerCase().includes(search) || sector.sectorCode.toLowerCase().includes(search));
    }, [sectors, searchTerm]);

    const totalPages = Math.max(Math.ceil(filtered.length / PER_PAGE), 1);
    const currentPage = Math.min(page, totalPages);
    const pageStart = (currentPage - 1) * PER_PAGE;
    const paginated = filtered.slice(pageStart, pageStart + PER_PAGE);

    const handleCreate = async ({ sectorCode, sectorName }) => {
        try {
            const body = await sectorApi.create({ sectorCode, sectorName });
            setSearchTerm('');
            setPage(1);
            showToast(body.message || 'Sector created successfully.');
            closeModal();
            await loadSectors();
            return null;
        } catch (error) {
            if (isAuthError(error)) { logout(); return null; }
            return getErrorMessage(error, 'Could not create sector.');
        }
    };

    const handleDelete = async (target) => {
        setDeleting(true);
        try {
            const body = await sectorApi.remove(target._id);
            showToast(body.message || 'Sector deleted successfully.');
            closeModal();
            await loadSectors();
        } catch (error) {
            if (isAuthError(error)) { logout(); return; }
            showToast(getErrorMessage(error, 'Could not delete sector.'), 'error');
        } finally {
            setDeleting(false);
        }
    };

    const resetSearch = () => { setSearchTerm(''); setPage(1); };

    const renderContent = () => {
        if (loading) {
            return <div className="flex flex-col items-center justify-center py-24"><Loader2 className="animate-spin text-blue-600 mb-4" size={36} /><p className="text-gray-500 font-medium">Loading sectors...</p></div>;
        }
        if (loadError) {
            return <StatusDisplay title="Could not load sectors" message={loadError} icon={ServerCrash} colorClass="red" action={<button type="button" onClick={loadSectors} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Retry</button>} />;
        }
        if (sectors.length === 0) {
            return <StatusDisplay title="No Sectors Yet" message="Create a sector to get started." icon={Building2} colorClass="amber" action={<button type="button" onClick={() => openModal('create')} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors">Create Sector</button>} />;
        }
        if (filtered.length === 0) {
            return <StatusDisplay title="No sectors found" message="Try a different sector name or code." icon={Search} colorClass="gray" action={<button type="button" onClick={resetSearch} className="text-blue-600 font-bold underline decoration-2 underline-offset-4">Clear Search</button>} />;
        }
        return (
            <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {paginated.map((sector) => (
                        <SectorCard key={sector._id} sector={sector} onView={(item) => openModal('view', item)} onDelete={(item) => openModal('delete', item)} />
                    ))}
                </div>
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-8 pt-6 border-t border-gray-100">
                    <p className="text-sm font-semibold text-gray-500">Showing {pageStart + 1}–{pageStart + paginated.length} of {filtered.length} sectors</p>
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
                        <SectionHeader title="Sector Management" description="Manage organizational sectors" animate={animate} />
                        <button type="button" onClick={() => openModal('create')} className={`self-start sm:self-auto px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 bg-white text-gray-900 shadow-xl hover:scale-105 transition-all duration-300 ${animate ? 'opacity-100' : 'opacity-0'}`}>
                            <Plus size={16} /> Create Sector
                        </button>
                    </div>
                </div>
            </div>

            <main className="relative z-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                <div className="bg-white rounded-3xl p-6 lg:p-8 shadow-xl border border-gray-100 min-h-[500px]">
                    <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-5 mb-8 border-b border-gray-100 pb-6">
                        <div>
                            <h3 className="text-2xl font-bold text-gray-800 flex flex-wrap items-center gap-3 tracking-tight">
                                Sectors
                                <span className="text-xs bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-0.5 rounded-full font-bold">{filtered.length} Sectors</span>
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">Search by sector name or code.</p>
                        </div>
                        {sectors.length > 0 && (
                            <div className="relative w-full xl:w-72">
                                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                <input type="text" placeholder="Search sectors..." aria-label="Search sectors" value={searchTerm} onChange={(event) => { setSearchTerm(event.target.value); setPage(1); }} className="w-full p-3 pl-10 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-4 focus:ring-blue-50 focus:border-blue-300 transition-all" />
                            </div>
                        )}
                    </div>
                    {renderContent()}
                </div>
            </main>

            {modal.type === 'view' && modalSector && <ViewSectorModal sector={modalSector} onClose={closeModal} onDelete={(sector) => openModal('delete', sector)} />}
            {modal.type === 'create' && <CreateSectorModal existingSectors={sectors} onClose={closeModal} onCreate={handleCreate} />}
            {modal.type === 'delete' && modalSector && <DeleteSectorModal sector={modalSector} deleting={deleting} onClose={closeModal} onConfirm={handleDelete} />}
        </div>
    );
};

export default SectorManagementPage;
