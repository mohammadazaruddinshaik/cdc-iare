import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Calendar, Clock, Terminal, Cloud, Database, Coffee, MapPin, 
    ChevronRight, ChevronLeft, CalendarDays, Zap,
    BookOpen, User, AlertCircle
} from 'lucide-react';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext'; 
import Loader from '../../components/Loader';
import { formatContext, contextKey, sectorKey } from '../../utils/contextLabel';
import { useStudentSectors } from '../../hooks/useStudentSectors';

const API_URL = import.meta.env.VITE_BASE_URL;

// --- 1. THEMES (Unified Blue/Slate) ---
const UNIFIED_STYLE = {
    borderColor: 'border-blue-500/30 hover:border-blue-400',
    textColor: 'text-blue-300',
    iconColor: 'text-blue-400',
    glow: 'hover:shadow-[0_0_20px_-10px_rgba(59,130,246,0.3)]',
};

const SUBJECT_STYLES = {
  'CP': { 
      fullTitle: 'Competitive Programming',
      ...UNIFIED_STYLE,
      icon: Terminal 
  },
  'AWS': { 
      fullTitle: 'Cloud Computing (AWS)',
      ...UNIFIED_STYLE,
      icon: Cloud 
  },
  'DBS': { 
      fullTitle: 'Database Solutions',
      ...UNIFIED_STYLE,
      icon: Database 
  },
  'JFS': { 
      fullTitle: 'Java Full Stack',
      ...UNIFIED_STYLE,
      icon: Coffee 
  },
  'DEFAULT': {
      fullTitle: 'Course Session',
      borderColor: 'border-slate-600/50 hover:border-slate-400',
      textColor: 'text-slate-400',
      iconColor: 'text-slate-400',
      glow: 'hover:shadow-[0_0_20px_-10px_rgba(148,163,184,0.1)]',
      icon: BookOpen 
  }
};

// Helper to determine subject theme
const getSubjectTheme = (subjectName) => {
    if (!subjectName) return SUBJECT_STYLES['DEFAULT'];
    const lower = String(subjectName).toLowerCase();
    
    if (lower.includes('competitive') || lower.includes('cdc001')) return SUBJECT_STYLES['CP'];
    if (lower.includes('cloud') || lower.includes('aws')) return SUBJECT_STYLES['AWS'];
    if (lower.includes('database') || lower.includes('cdc002')) return SUBJECT_STYLES['DBS'];
    if (lower.includes('java') || lower.includes('cdc005')) return SUBJECT_STYLES['JFS'];

    return SUBJECT_STYLES['DEFAULT'];
};

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const toText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');


// "09:30" -> minutes since midnight, or null when unparsable
// Afternoon (AN) periods can come as "02:00" meaning 14:00, so a morning-looking time in an AN period is shifted by 12h.
const toMinutes = (value, session) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(toText(value));
    if (!m) return null;
    const minutes = Number(m[1]) * 60 + Number(m[2]);
    return toText(session).toUpperCase() === 'AN' && minutes < 12 * 60 ? minutes + 12 * 60 : minutes;
};

// faculty is an array of { id, name }; tolerate nulls and plain strings
const formatFaculty = (faculty) => {
    const names = (Array.isArray(faculty) ? faculty : [])
        .map((f) => (typeof f === 'string' ? f.trim() : toText(f?.name)))
        .filter(Boolean);
    return names.length > 0 ? names.join(', ') : 'N/A';
};

// Build { dayKey(lowercase): periods[] } from one timetable context's weekSchedule
const buildScheduleMap = (timetable, fallbackSem) => {
    const map = {};
    // Periods do not repeat sem/sector/batch, so every period inherits its timetable's context
    const context = { sem: toText(timetable?.sem) || toText(fallbackSem), sector: toText(timetable?.sector), batch: toText(timetable?.batch) };
    const label = formatContext(context);
    (Array.isArray(timetable?.weekSchedule) ? timetable.weekSchedule : []).filter(isPlainObject).forEach((dayObj) => {
        const dayKey = toText(dayObj.day).toLowerCase();
        if (!dayKey) return;
        const periods = (Array.isArray(dayObj.periods) ? dayObj.periods : []).filter(isPlainObject).map((p) => ({
            startTime: toText(p.startTime),
            endTime: toText(p.endTime),
            startMin: toMinutes(p.startTime, p.session),
            endMin: toMinutes(p.endTime, p.session),
            subject: toText(p.subject),
            room: toText(p.roomNo) || 'N/A',
            faculty: formatFaculty(p.faculty),
            ...context,
            contextLabel: label
        }));
        map[dayKey] = [...(map[dayKey] || []), ...periods];
    });
    Object.values(map).forEach((periods) => periods.sort((a, b) => (a.startMin ?? Infinity) - (b.startMin ?? Infinity)));
    return map;
};

