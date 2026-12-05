import React, { useCallback, useEffect, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import {
    ArrowRight,
    Building2,
    CalendarCheck,
    Inbox,
    Loader2,
    Layers3,
    LayoutGrid,
    GraduationCap,
    Settings,
    UserCheck,
    UserCog,
    Users,
    X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi, getErrorMessage, isAuthError } from '../../api/superAdminApi';

const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

const normalizeSession = (session) => (session ? {
    scheduled: Boolean(session.scheduled),
    subjects: Array.isArray(session.subjects) ? session.subjects : [],
    presentCount: num(session.presentCount) ?? 0,
    absentCount: num(session.absentCount) ?? 0,
} : { scheduled: false, subjects: [], presentCount: 0, absentCount: 0 });

const titleCase = (value) => String(value).split(' ').map((word, index) => (index > 0 && ['and', 'of'].includes(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1))).join(' ');

// Maps the real GET /api/sadmin/get-dashboard-data response into the dashboard UI model:
// { success, message, data: { date, day, summary: { sectorCount, batchCount, studentCount, presentToday: { FN, AN } },
//   sectors: [{ sectorId, sectorCode, sectorName, batchCount, studentCount, presentToday: { FN, AN },
//   batches: [{ semester, batch, studentCount, sessions: { FN?, AN? } }] }] } }
// The backend only includes sessions that are scheduled today, so a missing FN/AN session means "not scheduled".
const normalizeDashboard = (body) => {
    const payload = body?.data;
    if (!payload || !Array.isArray(payload.sectors)) throw new Error('Unexpected dashboard response format.');

    const summary = payload.summary ?? {};
    const sectors = payload.sectors.map((raw) => {
        const batches = Array.isArray(raw.batches) ? raw.batches.map((batch) => ({
            semester: batch.semester,
            batch: batch.batch,
            studentCount: num(batch.studentCount) ?? 0,
            sessions: { FN: normalizeSession(batch.sessions?.FN), AN: normalizeSession(batch.sessions?.AN) },
        })) : undefined;
        const present = raw.presentToday;
        return {
            sectorId: raw.sectorId,
            sectorCode: String(raw.sectorCode ?? '').toUpperCase(),
            sectorName: titleCase(raw.sectorName ?? ''),
            studentCount: num(raw.studentCount) ?? undefined,
            batchCount: num(raw.batchCount) ?? batches?.length,
            presentToday: present && num(present.FN) !== null && num(present.AN) !== null ? { FN: present.FN, AN: present.AN } : undefined,
            batches,
        };
    });

    return {
        sectors,
        summary: {
            sectors: num(summary.sectorCount),
            batches: num(summary.batchCount),
            students: num(summary.studentCount),
            fn: num(summary.presentToday?.FN),
            an: num(summary.presentToday?.AN),
        },
    };
};

const hasMetrics = (sector) => typeof sector.studentCount === 'number' && sector.presentToday && Array.isArray(sector.batches);

const SectionHeader = ({ title, description, dark = false }) => (
    <div className="mb-5 flex items-start gap-3">
        <div className={`h-5 w-1 rounded-full ${dark ? 'bg-white/50' : 'bg-[#071225]'}`} />
        <div>
            <h2 className={`text-md font-bold lg:text-lg ${dark ? 'text-white' : 'text-[#071225]'}`}>{title}</h2>
            {description && <p className={`mt-1 text-xs ${dark ? 'text-blue-100/60' : 'text-gray-500'}`}>{description}</p>}
        </div>
    </div>
);

const percentOf = (present, total) => (total > 0 ? Math.min(Math.round((present / total) * 100), 100) : null);

const TONES = {
    FN: { hex: '#3B82F6', text: 'text-blue-600', bar: 'bg-blue-500', track: 'bg-blue-100', chip: 'bg-blue-50 text-blue-600' },
    AN: { hex: '#10B981', text: 'text-emerald-600', bar: 'bg-emerald-500', track: 'bg-emerald-100', chip: 'bg-emerald-50 text-emerald-600' },
};

const cardBase = 'group relative flex min-h-[140px] flex-col overflow-hidden rounded-xl border border-white/20 p-4 text-left text-gray-800 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl lg:min-h-[150px] lg:rounded-2xl';

const CardHeader = ({ title, icon, iconColor }) => (
    <div className="flex items-start justify-between">
        <h3 className="pr-2 text-sm font-bold leading-tight lg:text-base">{title}</h3>
        <div className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-white/40 shadow-md backdrop-blur-sm transition-transform duration-300 group-hover:rotate-12 lg:h-10 lg:w-10 lg:rounded-xl ${iconColor}`}>
            {icon}
        </div>
    </div>
);

const StatCard = ({ title, value, description, icon, bgColor, iconColor }) => (
    <div className={`${cardBase} ${bgColor}`}>
        <CardHeader title={title} icon={icon} iconColor={iconColor} />
        <p className="mt-3 text-3xl font-bold leading-none text-gray-800 lg:text-4xl">{value}</p>
        <p className="mt-auto pt-3 text-xs text-gray-600">{description}</p>
    </div>
);

const ActionCard = ({ title, description, icon, bgColor, iconColor, onClick }) => (
    <button type="button" onClick={onClick} className={`${cardBase} ${bgColor} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300`}>
        <CardHeader title={title} icon={icon} iconColor={iconColor} />
        <p className="mt-3 text-xs text-gray-600">{description}</p>
        <div className="mt-auto flex items-end justify-end pt-3">
            <span className="flex items-center gap-1 rounded-md bg-gray-800 px-3 py-1.5 text-xs font-bold text-white shadow-md">
                Manage
                <ArrowRight size={13} className="transition-transform duration-300 group-hover:translate-x-0.5" />
            </span>
        </div>
    </button>
);

const SectorAttendanceRow = ({ sector, session }) => {
    const present = sector.presentToday[session];
    const total = sector.studentCount;
    const percentage = total > 0 ? Math.min((present / total) * 100, 100) : null;

    return (
        <div className="border-b border-gray-200/70 py-3.5 last:border-b-0">
            <div className="mb-1.5 flex items-end justify-between gap-3">
                <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-gray-700">{sector.sectorName}</p>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">{sector.sectorCode}</p>
                </div>
                <span className="flex-shrink-0 rounded-full border border-gray-200/60 bg-gray-50 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                {total > 0 ? `${present}/${total}` : 'No data'}
                </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full border border-gray-100 bg-gray-200/60 shadow-inner">
                <div className={`h-full rounded-full transition-all duration-1000 ${session === 'FN' ? 'bg-gradient-to-r from-blue-400 to-indigo-500' : 'bg-gradient-to-r from-emerald-400 to-teal-500'}`} style={{ width: `${percentage || 0}%` }} />
            </div>
        </div>
    );
};

const EmptyState = ({ message }) => (
    <div className="flex min-h-[120px] flex-col items-center justify-center rounded-xl border border-dashed border-gray-300/80 bg-white/35 px-4 text-center">
        <Inbox size={24} className="mb-2 text-gray-400" />
        <p className="text-xs font-semibold text-gray-400">{message}</p>
    </div>
);

const AttendanceDonut = ({ present, absent, label, accent }) => {
    const total = present + absent;
    const percentage = total > 0 ? (present / total) * 100 : null;
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = percentage === null ? circumference : circumference - (percentage / 100) * circumference;

    return (
        <div className="flex flex-col items-center">
            <div className="relative h-40 w-40">
                <svg className="-rotate-90 h-full w-full" viewBox="0 0 120 120" aria-label={`${label} attendance`}>
                    <circle cx="60" cy="60" r={radius} fill="none" stroke="currentColor" strokeWidth="10" className="text-gray-200/70" />
                    {percentage !== null && (
                        <circle
                            cx="60"
                            cy="60"
                            r={radius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashOffset}
                            className={`${accent} transition-all duration-1000 ease-out`}
                        />
                    )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    {percentage === null ? (
                        <span className="text-xs font-bold text-gray-400">No Data</span>
                    ) : (
                        <>
                            <span className="text-3xl font-black leading-none text-gray-800">{Math.round(percentage)}%</span>
                            <span className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">Attendance</span>
                        </>
                    )}
                </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-5 text-center">
                <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600">Present</p>
                    <p className="mt-1 text-lg font-black text-gray-800">{present}</p>
                </div>
                <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-rose-500">Absent</p>
                    <p className="mt-1 text-lg font-black text-gray-800">{absent}</p>
                </div>
            </div>
        </div>
    );
};

const AttendanceMeter = ({ label, present, total }) => {
    const tone = TONES[label];
    const percentage = percentOf(present, total);

    return (
        <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
            <div className="flex items-center justify-between">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest ${tone.chip}`}>{label}</span>
                <span className="text-[10px] font-bold text-gray-500">{present} / {total} present</span>
            </div>
            <p className="mt-2 text-2xl font-black leading-none text-gray-800">{percentage === null ? '—' : `${percentage}%`}</p>
            <div className={`mt-2.5 h-1.5 overflow-hidden rounded-full ${tone.track}`}>
                <div className={`h-full rounded-full ${tone.bar} transition-all duration-700`} style={{ width: `${percentage || 0}%` }} />
            </div>
        </div>
    );
};

