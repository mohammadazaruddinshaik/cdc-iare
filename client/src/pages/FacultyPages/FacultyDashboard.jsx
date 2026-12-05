import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Trophy, Code, Database, Clock, Calendar,
    ClipboardCheck, UserCog, BookOpen, Download
} from 'lucide-react';
import Header from '../../components/Header';
import Loader from '../../components/Loader'; // Import the custom Loader
import { useAuth } from '../../context/AuthContext'; 
import { useFacultySectors } from '../../hooks/useFacultySectors';
import { formatContext, formatSectorLabel, sectorKey } from '../../utils/contextLabel';

// --- ASSET IMPORTS ---
// Fixed paths and filenames
import leetcodeLogo from '../../assets/leetcode.webp';
import gfgLogo from '../../assets/gfg.png';       
import codechefLogo from '../../assets/codechef.png'; 
import githubLogo from '../../assets/github.png';     

// Fallback helper
const getLogo = (importName, fallbackUrl) => importName || fallbackUrl;

// --- CONFIGURATION ---
const backendUrl = import.meta.env.VITE_BASE_URL;

const platformLogos = {
    LeetCode: getLogo(leetcodeLogo, "https://upload.wikimedia.org/wikipedia/commons/1/19/LeetCode_logo_black.png"),
    GeeksforGeeks: getLogo(gfgLogo, "https://upload.wikimedia.org/wikipedia/commons/4/43/GeeksforGeeks.svg"),
    CodeChef: getLogo(codechefLogo, "https://cdn.iconscout.com/icon/free/png-256/free-codechef-3628685-3029910.png"),
    GitHub: getLogo(githubLogo, "https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png")
};

// --- UTILITY HELPERS ---

const getCourseIcon = (subject) => {
    const sub = subject ? subject.toUpperCase() : "";
    if (sub.includes("JFS") || sub.includes("JAVA")) return <Code className="w-5 h-5 text-orange-400" />;
    if (sub.includes("CP") || sub.includes("COMPETITIVE") || sub.includes("MACHINE")) return <Code className="w-5 h-5 text-blue-400" />;
    if (sub.includes("DBMS") || sub.includes("SQL") || sub.includes("DATA")) return <Database className="w-5 h-5 text-green-400" />;
    return <BookOpen className="w-5 h-5 text-gray-400" />;
};

// --- LEADERBOARD HELPERS ---

const getRankBadge = (rank) => {
    if (rank === 1) return "bg-gradient-to-br from-yellow-300 to-amber-400 border-yellow-500 shadow-yellow-200/50";
    if (rank === 2) return "bg-gradient-to-br from-gray-300 to-slate-400 border-gray-500 shadow-gray-200/50";
    if (rank === 3) return "bg-gradient-to-br from-orange-300 to-amber-400 border-orange-500 shadow-orange-200/50";
    return "bg-gray-100 border-gray-300";
};

const getRankIcon = (rank) => {
    if (rank === 1) return <Trophy className="w-6 h-6 text-yellow-700" />;
    if (rank === 2) return <Trophy className="w-6 h-6 text-slate-700" />;
    if (rank === 3) return <Trophy className="w-6 h-6 text-orange-800" />;
    return null;
};

const AnimatedNumber = ({ value, duration = 1500 }) => {
    const [displayValue, setDisplayValue] = useState(0);

    useEffect(() => {
        let startTime = null;
        const animation = (currentTime) => {
            if (!startTime) startTime = currentTime;
            const progress = Math.min((currentTime - startTime) / duration, 1);
            const nextValue = Math.floor(progress * value);
            setDisplayValue(nextValue);
            if (progress < 1) {
                requestAnimationFrame(animation);
            }
        };
        requestAnimationFrame(animation);
    }, [value, duration]);

    return <span>{displayValue}</span>;
};

