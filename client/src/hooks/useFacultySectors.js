import { useContext, useEffect } from 'react';
import { FacultySectorContext } from '../context/facultySectorState';

export const useFacultySectorState = () => useContext(FacultySectorContext);

/**
 * Faculty pages call this to read the active sector. `extraAssignments` ([{ sector, batch }], memoized by the
 * caller) are reconciled with the sectors from faculty.batches. `showNav: false` keeps the selection available
 * but hides the bottom bar on pages with no sector-specific content.
 */
export const useFacultySectors = (extraAssignments, { showNav = true } = {}) => {
    const ctx = useContext(FacultySectorContext);
    const setRegistered = ctx?.setRegistered;

    useEffect(() => {
        if (!setRegistered) return undefined;
        setRegistered(showNav ? (Array.isArray(extraAssignments) ? extraAssignments : []) : null);
        return () => setRegistered(null);
    }, [extraAssignments, showNav, setRegistered]);

    const sectors = ctx?.sectors ?? [];
    const activeSector = sectors.find((s) => s.key === ctx?.selectedKey) || sectors[0] || null;

    return {
        sectors,
        activeSector,
        activeKey: activeSector?.key ?? null,
        selectSector: ctx?.setSelectedKey ?? (() => {}),
        navVisible: showNav && sectors.length > 1
    };
};
