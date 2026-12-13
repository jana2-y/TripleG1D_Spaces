import { toFacility } from './adapters';

export async function getFacilities(campus = '', lang = 'en', subCategory = '') {
    const res = await window.TripleG1D_API.getFacilities(campus, lang, subCategory);
    const data = Array.isArray(res) ? res : (res?.data ?? []);
    return data.map(toFacility);
}

export async function getFacilitySubcategories() {
    if (typeof window.TripleG1D_API?.getFacilitySubcategories === 'function') {
        const res = await window.TripleG1D_API.getFacilitySubcategories();
        return res?.data ?? res?.subcategories ?? res ?? {};
    }
    return {};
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

// Fee shown on the booking page BEFORE reserving. Matches the backend's 1-slot vs explicit 2-slot rule.
export function priceFor(facility, role, _startTime, slotCount = 1) {
    if (!facility) return 0;
    if (facility.isFree || String(facility.category || '').toLowerCase() === 'print') return 0;

    const isExternal = role === 'EXTERNAL_GUEST';
    const isStaff = role === 'STAFF';

    const oneSlot = isExternal
        ? Number(facility.guestPrice ?? facility.externalPrice ?? 0)
        : isStaff && Number(facility.staffPrice ?? 0) > 0
            ? Number(facility.staffPrice)
            : Number(facility.studentPrice ?? facility.staffPrice ?? 0);

    if (Number(slotCount) >= 2) {
        const twoSlot = isExternal
            ? Number(facility.twoSlotGuestPrice ?? facility.twoSlotExternalPrice ?? 0)
            : isStaff && Number(facility.twoSlotStaffPrice ?? 0) > 0
                ? Number(facility.twoSlotStaffPrice)
                : Number(facility.twoSlotStudentPrice ?? facility.twoSlotStaffPrice ?? 0);
        return twoSlot > 0 ? twoSlot : oneSlot * Number(slotCount);
    }

    return oneSlot;
}