const TimetablePage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [animate, setAnimate] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // Data State: [{ sem, sector, batch, weekSchedule }] exactly as returned by the backend
  const [timetables, setTimetables] = useState([]);
  const [selectedContextKey, setSelectedContextKey] = useState(null);
  const [responseSem, setResponseSem] = useState('');
  const [studentBatches, setStudentBatches] = useState([]);
  const [apiMessage, setApiMessage] = useState(''); 

  const [currentPage, setCurrentPage] = useState(0); 

  // --- Fetch Data ---
  useEffect(() => {
    if (!user) { navigate('/'); return; }

    const fetchTimetableData = async () => {
        try {
            const [, response] = await Promise.all([
                new Promise(resolve => setTimeout(resolve, 1000)),
                fetch(`${API_URL}/api/student/get-timetable-data`, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include'
                })
            ]);

            let body = null;
            try { body = await response.json(); } catch { /* non-JSON body */ }

            if (response.status === 401 || response.status === 403) {
                logout();
                return;
            }

            if (!response.ok) {
                const backendMessage = [body?.error, body?.message].find((m) => typeof m === 'string' && m.trim());
                if (backendMessage && /re-?login/i.test(backendMessage)) {
                    logout();
                    return;
                }
                setApiMessage(backendMessage || `Failed to load timetable (status ${response.status}).`);
                return;
            }

            if (!isPlainObject(body)) {
                console.error('Timetable: unexpected response shape', body);
                setApiMessage("Received an unexpected response from the server.");
                return;
            }

            setTimetables(Array.isArray(body.timetables) ? body.timetables.filter(isPlainObject) : []);
            setResponseSem(toText(body.sem));
            setStudentBatches(isPlainObject(body.student) && Array.isArray(body.student.batches) ? body.student.batches.filter(isPlainObject) : []);
            if (typeof body.message === 'string') setApiMessage(body.message);

        } catch (error) {
            console.error("Timetable fetch error:", error);
            setApiMessage("Failed to load timetable.");
        } finally {
            setIsLoading(false);
            setTimeout(() => setAnimate(true), 100);
        }
    };

    fetchTimetableData();
  }, [user, navigate, logout]);

  // Sector nav comes from student.batches (when returned) plus the sectors that actually have a timetable
  const sectorAssignments = useMemo(() => [...studentBatches, ...timetables], [studentBatches, timetables]);
  const { activeSector, activeKey, navVisible } = useStudentSectors(sectorAssignments);

  // Only the selected sector's timetable is used; sectors are never merged.
  const sectorTimetables = useMemo(
    () => timetables.filter((t) => sectorKey(t.sector) === activeKey),
    [timetables, activeKey]
  );
  const activeTimetable = useMemo(
    () => sectorTimetables.find((t) => contextKey(t) === selectedContextKey) || sectorTimetables[0] || null,
    [sectorTimetables, selectedContextKey]
  );
  const scheduleMap = useMemo(() => buildScheduleMap(activeTimetable, responseSem), [activeTimetable, responseSem]);
  const semester = toText(activeTimetable?.sem) || responseSem || 'N/A';
  const userBatch = toText(activeTimetable?.batch) || 'N/A';
  const userSector = activeSector?.label || 'N/A';

  // --- Generate Schedule Logic: today + next 12 days ---
  const processedDays = useMemo(() => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    return Array.from({ length: 13 }, (_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        const isToday = index === 0;
        const dailyClasses = scheduleMap[dayName.toLowerCase()] || [];

        let primaryClass = dailyClasses[0] || null;
        let badge = 'Up Next';
        let noMoreClasses = false;

        if (isToday && dailyClasses.length > 0) {
            // Today: the period in progress, else the next one that hasn't started
            const ongoing = dailyClasses.find((p) => p.startMin !== null && p.endMin !== null && p.startMin <= nowMin && nowMin < p.endMin);
            const upcoming = dailyClasses.find((p) => p.startMin !== null && p.startMin > nowMin);
            const hasTimes = dailyClasses.some((p) => p.startMin !== null);
            if (ongoing) { primaryClass = ongoing; badge = 'Happening Now'; }
            else if (upcoming) { primaryClass = upcoming; }
            else if (hasTimes) { primaryClass = null; noMoreClasses = true; }
        }

        let classInfo = null;
        if (primaryClass) {
            const theme = getSubjectTheme(primaryClass.subject);
            classInfo = {
                ...primaryClass,
                ...theme,
                displayTitle: theme.fullTitle === 'Course Session' ? (primaryClass.subject || theme.fullTitle) : theme.fullTitle,
                moreCount: Math.max(dailyClasses.length - 1, 0)
            };
        }

        return { dateObj: date, dayName, hasClass: !!classInfo, classInfo, isToday, badge, noMoreClasses };
    });
  }, [scheduleMap]);

  const todaySchedule = processedDays[0];
  const upcomingSchedule = processedDays.slice(1);

  const ITEMS_PER_PAGE = 6; 
  const currentViewSchedule = upcomingSchedule.slice(currentPage * ITEMS_PER_PAGE, (currentPage + 1) * ITEMS_PER_PAGE);
  const isTimetableEmpty = !activeTimetable || Object.keys(scheduleMap).length === 0;

  if (isLoading) return <Loader />;
  if (!user) return null;

  return (
    <div className={`min-h-screen bg-gradient-to-br from-[#071225] via-[#0A1B3A] to-[#071225] text-white font-sans ${navVisible ? 'pb-48' : 'pb-32'} relative overflow-hidden selection:bg-blue-500/30`}>
      
      {/* Header Container */}
      <div className="relative px-6 sm:px-8 pt-4 pb-6 z-50">
         <Header animate={animate} />
         <div className="w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent mt-4"></div>
      </div>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 sm:px-8 py-4 relative z-10">
        
        {/* --- TITLE & METADATA --- */}
        <div className={`flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 transition-all duration-700 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <div>
                <h1 className="text-3xl md:text-5xl font-black text-white tracking-tight flex items-center gap-3">
                    <span className="bg-clip-text text-transparent bg-gradient-to-r from-white via-blue-100 to-slate-400 pb-2">
                        Course Schedule
                    </span>
                </h1>
            </div>

            {!isTimetableEmpty && (
                <div className="flex items-center gap-3 flex-wrap">
                    <div className="bg-[#0F172A] border border-white/10 px-4 py-2 rounded-xl shadow-lg flex items-center gap-2">
                        <span className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-wider">Sem</span>
                        <span className="text-xs md:text-sm font-bold text-white">{semester}</span>
                    </div>
                    <div className="bg-[#0F172A] border border-white/10 px-4 py-2 rounded-xl shadow-lg flex items-center gap-2">
                        <span className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-wider">Sector</span>
                        <span className="text-xs md:text-sm font-bold text-white">{userSector}</span>
                    </div>
                    <div className="bg-[#0F172A] border border-white/10 px-4 py-2 rounded-xl shadow-lg flex items-center gap-2">
                        <span className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-wider">Batch</span>
                        <span className="text-xs md:text-sm font-bold text-white">{userBatch}</span>
                    </div>
                </div>
            )}
        </div>

        {sectorTimetables.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-8">
                {sectorTimetables.map((t, i) => {
                    const isActive = t === activeTimetable;
                    return (
                        <button
                            key={`${contextKey(t)}-${i}`}
                            type="button"
                            onClick={() => { setSelectedContextKey(contextKey(t)); setCurrentPage(0); }}
                            aria-pressed={isActive}
                            className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide border transition-colors ${
                                isActive
                                    ? 'bg-blue-600/20 border-blue-500/30 text-blue-300'
                                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                            }`}
                        >
                            Batch {toText(t.batch) || '-'}
                        </button>
                    );
                })}
            </div>
        )}

        {/* --- MAIN CONTENT AREA --- */}
        {isTimetableEmpty ? (
            
            <div className={`flex flex-col items-center justify-center min-h-[50vh] transition-all duration-700 delay-100 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                <div className="bg-[#0F172A]/60 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-8 md:p-12 text-center max-w-lg shadow-2xl relative overflow-hidden">
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-white/5 rounded-[2rem] flex items-center justify-center mx-auto mb-6 border border-white/5 ring-1 ring-white/10">
                        <AlertCircle size={32} className="text-slate-400" />
                    </div>
                    <h3 className="text-xl md:text-2xl font-black text-white mb-3">No Schedule Found</h3>
                    <p className="text-slate-400 text-sm md:text-base font-medium leading-relaxed">
                        {apiMessage || (activeSector && !activeTimetable
                            ? `No timetable available for ${activeSector.label}`
                            : "We couldn't find any timetable data for your current session.")}
                    </p>
                </div>
            </div>

        ) : (
            <>
                {/* Section 1: Today */}
                <section className={`mb-10 transition-all duration-700 delay-100 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                    <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                        <Zap className="text-blue-400 fill-blue-400/20" size={18} /> Today's Session
                    </h2>
                    
                    {todaySchedule?.hasClass ? (
                        <div className={`
                            relative rounded-[2.5rem] shadow-2xl overflow-hidden border transition-all duration-300
                            p-6 md:p-10
                            bg-[#0F172A]/80 backdrop-blur-xl ${todaySchedule.classInfo.borderColor} ${todaySchedule.classInfo.glow}
                        `}>
                            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600/5 rounded-full blur-[100px] -mr-20 -mt-20 pointer-events-none"></div>
                            
                            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 md:gap-8">
                                <div className="flex items-center gap-5 md:gap-6">
                                    <div className="flex flex-col items-center justify-center w-16 h-16 md:w-20 md:h-20 rounded-3xl bg-white/5 border border-white/10 shadow-inner backdrop-blur-md shrink-0">
                                        <span className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider">
                                            {todaySchedule.dateObj.toLocaleDateString('en-US', { weekday: 'short' })}
                                        </span>
                                        <span className="text-2xl md:text-3xl font-black text-white leading-none mt-1">
                                            {todaySchedule.dateObj.getDate()}
                                        </span>
                                    </div>

                                    <div>
                                        <span className={`inline-block px-3 py-1 rounded-full bg-white/5 font-bold text-[10px] uppercase tracking-widest border border-white/10 mb-2 shadow-sm ${todaySchedule.classInfo.textColor}`}>
                                            {todaySchedule.badge}
                                        </span>
                                        {todaySchedule.classInfo.contextLabel && (
                                            <span className="inline-block ml-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-300 font-bold text-[10px] uppercase tracking-widest border border-blue-500/20 mb-2 shadow-sm">
                                                {todaySchedule.classInfo.contextLabel}
                                            </span>
                                        )}
                                        <h3 className="text-2xl md:text-4xl font-black text-white leading-tight break-words">
                                            {todaySchedule.classInfo.displayTitle}
                                        </h3>
                                        <p className="text-sm md:text-lg mt-2 font-medium flex items-center gap-2 text-slate-300">
                                            <User size={16} className="text-slate-400" />
                                            {todaySchedule.classInfo.faculty || 'N/A'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col items-start md:items-end gap-3 bg-black/20 p-4 md:p-5 rounded-2xl border border-white/5 backdrop-blur-md w-full md:w-auto">
                                    <div className="flex items-center gap-3">
                                        <Clock className={`w-5 h-5 md:w-6 md:h-6 ${todaySchedule.classInfo.textColor}`} />
                                        <span className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                                            {todaySchedule.classInfo.startTime || '--:--'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-slate-300 text-xs md:text-sm font-bold bg-white/5 px-3 py-1 rounded-lg border border-white/5">
                                        <MapPin size={14} />
                                        <span>Room {todaySchedule.classInfo.room}</span>
                                        {todaySchedule.classInfo.moreCount > 0 && <span className="text-slate-400">· +{todaySchedule.classInfo.moreCount} more</span>}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-[#0F172A]/40 backdrop-blur-md border border-white/5 p-8 rounded-[2rem] text-center">
                            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10">
                                <CalendarDays className="text-slate-500" size={24} />
                            </div>
                            <h3 className="text-xl font-bold text-white">{todaySchedule?.noMoreClasses ? 'No more classes today' : 'No classes today'}</h3>
                            <p className="text-slate-500 text-sm mt-1">Take a break and recharge!</p>
                        </div>
                    )}
                </section>

                {/* Section 2: Upcoming (Grid) */}
                <section className={`transition-all duration-700 delay-200 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <Calendar className="text-slate-400" size={18} /> Upcoming Schedule
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {currentViewSchedule.map((item, idx) => (
                            <div 
                                key={idx}
                                className={`
                                    relative rounded-[2rem] border transition-all duration-300 overflow-hidden group h-full flex flex-col justify-between
                                    bg-[#0F172A]/40 backdrop-blur-md
                                    p-5 md:p-6
                                    ${item.hasClass 
                                        ? `${item.classInfo.borderColor} ${item.classInfo.glow}` 
                                        : 'border-white/5 opacity-50'}
                                `}
                            >
                                <div className="flex items-start justify-between mb-6">
                                    <div className={`
                                        flex flex-col items-center justify-center w-12 h-12 md:w-14 md:h-14 rounded-2xl border shadow-sm transition-all
                                        bg-white/5 border-white/5 group-hover:border-white/10
                                    `}>
                                        <span className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                            {item.dateObj.toLocaleDateString('en-US', { weekday: 'short' })}
                                        </span>
                                        <span className="text-lg md:text-xl font-black text-white leading-none mt-0.5">
                                            {item.dateObj.getDate()}
                                        </span>
                                    </div>

                                    {item.hasClass && (
                                        <div className={`p-2.5 md:p-3 rounded-2xl border bg-white/5 ${item.classInfo.borderColor} ${item.classInfo.textColor}`}>
                                            <item.classInfo.icon size={18} className="md:w-5 md:h-5" />
                                        </div>
                                    )}
                                </div>

                                <div>
                                    {item.hasClass ? (
                                        <>
                                            <h4 className="text-lg md:text-xl font-black text-white leading-tight mb-2 group-hover:text-blue-200 transition-colors line-clamp-2">
                                                {item.classInfo.displayTitle}
                                            </h4>
                                            
                                            <p className="text-xs font-bold mb-2 flex items-center gap-2 text-slate-400">
                                                <User size={12} />
                                                {item.classInfo.faculty || 'N/A'}
                                            </p>
                                            {item.classInfo.contextLabel && (
                                                <span className="inline-block mb-4 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-300 font-bold text-[9px] uppercase tracking-widest border border-blue-500/20">
                                                    {item.classInfo.contextLabel}
                                                </span>
                                            )}
                                            
                                            <div className="flex items-center justify-between pt-4 border-t border-white/5">
                                                <div className="flex items-center gap-2 text-slate-400 font-bold text-xs">
                                                    <Clock size={12} strokeWidth={2.5}/>
                                                    {item.classInfo.startTime || '--:--'}{item.classInfo.endTime ? ` – ${item.classInfo.endTime}` : ''}
                                                </div>
                                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/20 border border-white/5 text-xs font-bold text-slate-400">
                                                    <MapPin size={12} strokeWidth={2.5}/> {item.classInfo.room}{item.classInfo.moreCount > 0 ? ` · +${item.classInfo.moreCount}` : ''}
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex flex-col items-center justify-center py-8 text-center opacity-40">
                                            <CalendarDays size={24} className="mb-2 text-slate-500"/>
                                            <span className="text-sm font-bold text-slate-500">No Class</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </>
        )}

      </main>

      {/* --- PAGINATION (Floating) --- */}
      {!isTimetableEmpty && (
        <div className={`fixed ${navVisible ? 'bottom-28' : 'bottom-6'} left-0 right-0 z-40 px-6 pointer-events-none flex justify-center`}>
            <div className="bg-[#0F172A]/80 backdrop-blur-xl border border-white/10 shadow-2xl rounded-full p-1.5 flex items-center gap-2 pointer-events-auto ring-1 ring-white/5">
                <button 
                    onClick={() => setCurrentPage(0)}
                    disabled={currentPage === 0}
                    className={`
                        flex items-center gap-2 px-5 md:px-6 py-2.5 md:py-3 rounded-full transition-all duration-300
                        ${currentPage === 0 
                            ? 'bg-white/5 text-gray-500 cursor-not-allowed' 
                            : 'bg-[#071225] text-white hover:bg-blue-600 border border-white/10 shadow-lg'}
                    `}
                >
                    <ChevronLeft size={16} />
                    <span className="text-xs font-bold uppercase tracking-wide">This Week</span>
                </button>

                <button 
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className={`
                        flex items-center gap-2 px-5 md:px-6 py-2.5 md:py-3 rounded-full transition-all duration-300
                        ${currentPage === 1 
                            ? 'bg-white/5 text-gray-500 cursor-not-allowed' 
                            : 'bg-white text-[#071225] hover:bg-gray-200 border border-white/20 shadow-lg'}
                    `}
                >
                    <span className="text-xs font-bold uppercase tracking-wide">Next Week</span>
                    <ChevronRight size={16} />
                </button>
            </div>
        </div>
      )}
    </div>
  );
};

export default TimetablePage;