const SectorDonut = ({ present, absent, label }) => {
    const tone = TONES[label];
    const total = present + absent;
    const percentage = percentOf(present, total);
    const chartData = total > 0
        ? [{ name: 'Present', value: present }, { name: 'Absent', value: absent }]
        : [{ name: 'No data', value: 1 }];

    return (
        <div className="relative mx-auto h-36 w-36 sm:h-40 sm:w-40" role="img" aria-label={`${label} attendance ${percentage === null ? 'unavailable' : `${percentage}%`}`}>
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie data={chartData} dataKey="value" innerRadius="74%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
                        {total > 0
                            ? [<Cell key="present" fill={tone.hex} />, <Cell key="absent" fill="#E5E7EB" />]
                            : <Cell fill="#E5E7EB" />}
                    </Pie>
                </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black leading-none text-gray-800">{percentage === null ? '—' : `${percentage}%`}</span>
                <span className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">{label}</span>
            </div>
        </div>
    );
};

const PresentAbsent = ({ present, absent }) => (
    <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-lg bg-emerald-50 px-3 py-2">
            <p className="text-lg font-black leading-none text-emerald-600">{present}</p>
            <p className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-emerald-700/70">Present</p>
        </div>
        <div className="rounded-lg bg-rose-50 px-3 py-2">
            <p className="text-lg font-black leading-none text-rose-500">{absent}</p>
            <p className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-rose-600/70">Absent</p>
        </div>
    </div>
);

