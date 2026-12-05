// Shared "SEM · SECTOR · BATCH" context formatting. Sector is part of the identity of a batch:
// the same batch name can exist in different sectors, so it is always shown with its sector.
const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

export const formatSector = (sector) => text(sector).toUpperCase();

// e.g. { sem: 'III', sector: 'cdc', batch: 'A3' } -> "III · CDC · A3". Empty parts are skipped.
export const formatContext = ({ sem, sector, batch } = {}) =>
    [text(sem), formatSector(sector), text(batch)].filter(Boolean).join(' · ');

// Stable identity for a context, used for selection state and React keys.
export const contextKey = ({ sem, sector, batch } = {}) => `${text(sem)}|${text(sector)}|${text(batch)}`;

// --- Sector helpers (student sector navigation) ---

// Case-insensitive identity of a sector ("CDC", "cdc" and " cdc " are the same sector).
export const sectorKey = (sector) => text(sector).toLowerCase();

// Readable display label; never alters the stored value. "cdc" -> "CDC", "some_new_sector" -> "SOME NEW SECTOR".
export const formatSectorLabel = (sector) => text(sector).replace(/[_\-\s]+/g, ' ').trim().toUpperCase();
