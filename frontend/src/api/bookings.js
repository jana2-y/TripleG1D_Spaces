import { toBooking } from './adapters';

// returns an ARRAY of real bookings (excludes unpaid PENDING_PAYMENT / EXPIRED ghost holds)
export async function getBookings() {
  const res = await window.TripleG1D_API.getMyBookings();
  const data = Array.isArray(res) ? res : (res?.data ?? []);
  return data
    .filter((b) => !['PENDING_PAYMENT', 'EXPIRED'].includes(b.status))
    .map(toBooking);
}

// Release an unpaid temporary hold immediately without penalty
export async function releaseHold(bookingId, options = {}) {
  if (!bookingId || !window.TripleG1D_API?.releaseHold) return null;
  return await window.TripleG1D_API.releaseHold(bookingId, options);
}

// Step 1: hold the slot for 5 minutes via TripleG1D_API.holdSlot(facilityId, scheduleId)
export async function holdSlot(facilityIdOrObj, scheduleId) {
  if (typeof facilityIdOrObj === 'object' && facilityIdOrObj !== null) {
    return await window.TripleG1D_API.holdSlot(facilityIdOrObj.facilityId, facilityIdOrObj.scheduleId);
  }
  return await window.TripleG1D_API.holdSlot(facilityIdOrObj, scheduleId);
}

// Step 2: pay for the held booking via TripleG1D_API.checkout({ facilityId, scheduleId, paymentMethod, mobileWalletPhone, discountCode })
export async function checkout({ facilityId, scheduleId, paymentMethod, mobileWalletPhone, discountCode, bookingId, paymentGateway }) {
  return await window.TripleG1D_API.checkout({
    facilityId,
    scheduleId,
    bookingId,
    paymentMethod: paymentMethod || paymentGateway,
    mobileWalletPhone: mobileWalletPhone || null,
    discountCode: discountCode || null,
  });
}

// Convenience: hold + pay in one go
export async function createBooking({ facilityId, scheduleId, paymentMethod, discountCode }) {
  const held = await holdSlot(facilityId, scheduleId);
  return await checkout({
    facilityId,
    scheduleId,
    bookingId: held?.data?.id,
    paymentMethod,
    discountCode,
  });
}

// Cancel booking via TripleG1D_API.cancelBooking(bookingId)
export async function cancelBooking(bookingOrId) {
  const bookingId = typeof bookingOrId === 'object' && bookingOrId !== null ? bookingOrId.id : bookingOrId;
  const result = await window.TripleG1D_API.cancelBooking(bookingId);
  if (typeof bookingOrId === 'object' && bookingOrId !== null) {
    return {
      ...bookingOrId,
      status: 'cancelled',
      message: result?.message,
    };
  }
  return result;
}

// Fetch signed QR ticket via TripleG1D_API.getTicketQR(bookingId)
export async function getTicketQR(bookingId) {
  return await window.TripleG1D_API.getTicketQR(bookingId);
}
