import { api } from './client';
import { toFacility } from './adapters';

export async function getFacilities() {
    const { data } = await api.get('/public/facilities');
    return data.map(toFacility);
}

// Fee shown on the booking page BEFORE reserving. The backend recalculates the real
// price (including penalties and discounts) when you hold the slot.
export function priceFor(facility, role, startTime) {
    const base =
        role === 'EXTERNAL_GUEST' ? facility.guestPrice : role === 'STAFF' ? facility.staffPrice : facility.studentPrice;
    const peak = startTime && parseInt(startTime, 10) >= 17 ? facility.peakSurcharge : 0;
    return base + peak;
}