// --- TOP CODER CARD COMPONENT ---
const TopCoderCard = ({ coder, index, animate }) => (
    <div key={index} 
         className={`${getRankBadge(coder.rank)} relative overflow-hidden rounded-3xl p-6 flex flex-col justify-between transition-all duration-700 ease-out hover:shadow-2xl hover:-translate-y-2 hover:scale-105 min-h-[180px] ${animate ? 'translate-y-0 opacity-100' : 'translate-y-12 opacity-0'}`} 
         style={{ transitionDelay: `${index * 150}ms` }}>
        
        {/* Shine Effect */}
        <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent group-hover:translate-x-full transition-transform duration-1000"></div>
        
        {/* Header */}
        <div className="flex justify-between items-start mb-4 relative z-10">
            <div className="flex-1 pr-2">
                <h3 className="font-bold text-lg text-gray-900 flex items-center tracking-wide">
                    {coder.name} 
                </h3>
            </div>
            {/* Rank Circle */}
            <div className="flex items-center justify-center w-10 h-10 bg-white/40 backdrop-blur-md rounded-full shadow-lg border border-white/30">
                <span className="font-black text-gray-800 text-lg">
                   #{coder.rank}
                </span>
            </div>
        </div>

        {/* Scores Grid */}
        <div className="grid grid-cols-2 gap-3 mb-4 relative z-10">
            {coder.scores.leetcode > 0 && (
                <div className="flex items-center space-x-2 bg-white/50 px-3 py-1.5 rounded-xl border border-white/20 shadow-sm transition-transform hover:scale-105">
                    <img src={platformLogos.LeetCode} alt="LC" className="w-5 h-5 object-contain" />
                    <span className="text-xs font-bold text-gray-800">{coder.scores.leetcode}</span>
                </div>
            )}
            {coder.scores.gfg > 0 && (
                <div className="flex items-center space-x-2 bg-white/50 px-3 py-1.5 rounded-xl border border-white/20 shadow-sm transition-transform hover:scale-105">
                    <img src={platformLogos.GeeksforGeeks} alt="GFG" className="w-5 h-5 object-contain" />
                    <span className="text-xs font-bold text-gray-800">{coder.scores.gfg}</span>
                </div>
            )}
            {coder.scores.codechef > 0 && (
                 <div className="flex items-center space-x-2 bg-white/50 px-3 py-1.5 rounded-xl border border-white/20 shadow-sm transition-transform hover:scale-105">
                    <img src={platformLogos.CodeChef} alt="CC" className="w-5 h-5 object-contain" />
                    <span className="text-xs font-bold text-gray-800">{coder.scores.codechef}</span>
                </div>
            )}
            {coder.scores.github > 0 && (
                 <div className="flex items-center space-x-2 bg-white/50 px-3 py-1.5 rounded-xl border border-white/20 shadow-sm transition-transform hover:scale-105">
                    <img src={platformLogos.GitHub} alt="GH" className="w-5 h-5 object-contain opacity-80" />
                    <span className="text-xs font-bold text-gray-800">{coder.scores.github}</span>
                </div>
            )}
        </div>

        {/* Footer */}
        <div className="mt-auto pt-3 border-t border-black/5 flex justify-between items-center relative z-10">
             <div className="flex items-center space-x-2 text-gray-700">
                {getRankIcon(coder.rank)}
                <span className="text-xs font-bold uppercase tracking-widest text-gray-800/70">Total Score</span>
             </div>
             <span className="font-black text-2xl text-gray-900">
                {animate ? <AnimatedNumber value={coder.totalScore} /> : 0}
            </span>
        </div>
    </div>
);

// --- RESPONSE NORMALIZATION ---
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const asArray = (v) => (Array.isArray(v) ? v : []);
const toText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

// Afternoon (AN) periods may come as "02:00" meaning 14:00
const toMinutes = (value, session) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(toText(value));
    if (!m) return null;
    const minutes = Number(m[1]) * 60 + Number(m[2]);
    return toText(session).toUpperCase() === 'AN' && minutes < 12 * 60 ? minutes + 12 * 60 : minutes;
};

// todayClasses[] and nextSession share one shape: { startTime, endTime, session, subject, roomNo, sem, sector, batch }
const normalizeClass = (c) => ({
    startTime: toText(c.startTime),
    endTime: toText(c.endTime),
    startMin: toMinutes(c.startTime, c.session),
    session: toText(c.session),
    subject: toText(c.subject) || 'Class',
    roomNo: toText(c.roomNo) || 'N/A',
    sem: toText(c.sem),
    sector: toText(c.sector),
    batch: toText(c.batch),
    status: toText(c.status)
});

const formatRange = (c) => `${c.startTime || '--:--'}${c.endTime ? ` - ${c.endTime}` : ''}`;

const statusStyle = (status) => {
    const s = status.toLowerCase();
    if (s === 'ongoing') return 'bg-green-500/15 text-green-300 border-green-500/30';
    if (s === 'upcoming') return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
    return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
};

