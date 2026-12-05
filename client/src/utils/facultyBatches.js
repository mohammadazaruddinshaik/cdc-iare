import { sectorKey, formatSectorLabel } from './contextLabel';

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

/**
 * faculty.batches is nested: { "<sem>": { "<sector>": ["<batch>", ...] } }.
 * Returns the hierarchy for display plus a flat [{ sem, sector, batch }] list for sector discovery.
 *   tree: [{ sem, sectors: [{ sector, key, label, batches[] }] }]
 */
export const parseFacultyBatches = (batches) => {
    const tree = [];
    const assignments = [];
    if (!isPlainObject(batches)) return { tree, assignments };

    Object.entries(batches).forEach(([semRaw, sectorsObj]) => {
        const sem = text(semRaw);
        if (!isPlainObject(sectorsObj)) return;
        const sectors = [];
        Object.entries(sectorsObj).forEach(([sectorRaw, list]) => {
            const key = sectorKey(sectorRaw);
            if (!key) return;
            const unique = [...new Set((Array.isArray(list) ? list : []).map(text).filter(Boolean))];
            sectors.push({ sector: text(sectorRaw), key, label: formatSectorLabel(sectorRaw), batches: unique });
            if (unique.length === 0) assignments.push({ sem, sector: text(sectorRaw), batch: '' });
            unique.forEach((batch) => assignments.push({ sem, sector: text(sectorRaw), batch }));
        });
        if (sectors.length > 0) tree.push({ sem, sectors });
    });

    return { tree, assignments };
};