const SectorCard = ({ sector, onViewDetails }) => (
    <article className="flex flex-col rounded-xl border border-white/70 bg-white/80 p-4 shadow-[0_6px_20px_rgba(15,23,42,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(15,23,42,0.1)] lg:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
                <h3 className="text-base font-black leading-tight text-gray-800">{sector.sectorName}</h3>
                {hasMetrics(sector) ? (
                    <p className="mt-1 text-xs font-semibold text-gray-500">
                        {sector.studentCount} students · {sector.batchCount} {sector.batchCount === 1 ? 'batch' : 'batches'}
                    </p>
                ) : (
                    <p className="mt-1 text-xs font-semibold text-gray-400">Sector analytics not available yet</p>
                )}
            </div>
            <span className="flex-shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-600">{sector.sectorCode}</span>
        </div>

        {hasMetrics(sector) && (
            <>
                <div className="mt-4 grid grid-cols-2 gap-3">
                    <AttendanceMeter label="FN" present={sector.presentToday.FN} total={sector.studentCount} />
                    <AttendanceMeter label="AN" present={sector.presentToday.AN} total={sector.studentCount} />
                </div>

                <button
                    type="button"
                    onClick={() => onViewDetails(sector)}
                    className="mt-4 flex items-center justify-between rounded-lg border-t border-gray-100 pt-3 text-xs font-bold text-blue-600 transition-colors hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                >
                    View Details
                    <ArrowRight size={14} />
                </button>
            </>
        )}
    </article>
);

