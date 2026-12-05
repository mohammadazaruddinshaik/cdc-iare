import React, { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useStudentSectorState } from '../hooks/useStudentSectors';

// Persistent bottom context bar for students: one tab per sector returned by the API.
// It renders only while a student page has registered 2+ sectors.
const StudentSectorNav = () => {
    const { user } = useAuth();
    const state = useStudentSectorState();
    const activeRef = useRef(null);

    const sectors = state?.sectors ?? [];
    const activeKey = (sectors.find((s) => s.key === state?.selectedKey) || sectors[0])?.key;

    useEffect(() => {
        activeRef.current?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }, [activeKey]);

    if (!user || user.role !== 'student' || sectors.length < 2) return null;

    return (
        <nav
            aria-label="Sector"
            className="fixed bottom-0 inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
            <div
                role="tablist"
                className="pointer-events-auto flex gap-1 p-1.5 w-full max-w-md md:w-auto md:max-w-[90vw] overflow-x-auto no-scrollbar rounded-[1.75rem] bg-[#0F172A]/90 backdrop-blur-xl border border-white/10 shadow-[0_-8px_30px_rgba(2,6,23,0.45)]"
            >
                {sectors.map((s) => {
                    const isActive = s.key === activeKey;
                    return (
                        <button
                            key={s.key}
                            ref={isActive ? activeRef : null}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => state.setSelectedKey(s.key)}
                            className={`relative flex-1 md:flex-none md:min-w-[110px] min-w-[84px] px-4 py-2 rounded-[1.25rem] flex flex-col items-center justify-center gap-0.5 transition-all duration-300 active:scale-95 ${
                                isActive
                                    ? 'bg-gradient-to-b from-blue-500/25 to-blue-600/10 text-white ring-1 ring-blue-400/30 shadow-lg shadow-blue-500/10'
                                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <span className={`absolute top-0.5 h-0.5 rounded-full bg-blue-400 transition-all duration-300 ${isActive ? 'w-6 opacity-100' : 'w-0 opacity-0'}`} />
                            <span className="text-xs font-black tracking-widest whitespace-nowrap">{s.label}</span>
                            {s.batch && (
                                <span className={`text-[10px] font-semibold whitespace-nowrap ${isActive ? 'text-blue-200/80' : 'text-slate-500'}`}>{s.batch}</span>
                            )}
                        </button>
                    );
                })}
            </div>
        </nav>
    );
};

export default StudentSectorNav;
