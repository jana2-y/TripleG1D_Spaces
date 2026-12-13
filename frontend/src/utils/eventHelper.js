// Shared by the Events page and My Activities

// event or tournament (read from the backend field, whichever name it uses)
export const typeOf = (ev) => {
    const raw = String(ev.kind ?? ev.type ?? ev.eventType ?? ev.category ?? ev.categoryLabel ?? '').toUpperCase();
    return raw.includes('TOURNAMENT') ? 'TOURNAMENT' : 'EVENT';
};

// when the event finishes (its date + end time)
export const endOf = (ev) => {
    const [y, m, d] = String(ev.date).slice(0, 10).split('-').map(Number);
    const [h, min] = String(ev.endTime || '23:59').split(':').map(Number);
    return new Date(y, m - 1, d, h || 0, min || 0);
};

export const isExpired = (ev) => endOf(ev) < new Date();

export const campusOf = (ev) => {
    const c = String(ev.campus).toUpperCase();
    if (c.includes('BERLIN')) return 'BERLIN';
    if (c.includes('GUC')) return 'GUC';
    return 'GIU';
};