const SessionAnalysis = ({ label, session }) => {
    const tone = TONES[label];

    if (!session?.scheduled) {
        return (
            <div className="flex min-h-[132px] flex-col justify-between rounded-xl border border-dashed border-gray-200 bg-gray-50/60 p-3">
                <span className={`w-fit rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest ${tone.chip}`}>{label}</span>
                <p className="text-sm font-bold text-gray-400">Not Scheduled</p>
            </div>
        );
    }

    const total = session.presentCount + session.absentCount;
    const percentage = percentOf(session.presentCount, total);

    return (
        <div className="rounded-xl border border-gray-100 bg-white p-3">
            <div className="flex items-center justify-between">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest ${tone.chip}`}>{label}</span>
                <span className={`text-xl font-black leading-none ${tone.text}`}>{percentage === null ? '—' : `${percentage}%`}</span>
            </div>
            <div className={`mt-2.5 h-1.5 overflow-hidden rounded-full ${tone.track}`}>
                <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${percentage || 0}%` }} />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] font-bold">
                <span className="text-emerald-600">{session.presentCount} present</span>
                <span className="text-rose-500">{session.absentCount} absent</span>
            </div>
            <div className="mt-3 border-t border-gray-100 pt-2.5">
                <p className="mb-1.5 text-[9px] font-extrabold uppercase tracking-widest text-gray-400">Subjects</p>
                <div className="flex flex-wrap gap-1.5">
                    {session.subjects.length === 0 ? (
                        <span className="text-[10px] font-semibold text-gray-400">No subject listed</span>
                    ) : session.subjects.map((subject) => (
                        <span key={subject} className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">{subject}</span>
                    ))}
                </div>
            </div>
        </div>
    );
};

const BatchAnalysis = ({ batches }) => (
    <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#071225]"><Layers3 size={16} className="text-indigo-400" />Batch Analysis</h3>
        {batches.length === 0 ? (
            <EmptyState message="No batches available." />
        ) : (
            <div className="space-y-3">
                {batches.map((batch) => (
                    <div key={`${batch.semester}-${batch.batch}`} className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 sm:p-4">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <p className="text-sm font-black text-gray-800">{batch.semester} — {batch.batch}</p>
                            <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-gray-500 shadow-sm">{batch.studentCount} students</span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <SessionAnalysis label="FN" session={batch.sessions.FN} />
                            <SessionAnalysis label="AN" session={batch.sessions.AN} />
                        </div>
                    </div>
                ))}
            </div>
        )}
    </section>
);

const MetricTile = ({ label, value, sub }) => (
    <div className="rounded-xl border border-gray-100 bg-gray-50/70 px-3 py-2.5">
        <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">{label}</p>
        <p className="mt-1 text-2xl font-black leading-none text-gray-800">{value}</p>
        {sub && <p className="mt-1 text-[10px] font-semibold text-gray-500">{sub}</p>}
    </div>
);

const SectorAnalysisModal = ({ sector, onClose }) => {
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') onClose();
        };
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [onClose]);

    const fnPresent = sector.presentToday.FN;
    const anPresent = sector.presentToday.AN;
    const fnAbsent = Math.max(sector.studentCount - fnPresent, 0);
    const anAbsent = Math.max(sector.studentCount - anPresent, 0);
    const fnPercent = percentOf(fnPresent, sector.studentCount);
    const anPercent = percentOf(anPresent, sector.studentCount);

    return (
        <div
            className="fixed inset-0 z-[1100] flex items-stretch justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-6"
            role="presentation"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="sector-analysis-title"
                className="flex h-full w-full flex-col overflow-hidden bg-[#F0F2F5] shadow-2xl sm:h-auto sm:max-h-[92vh] sm:max-w-4xl sm:rounded-2xl"
            >
                <header className="flex items-start justify-between gap-4 bg-gradient-to-br from-[#071225] via-[#0A1B3A] to-[#071225] px-4 py-4 text-white sm:px-6">
                    <div className="min-w-0">
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-blue-200">{sector.sectorCode}</span>
                        <h2 id="sector-analysis-title" className="mt-2 text-lg font-bold leading-tight sm:text-xl">{sector.sectorName}</h2>
                        <p className="mt-1 break-all font-mono text-[10px] text-blue-100/60">Sector ID: {sector.sectorId}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close sector analysis"
                        className="flex-shrink-0 rounded-lg bg-white/10 p-2 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                    >
                        <X size={18} />
                    </button>
                </header>

                <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <MetricTile label="Students" value={sector.studentCount} />
                        <MetricTile label="Batches" value={sector.batchCount} />
                        <MetricTile label="FN Attendance" value={fnPercent === null ? '—' : `${fnPercent}%`} sub={`${fnPresent} / ${sector.studentCount} present`} />
                        <MetricTile label="AN Attendance" value={anPercent === null ? '—' : `${anPercent}%`} sub={`${anPresent} / ${sector.studentCount} present`} />
                    </div>

                    <section>
                        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#071225]"><CalendarCheck size={16} className="text-blue-500" />Attendance Analysis</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {[['FN', fnPresent, fnAbsent, 'Morning Attendance'], ['AN', anPresent, anAbsent, 'Afternoon Attendance']].map(([label, present, absent, title]) => (
                                <div key={label} className="rounded-xl border border-white/70 bg-white p-4 shadow-sm">
                                    <p className="mb-3 text-center text-xs font-bold text-gray-600">{title}</p>
                                    <SectorDonut present={present} absent={absent} label={label} />
                                    <div className="mt-4"><PresentAbsent present={present} absent={absent} /></div>
                                </div>
                            ))}
                        </div>
                    </section>

                    <BatchAnalysis batches={sector.batches} />
                </div>
            </section>
        </div>
    );
};

