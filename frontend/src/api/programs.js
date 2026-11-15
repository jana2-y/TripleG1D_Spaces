// Connects Coach & Student Training Program pages to the backend via window.TripleG1D_API

export async function getAllPrograms(filters = {}) {
    const res = await window.TripleG1D_API.getPrograms(filters);
    return Array.isArray(res) ? res : (res?.data ?? []);
}

export async function getMyPrograms() {
    const res = await window.TripleG1D_API.getCoachPrograms();
    return Array.isArray(res) ? res : (res?.data ?? []);
}

export async function getEnrolledPrograms() {
    const res = await window.TripleG1D_API.getEnrolledPrograms();
    return Array.isArray(res) ? res : (res?.data ?? []);
}

export async function createProgram(data) {
    const res = await window.TripleG1D_API.createProgram(data);
    return res?.data ?? res;
}

export async function deleteProgram(programId) {
    return await window.TripleG1D_API.deleteProgram(programId);
}

export async function enrollInProgram(programId, paymentMethod = null) {
    return await window.TripleG1D_API.enrollProgram(programId, paymentMethod);
}

export async function unenrollFromProgram(programId) {
    return await window.TripleG1D_API.unenrollProgram(programId);
}