// Sector chip + "SEM · BATCH" chip: the sector is always shown next to the batch
const ContextChips = ({ c }) => (
    <div className="flex flex-wrap gap-2" title={formatContext(c)}>
        {c.sector && (
            <span className="text-xs bg-indigo-500/20 text-indigo-200 px-2 py-0.5 rounded-full border border-indigo-400/30 font-black tracking-widest uppercase">
                {sectorLabelOf(c.sector)}
            </span>
        )}
        {(c.batch || c.sem) && (
            <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full border border-purple-500/30 font-bold">
                {[c.sem, c.batch].filter(Boolean).join(' · ')}
            </span>
        )}
    </div>
);

const sectorLabelOf = (sector) => formatSectorLabel(sector);

// --- FACULTY DASHBOARD COMPONENT ---
const FacultyDashboard = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [animate, setAnimate] = useState(false);
    const [error, setError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        if (!user) {
            navigate('/');
            return;
        }

        const fetchDashboardData = async () => {
            try {
                setError(null);
                const response = await fetch(`${backendUrl}/api/faculty/get-dashboard-data`, {
                    method: "GET",
                    credentials: "include"
                });

                let body = null;
                try { body = await response.json(); } catch { /* non-JSON body */ }

                if (response.status === 401 || response.status === 403) {
                    logout();
                    return;
                }

                if (!response.ok) {
                    const message = [body?.error, body?.message].find((m) => typeof m === 'string' && m.trim());
                    if (message && /re-?login/i.test(message)) { logout(); return; }
                    setError(message || `Couldn't load your dashboard (status ${response.status}).`);
                    setLoading(false);
                    return;
                }

                if (!isPlainObject(body)) {
                    console.error('Faculty dashboard: unexpected response shape');
                    setError("Received an unexpected response from the server.");
                    setLoading(false);
                    return;
                }

                setDashboardData({
                    classes: asArray(body.todayClasses).filter(isPlainObject).map(normalizeClass),
                    next: isPlainObject(body.nextSession) ? normalizeClass(body.nextSession) : null,
                    topCoders: asArray(body.topCoders).filter(isPlainObject)
                });

                setTimeout(() => {
                    setLoading(false);
                    setAnimate(true);
                }, 800); // Slight delay to show off the loader animation

            } catch (err) {
                console.error("Dashboard fetch error:", err);
                setError("Couldn't load your dashboard. Check your connection and try again.");
                setLoading(false); 
            }
        };

        setLoading(true);
        fetchDashboardData();
    }, [user, navigate, logout, reloadKey]);

    // Sectors come from faculty.batches plus whatever sectors today's data mentions
    const sectorAssignments = useMemo(
        () => [...(dashboardData?.classes ?? []), ...(dashboardData?.next ? [dashboardData.next] : [])],
        [dashboardData]
    );
    const { activeSector, activeKey, navVisible } = useFacultySectors(sectorAssignments);

    const getTopCoders = useMemo(() => {
        return (dashboardData?.topCoders ?? []).map((student, index) => ({
            rank: index + 1,
            name: toText(student.rollno) || '-', 
            totalScore: Number(student.totalScore) || 0,
            scores: {
                gfg: Number(student.scores?.gfg) || 0,
                leetcode: Number(student.scores?.leetcode) || 0,
                codechef: Number(student.scores?.codechef) || 0,
                github: Number(student.scores?.github) || 0
            }
        }));
    }, [dashboardData]);

    // Only the selected sector's classes; sectors are never mixed
    const todaysSchedule = useMemo(() => {
        const classes = (dashboardData?.classes ?? [])
            .filter((cls) => !activeKey || sectorKey(cls.sector) === activeKey)
            .map((cls) => ({ ...cls, icon: getCourseIcon(cls.subject) }));
        return classes.sort((a, b) => (a.startMin ?? Infinity) - (b.startMin ?? Infinity));
    }, [dashboardData, activeKey]);

    // nextSession is a single session; it is shown only when it belongs to the selected sector
    const nextSession = useMemo(() => {
        const next = dashboardData?.next;
        if (!next) return null;
        return !activeKey || sectorKey(next.sector) === activeKey ? next : null;
    }, [dashboardData, activeKey]);

    if (!user) return null;

    // Use Custom Loader Here
    if (loading) {
        return <Loader />;
    }

    if (error && !dashboardData) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#F0F2F5] to-[#E5E7EB] p-4">
                <div className="bg-white p-8 rounded-2xl shadow-xl text-center max-w-md">
                    <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
                    <p className="text-gray-600 mb-6">{error}</p>
                    <button onClick={() => setReloadKey((k) => k + 1)} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium">
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={`min-h-screen text-gray-800 font-sans bg-gradient-to-br from-[#F0F2F5] to-[#E5E7EB] overflow-x-hidden ${navVisible ? 'pb-24' : ''}`}>
            
            {/* Header Section */}
            <div className="bg-gradient-to-br from-[#071225] via-[#0A1B3A] to-[#071225] w-full rounded-b-[3rem] relative overflow-hidden pb-8">
                <div className="absolute inset-0 overflow-hidden">
                    <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500 rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-pulse"></div>
                    <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500 rounded-full mix-blend-multiply filter blur-xl opacity-10 animate-pulse animation-delay-2000"></div>
                </div>
                <div className="px-4 sm:px-6 lg:px-8 relative z-10">
                    <Header animate={animate} />
                    
                    <div className="space-y-8 mt-6">
                        
                        {/* Today's Schedule */}
                        <div className={`transform transition-all duration-1000 delay-300 ${animate ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
                            <h2 className="text-xl font-bold text-white mb-4 flex flex-wrap items-center gap-3"><span className="flex items-center"><Calendar className="w-5 h-5 mr-3" />Today's Schedule</span>
                                {activeSector && (
                                    <span className="px-3 py-1 rounded-full bg-gradient-to-r from-indigo-500/25 to-violet-500/20 border border-indigo-300/30 text-white text-xs font-black tracking-[0.2em]">{activeSector.label}</span>
                                )}
                            </h2>

                            {/* Next session (status comes from the backend) */}
                            <div className="mb-6">
                                {nextSession ? (
                                    <div className="bg-white/5 backdrop-blur-xl rounded-xl p-5 shadow-2xl border border-indigo-400/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2 mb-2">
                                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">Next Session</span>
                                                {nextSession.status && (
                                                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${statusStyle(nextSession.status)}`}>{nextSession.status}</span>
                                                )}
                                            </div>
                                            <p className="font-bold text-lg text-white break-words">{nextSession.subject}</p>
                                            <div className="mt-2"><ContextChips c={nextSession} /></div>
                                        </div>
                                        <div className="flex items-center gap-3 flex-shrink-0">
                                            <div className="flex items-center gap-2 bg-black/20 px-3 py-1.5 rounded-md">
                                                <Clock className="w-4 h-4 text-blue-400" />
                                                <span className="text-sm font-mono text-gray-200">{formatRange(nextSession)}</span>
                                            </div>
                                            <span className="text-xs font-bold text-gray-300 bg-black/20 px-3 py-1.5 rounded-md">Room {nextSession.roomNo}</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-sm text-gray-400 bg-white/5 backdrop-blur-xl rounded-xl px-5 py-4 border border-white/10 border-dashed">
                                        {activeSector ? `No upcoming session in ${activeSector.label}.` : 'No upcoming session.'}
                                    </div>
                                )}
                            </div>
                            
                            {todaysSchedule.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {todaysSchedule.map((classInfo, idx) => (
                                        <div key={`${classInfo.sector}-${classInfo.batch}-${classInfo.startTime}-${idx}`} className="bg-white/5 backdrop-blur-xl rounded-xl p-5 shadow-2xl border border-white/10 cursor-pointer transform transition-all duration-300 hover:shadow-lg hover:bg-black/30 hover:-translate-y-1">
                                            <div className="flex items-start justify-between mb-3">
                                                <div>
                                                    <p className="font-bold text-base mb-1 text-white truncate max-w-[180px]" title={classInfo.subject}>
                                                        {classInfo.subject}
                                                    </p>
                                                    <ContextChips c={classInfo} />
                                                </div>
                                                <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center shadow-lg flex-shrink-0 border border-white/5">
                                                    {classInfo.icon}
                                                </div>
                                            </div>
                                            <div className="text-sm text-gray-300 space-y-2 mt-4 pt-3 border-t border-white/10 flex justify-between items-center">
                                                <div className="flex items-center gap-2 bg-black/20 px-2 py-1 rounded-md">
                                                    <Clock className="w-3.5 h-3.5 text-blue-400" />
                                                    <span className="text-xs font-mono">{formatRange(classInfo)}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                                                    <span className="text-xs font-bold">{classInfo.room}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center text-gray-400 bg-white/5 backdrop-blur-xl rounded-2xl p-10 shadow-lg border border-white/10 border-dashed">
                                    <Clock className="w-10 h-10 mb-2 opacity-50" />
                                    <p>{activeSector ? `No classes scheduled for ${activeSector.label} today.` : 'No classes scheduled for today.'}</p>
                                </div>
                            )}
                        </div>

                        {/* Quick Options */}
                        <div className={`transform transition-all duration-1000 delay-500 ${animate ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
                            <h2 className="text-xl font-bold text-white mb-4">Quick Options</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                                <div onClick={() => navigate('/faculty/action')} className="bg-gradient-to-br from-blue-100 via-blue-50 to-purple-50 rounded-2xl p-5 text-gray-800 shadow-lg transition-all hover:-translate-y-1 hover:scale-105 flex flex-col border border-white/20 relative cursor-pointer overflow-hidden group">
                                    <div className="flex items-start justify-between mb-3">
                                        <h3 className="font-bold text-sm leading-tight pr-2">Post Attendance</h3>
                                        <div className="w-9 h-9 bg-white/30 rounded-xl flex items-center justify-center shadow-lg backdrop-blur-sm transform group-hover:rotate-12 transition-transform duration-300 flex-shrink-0"><ClipboardCheck className="w-5 h-5 text-blue-600" /></div>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-auto">Mark student attendance for classes.</p>
                                </div>
                                <div onClick={() => navigate('/batch-report')} className="bg-gradient-to-br from-green-100 via-green-50 to-teal-50 rounded-2xl p-5 text-gray-800 shadow-lg transition-all hover:-translate-y-1 hover:scale-105 flex flex-col border border-white/20 relative cursor-pointer overflow-hidden group">
                                    <div className="flex items-start justify-between mb-3">
                                        <h3 className="font-bold text-sm leading-tight pr-2">Download Reports</h3>
                                        <div className="w-9 h-9 bg-white/30 rounded-xl flex items-center justify-center shadow-lg backdrop-blur-sm transform group-hover:rotate-12 transition-transform duration-300 flex-shrink-0"><Download className="w-5 h-5 text-green-600" /></div>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-auto">Download performance reports.</p>
                                </div>
                                <div onClick={() => navigate('/faculty/update-student')} className="bg-gradient-to-br from-purple-100 via-purple-50 to-indigo-50 rounded-2xl p-5 text-gray-800 shadow-lg transition-all hover:-translate-y-1 hover:scale-105 flex flex-col border border-white/20 relative cursor-pointer overflow-hidden group">
                                    <div className="flex items-start justify-between mb-3">
                                        <h3 className="font-bold text-sm leading-tight pr-2">Update Student</h3>
                                        <div className="w-9 h-9 bg-white/30 rounded-xl flex items-center justify-center shadow-lg backdrop-blur-sm transform group-hover:rotate-12 transition-transform duration-300 flex-shrink-0"><UserCog className="w-5 h-5 text-purple-600" /></div>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-auto">Modify student details or scores.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content: Leaderboard (only when the backend returns topCoders) */}
            {getTopCoders.length > 0 && (
            <main className="px-4 sm:px-6 lg:px-8 py-8 relative z-10">
                <div className={`transform transition-all duration-1000 delay-700 ${animate ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
                    <div className="bg-white/80 backdrop-blur-sm rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/50 h-full relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-br from-yellow-50/50 via-transparent to-purple-50/50"></div>
                        <div className="absolute -top-20 -right-20 w-40 h-40 bg-gradient-to-br from-yellow-400/20 to-orange-400/20 rounded-full blur-3xl"></div>
                        <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-3xl"></div>
                        
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 sm:mb-10 relative z-10 gap-4">
                            <h2 className="text-2xl sm:text-3xl font-bold text-[#071225] flex items-center">
                                <Trophy className="w-7 h-7 sm:w-8 sm-h-8 mr-3 text-yellow-600" />
                                Top Coders
                            </h2>
                            <div className="text-sm text-gray-600 bg-gradient-to-r from-gray-100 to-gray-200 px-4 py-2 rounded-full shadow-lg font-semibold flex-shrink-0 border border-gray-200">
                                🏆 Leaderboard
                            </div>
                        </div>

                        {getTopCoders.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
                                {getTopCoders.map((coder, index) => (
                                    <TopCoderCard key={index} coder={coder} index={index} animate={animate} />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 flex flex-col items-center justify-center text-gray-500">
                                <Trophy className="w-12 h-12 text-gray-300 mb-2" />
                                <p className="text-lg">No coding data available for the leaderboard.</p>
                            </div>
                        )}
                    </div>
                </div>
            </main>
            )}
        </div>
    );
};

export default FacultyDashboard;