const SuperAdminDashboard = () => {
    const navigate = useNavigate();
    const { logout } = useAuth();
    const [sectors, setSectors] = useState([]);
    const [apiSummary, setApiSummary] = useState({});
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [selectedSectorId, setSelectedSectorId] = useState(null);

    const loadDashboard = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const body = await dashboardApi.get();
            const result = normalizeDashboard(body);
            setSectors(result.sectors);
            setApiSummary(result.summary);
        } catch (error) {
            if (isAuthError(error)) { logout(); return; }
            setLoadError(getErrorMessage(error, 'Could not load dashboard data.'));
        } finally {
            setLoading(false);
        }
    }, [logout]);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    const data = { sectors };
    const selectedSector = sectors.find((sector) => sector.sectorId === selectedSectorId && hasMetrics(sector)) || null;
    const summary = {
        sectors: apiSummary.sectors ?? sectors.length,
        students: apiSummary.students ?? null,
        batches: apiSummary.batches ?? null,
        fn: apiSummary.fn ?? null,
        an: apiSummary.an ?? null,
    };
    const metricsAvailable = summary.students !== null && summary.fn !== null && summary.an !== null;

    const overviewStats = [
        { title: 'Total Sectors', value: loading ? '…' : summary.sectors, description: 'Available sectors', icon: <LayoutGrid className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-blue-600', bgColor: 'bg-gradient-to-br from-blue-100 via-blue-50 to-purple-50' },
        { title: 'Total Students', value: summary.students ?? '—', description: summary.students === null ? 'Not available yet' : 'Enrolled across all sectors', icon: <Users className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-green-600', bgColor: 'bg-gradient-to-br from-green-100 via-green-50 to-teal-50' },
        { title: 'Total Batches', value: summary.batches ?? '—', description: summary.batches === null ? 'Not available yet' : 'Across all sectors', icon: <Layers3 className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-orange-600', bgColor: 'bg-gradient-to-br from-orange-100 via-orange-50 to-amber-50' },
    ];

    const managementActions = [
        { title: 'Sector Management', description: 'Create, view and manage sectors', icon: <Building2 className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-purple-600', bgColor: 'bg-gradient-to-br from-purple-100 via-purple-50 to-indigo-50', path: '/super-admin/sectors' },
        { title: 'Admin Management', description: 'Manage administrators', icon: <UserCog className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-rose-600', bgColor: 'bg-gradient-to-br from-rose-100 via-rose-50 to-pink-50', path: '/super-admin/admins' },
        { title: 'Manage Students', description: 'View, edit and manage students', icon: <GraduationCap className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-blue-600', bgColor: 'bg-gradient-to-br from-blue-100 via-blue-50 to-sky-50', path: '/super-admin/students' },
        { title: 'Manage Faculty', description: 'View, edit and bulk add faculty', icon: <UserCheck className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-teal-600', bgColor: 'bg-gradient-to-br from-teal-100 via-teal-50 to-emerald-50', path: '/super-admin/faculty' },
        { title: 'System Administration', description: 'Manage system administration', icon: <Settings className="h-5 w-5 lg:h-6 lg:w-6" />, iconColor: 'text-orange-600', bgColor: 'bg-gradient-to-br from-orange-100 via-orange-50 to-amber-50', path: '/super-admin/system-administration' },
    ];

    return (
        <div className="min-h-screen overflow-x-hidden bg-gradient-to-br from-[#F0F2F5] to-[#E5E7EB] font-sans text-gray-800">
            <div className="relative overflow-hidden rounded-bl-[1.5rem] rounded-br-[1.5rem] bg-gradient-to-br from-[#071225] via-[#0A1B3A] to-[#071225] shadow-2xl sm:rounded-bl-[2rem] sm:rounded-br-[2rem]">
                <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-blue-500/10 blur-xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-purple-500/10 blur-xl" />
                <div className="relative z-10 px-4 pb-6 pt-2 sm:px-6 lg:px-8 lg:pb-8">
                    <Header animate />
                    <div className="my-3 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                    <SectionHeader title="Quick Overview" dark />
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                        {overviewStats.map((item) => <StatCard key={item.title} {...item} />)}
                        {managementActions.map(({ path, ...item }) => <ActionCard key={item.title} {...item} onClick={() => navigate(path)} />)}
                    </div>
                </div>
            </div>

            <main className="relative z-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                <section>
                    <div className="mb-4 flex items-center gap-3">
                        <CalendarCheck className="h-6 w-6 text-[#071225]" />
                        <h2 className="text-lg font-bold text-[#071225] lg:text-xl">Today's Attendance Status</h2>
                    </div>
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
                        {['FN', 'AN'].map((session) => {
                            const present = session === 'FN' ? summary.fn : summary.an;
                            const absent = Math.max(summary.students - present, 0);
                            return (
                                <div key={session} className={`rounded-xl border border-white/60 p-5 shadow-[0_8px_24px_rgba(15,23,42,0.07)] lg:rounded-2xl ${session === 'FN' ? 'bg-gradient-to-br from-blue-100/80 via-blue-50/70 to-indigo-50/70' : 'bg-gradient-to-br from-green-100/80 via-green-50/70 to-teal-50/70'}`}>
                                    <div className="mb-5 flex items-center justify-between border-b border-gray-200/70 pb-3">
                                        <div>
                                            <h3 className="text-base font-bold text-gray-800 lg:text-lg">{session === 'FN' ? 'Morning Attendance' : 'Afternoon Attendance'}</h3>
                                            <p className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-gray-400">{session} · All sectors</p>
                                        </div>
                                    </div>
                                    {loading ? (
                                        <div className="flex min-h-[120px] items-center justify-center"><Loader2 className="animate-spin text-blue-600" size={28} /></div>
                                    ) : loadError ? (
                                        <EmptyState message={loadError} />
                                    ) : data.sectors.length === 0 ? (
                                        <EmptyState message="No sectors available." />
                                    ) : !metricsAvailable ? (
                                        <EmptyState message="Attendance data is not available yet." />
                                    ) : (
                                        <div className="grid grid-cols-1 gap-6 md:grid-cols-[auto_1fr] md:items-center">
                                            <AttendanceDonut present={present} absent={absent} label={session} accent={session === 'FN' ? 'text-blue-500' : 'text-emerald-500'} />
                                            <div className="max-h-64 overflow-y-auto pr-1">
                                                {data.sectors.map((sector) => <SectorAttendanceRow key={`${sector.sectorId}-${session}`} sector={sector} session={session} />)}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="mt-8">
                    <SectionHeader title="Sector Overview" description="Current state of each sector" />
                    {loading ? (
                        <div className="flex min-h-[120px] items-center justify-center"><Loader2 className="animate-spin text-blue-600" size={28} /></div>
                    ) : loadError ? (
                        <div className="flex flex-col items-center gap-3">
                            <EmptyState message={loadError} />
                            <button type="button" onClick={loadDashboard} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-700">Retry</button>
                        </div>
                    ) : data.sectors.length === 0 ? (
                        <EmptyState message="No sectors available." />
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 lg:gap-6">
                            {data.sectors.map((sector) => <SectorCard key={sector.sectorId} sector={sector} onViewDetails={(item) => setSelectedSectorId(item.sectorId)} />)}
                        </div>
                    )}
                </section>
            </main>

            {selectedSector && <SectorAnalysisModal sector={selectedSector} onClose={() => setSelectedSectorId(null)} />}
        </div>
    );
};

export default SuperAdminDashboard;
