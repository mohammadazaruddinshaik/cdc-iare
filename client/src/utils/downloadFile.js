// Shared by the report pages: hands a downloaded Blob to the browser and releases the object URL afterwards.
export const saveBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// YYYY-MM-DD from the local calendar date (toISOString would use UTC and can be a day off near midnight).
export const toDateString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const todayString = () => toDateString(new Date());
export const firstOfMonthString = () => { const now = new Date(); return toDateString(new Date(now.getFullYear(), now.getMonth(), 1)); };
