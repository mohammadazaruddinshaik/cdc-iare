import { useContext, useEffect, useMemo } from 'react';
import { StudentSectorContext } from '../context/studentSectorState';
import { sectorKey, formatSectorLabel } from '../utils/contextLabel';

export const useStudentSectorState = () => useContext(StudentSectorContext);

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

/**
 * Register the sectors a student page can show and read the active one.
 * `assignments` must be memoized by the caller: [{ sector, batch }, ...] in display order.
 * Duplicate sectors (case-insensitive) collapse into one entry.
 */
export const useStudentSectors = (assignments) => {
    const ctx = useContext(StudentSectorContext);
    const setSectors = ctx?.setSectors;

    const sectors = useMemo(() => {
        const seen = new Set();
        const list = [];
        (Array.isArray(assignments) ? assignments : []).filter(isPlainObject).forEach((a) => {
            const key = sectorKey(a.sector);
            if (!key || seen.has(key)) return;
            seen.add(key);
            list.push({ key, label: formatSectorLabel(a.sector), batch: asText(a.batch) });
        });
        return list;
    }, [assignments]);

    useEffect(() => {
        if (!setSectors) return undefined;
        setSectors(sectors);
        return () => setSectors([]);
    }, [sectors, setSectors]);

    const selectedKey = ctx?.selectedKey ?? null;
    const activeSector = sectors.find((s) => s.key === selectedKey) || sectors[0] || null;

    return {
        sectors,
        activeSector,
        activeKey: activeSector?.key ?? null,
        hasSelection: selectedKey !== null,
        selectSector: ctx?.setSelectedKey ?? (() => {}),
        navVisible: sectors.length > 1
    };
};
