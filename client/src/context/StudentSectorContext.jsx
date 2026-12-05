import React, { useMemo, useState } from 'react';
import { StudentSectorContext } from './studentSectorState';

// Student-level selected sector, shared by Dashboard, Logs and Timetable so the choice survives navigation.
// Pages register the sectors found in their own response; the bottom nav renders whatever is registered.
export const StudentSectorProvider = ({ children }) => {
    const [selectedKey, setSelectedKey] = useState(null);
    const [sectors, setSectors] = useState([]);
    const value = useMemo(() => ({ selectedKey, setSelectedKey, sectors, setSectors }), [selectedKey, sectors]);
    return <StudentSectorContext.Provider value={value}>{children}</StudentSectorContext.Provider>;
};

