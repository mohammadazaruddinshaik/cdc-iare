import React, { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useFacultySectorState } from '../hooks/useFacultySectors';

// Persistent bottom sector bar for faculty: one tab per sector the faculty works in.
// Renders only while a faculty page that uses sectors is mounted and 2+ sectors exist.
const FacultySectorNav = () => {
    const { user } = useAuth();
    const state = useFacultySectorState();
    const activeRef = useRef(null);

    const sectors = state?.sectors ?? [];
    const activeKey = (sectors.find((s) => s.key === state?.selectedKey) || sectors[0])?.key;

    useEffect(() => {
        activeRef.current?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }, [activeKey]);

    if (!user || user.role !== 'faculty' || state?.registered === null || sectors.length < 2) return null;

    return (
        <nav
            aria-label="Faculty sector"
            className="fixed bottom-0 inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
            <div
                role="tablist"
                className="pointer-events-auto flex gap-1 p-1.5 w-full max-w-md md:w-auto md:max-w-[90vw] overflow-x-auto no-scrollbar rounded-[1.75rem] bg-[#0B1224]/90 backdrop-blur-xl border border-white/10 shadow-[0_-8px_30px_rgba(2,6,23,0.45)]"
            >
                {sectors.map((s) => {
                    const isActive = s.key === activeKey;
                    const batchText = s.batches.slice(0, 2).join(' · ') + (s.batches.length > 2 ? ` +${s.batches.length - 2}` : '');
                    return (
                        <button
                            key={s.key}
                            ref={isActive ? activeRef : null}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => state.setSelectedKey(s.key)}
                            className={`relative flex-auto shrink-0 md:flex-none md:min-w-[110px] min-w-[84px] px-4 py-2 rounded-[1.25rem] flex flex-col items-center justify-center gap-0.5 transition-all duration-300 active:scale-95 ${
                                isActive
                                    ? 'bg-gradient-to-b from-indigo-500/30 to-violet-600/10 text-white ring-1 ring-indigo-300/30 shadow-lg shadow-indigo-500/10'
                                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <span className={`absolute top-0.5 h-0.5 rounded-full bg-indigo-300 transition-all duration-300 ${isActive ? 'w-6 opacity-100' : 'w-0 opacity-0'}`} />
                            <span className="text-xs font-black tracking-widest whitespace-nowrap">{s.label}</span>
                            {batchText && (
                                <span className={`text-[10px] font-semibold whitespace-nowrap ${isActive ? 'text-indigo-200/80' : 'text-slate-500'}`}>{batchText}</span>
                            )}
                        </button>
                    );
                })}
            </div>
        </nav>
    );
};

export default FacultySectorNav;
