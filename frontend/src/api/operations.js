// Connects Facility Staff & Admin Operations dashboards to the backend via window.TripleG1D_API

export async function getOperationsAnalytics() {
    return await window.TripleG1D_API.getAnalytics();
}

export async function createStaffTask(taskData) {
    return await window.TripleG1D_API.createStaffTask(taskData);
}

export async function resolveStaffTask(taskId) {
    return await window.TripleG1D_API.resolveStaffTask(taskId);
}

export async function triggerEmergencySOS(facilityId, bookingId, description) {
    return await window.TripleG1D_API.triggerSOS(facilityId, bookingId, description);
}

export async function checkInBooking(bookingId, qrPayload = '') {
    return await window.TripleG1D_API.checkInQR(bookingId, qrPayload);
}

export async function updateVenueState(facilityId, venueState, announcement = '') {
    return await window.TripleG1D_API.updateVenueState(facilityId, venueState, announcement);
}

export async function createFacility(facilityData) {
    return await window.TripleG1D_API.createFacility(facilityData);
}

export async function updateFacility(facilityId, facilityData) {
    return await window.TripleG1D_API.updateFacility(facilityId, facilityData);
}

export async function deleteFacility(facilityId) {
    return await window.TripleG1D_API.deleteFacility(facilityId);
}

export async function blockTournament(data) {
    return await window.TripleG1D_API.blockTournament(data);
}

export async function getAllBookings() {
    const res = await window.TripleG1D_API.getAllBookings();
    return Array.isArray(res) ? res : (res?.data ?? []);
}

export async function getAllUsers() {
    const res = await window.TripleG1D_API.getAllUsers();
    return Array.isArray(res) ? res : (res?.data ?? []);
}

export async function updateUserAdmin(userId, data) {
    return await window.TripleG1D_API.updateUserAdmin(userId, data);
}
