import { toFacility } from './adapters';

export async function getFacilities(campus = '', lang = 'en') {
    const res = await window.TripleG1D_API.getFacilities(campus, lang);
    const data = Array.isArray(res) ? res : (res?.data ?? []);
    return data.map(toFacility);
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

// Fee shown on the booking page BEFORE reserving. The backend recalculates the real
// price (including penalties and discounts) when you hold the slot.
export function priceFor(facility, role, startTime) {
    const base =
        role === 'EXTERNAL_GUEST' ? facility.guestPrice : role === 'STAFF' ? facility.staffPrice : facility.studentPrice;
    const peak = startTime && parseInt(startTime, 10) >= 17 ? facility.peakSurcharge : 0;
    return base + peak;
}
