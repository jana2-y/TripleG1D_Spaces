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

<<<<<<< HEAD
export async function enrollInProgram(programId, paymentMethod = null) {
    return await window.TripleG1D_API.enrollProgram(programId, paymentMethod);
=======
export async function enrollInProgram(programId, paymentMethod = null, discountCode = null) {
    return await window.TripleG1D_API.enrollProgram(programId, paymentMethod, discountCode);
>>>>>>> 2c3c4db2bbcf04566bceb822b17a5a43f2e3354c
}

export async function unenrollFromProgram(programId) {
    return await window.TripleG1D_API.unenrollProgram(programId);
}

// Students enrolled in one of the coach's programs.
// Tries the method names a backend wrapper would most likely use.
export async function getProgramStudents(programId) {
    const api = window.TripleG1D_API;
    const call = api.getProgramStudents ?? api.getProgramEnrollments ?? api.getEnrolledStudents;

    if (!call) {
        throw new Error('The backend has no "students of a program" method yet. Add getProgramStudents to TripleG1D_API.');
    }

    const res = await call.call(api, programId);
    const list = Array.isArray(res) ? res : (res?.data ?? []);

    // accept different field names and nested user objects
    return list.map((s, i) => {
        const u = s.student ?? s.user ?? s;
        return {
            id: u.id ?? s.id ?? i,
            fullName: u.fullName ?? u.name ?? '',
            phone: u.phone ?? u.phoneNumber ?? u.mobile ?? '',
            email: u.email ?? '',
        };
    });
}