import { api } from './client';
import { toBooking } from './adapters';

// returns an ARRAY of bookings (active, finished and cancelled together)
export async function getBookings() {
  const { data } = await api.get('/bookings/my-bookings');
  return data.map(toBooking);
}

// Step 1: hold the slot for 5 minutes. Returns { data: booking, lockedUntil, pricing, paymentOptions }
export function holdSlot({ facilityId, date, start, end }) {
  return api.post('/bookings/hold', { facilityId, date, startTime: start, endTime: end });
}

// Step 2: pay for the held booking
export function checkout({ bookingId, paymentGateway }) {
  return api.post('/bookings/checkout', { bookingId, paymentGateway });
}

// Convenience: hold + pay in one go
export async function createBooking({ facility, date, start, end, paymentGateway }) {
  const held = await holdSlot({ facilityId: facility.id, date, start, end });
  return checkout({ bookingId: held.data.id, paymentGateway });
}

// returns the booking marked as cancelled, plus what the backend decided
export async function cancelBooking(booking) {
  const result = await api.delete(`/bookings/${booking.id}/cancel`);
  return { ...booking, status: 'cancelled', penaltyApplied: result.penaltyApplied, refundedAmount: result.refundedAmount };
}