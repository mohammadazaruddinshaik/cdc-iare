import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FacultySectorContext } from './facultySectorState';
import { useAuth } from './AuthContext';
import { parseFacultyBatches } from '../utils/facultyBatches';
import { sectorKey, formatSectorLabel } from '../utils/contextLabel';

const API_URL = import.meta.env.VITE_BASE_URL;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

// Case-insensitive dedupe of [{ sector, batch }] into [{ key, label, batches[] }], keeping first-seen order.
const mergeSectors = (...lists) => {
    const bySector = new Map();
    lists.forEach((list) => {
        (Array.isArray(list) ? list : []).filter(isPlainObject).forEach((a) => {
            const key = sectorKey(a.sector);
            if (!key) return;
            if (!bySector.has(key)) bySector.set(key, { key, label: formatSectorLabel(a.sector), batches: [] });
            const batch = asText(a.batch);
            const entry = bySector.get(key);
            if (batch && !entry.batches.includes(batch)) entry.batches.push(batch);
        });
    });
    return [...bySector.values()];
};

/**
 * Faculty sector state + the faculty profile (single GET /api/faculty/get-profile-data shared by the nav and the
 * Profile page). Sectors come primarily from faculty.batches and are reconciled with whatever the active page
 * registers (dashboard classes, timetables).
 */
export const FacultySectorProvider = ({ children }) => {
    const { user, logout } = useAuth();
    const isFaculty = user?.role === 'faculty';

    const [selectedKey, setSelectedKey] = useState(null);
    const [registered, setRegistered] = useState(null); // null = current page does not show the sector bar
    const [profile, setProfile] = useState({ status: 'idle', faculty: null, error: null });
    const [reloadTick, setReloadTick] = useState(0);

    const logoutRef = useRef(logout);
    useEffect(() => { logoutRef.current = logout; });

    useEffect(() => {
        if (!isFaculty) {
            setProfile({ status: 'idle', faculty: null, error: null });
            setSelectedKey(null);
            return undefined;
        }

        let cancelled = false;
        setProfile((prev) => ({ ...prev, status: 'loading', error: null }));

        const load = async () => {
            try {
                const response = await fetch(`${API_URL}/api/faculty/get-profile-data`, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include'
                });
                let body = null;
                try { body = await response.json(); } catch { /* non-JSON body */ }
                if (cancelled) return;

                if (response.status === 401 || response.status === 403) { logoutRef.current(); return; }

                if (!response.ok) {
                    const message = [body?.error, body?.message].find((m) => typeof m === 'string' && m.trim());
                    if (message && /re-?login/i.test(message)) { logoutRef.current(); return; }
                    setProfile({ status: 'error', faculty: null, error: message || `Couldn't load your profile (status ${response.status}).` });
                    return;
                }

                if (!isPlainObject(body) || !isPlainObject(body.faculty)) {
                    console.error('Faculty profile: unexpected response shape');
                    setProfile({ status: 'error', faculty: null, error: 'Received an unexpected response from the server.' });
                    return;
                }
                setProfile({ status: 'ready', faculty: body.faculty, error: null });
            } catch (err) {
                console.error('Faculty profile fetch error:', err);
                if (!cancelled) setProfile({ status: 'error', faculty: null, error: "Couldn't load your profile. Check your connection and try again." });
            }
        };
        load();

        return () => { cancelled = true; };
    }, [isFaculty, reloadTick]);

    const reloadProfile = useCallback(() => setReloadTick((t) => t + 1), []);

    const batchStructure = useMemo(() => parseFacultyBatches(profile.faculty?.batches), [profile.faculty]);
    const sectors = useMemo(() => mergeSectors(batchStructure.assignments, registered), [batchStructure, registered]);

    const value = useMemo(
        () => ({ selectedKey, setSelectedKey, registered, setRegistered, profile, reloadProfile, batchStructure, sectors }),
        [selectedKey, registered, profile, reloadProfile, batchStructure, sectors]
    );

    return <FacultySectorContext.Provider value={value}>{children}</FacultySectorContext.Provider>;
};
