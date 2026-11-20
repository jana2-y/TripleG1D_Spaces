// Connects Campus Events & Tournaments pages to the backend via window.TripleG1D_API

export async function getEvents(filters = {}) {
    const res = await window.TripleG1D_API.getEvents(filters);
    return Array.isArray(res) ? res : (res?.data ?? []);
}

export async function createEvent(data) {
    const res = await window.TripleG1D_API.createEvent(data);
    return res?.data ?? res;
}

export async function registerForEvent(eventId, teamName = '') {
    return await window.TripleG1D_API.registerEvent(eventId, teamName);
}

export async function unregisterFromEvent(eventId) {
    return await window.TripleG1D_API.unregisterEvent(eventId);
}

export async function deleteEvent(eventId) {
    return await window.TripleG1D_API.deleteEvent(eventId);
}
