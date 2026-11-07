import { api, getStoredUser } from './client';
import { getBookingWindow, maxDaysAhead } from '../utils/schedule';

// { "2026-11-06": ["09:00", "12:00"], ... }  start times already taken for one facility
export async function getBookedSlots(facilityId) {
  const { from, to } = getBookingWindow(maxDaysAhead(getStoredUser()?.role));
  return api.get(`/availability?facility=${encodeURIComponent(facilityId)}&from=${from}&to=${to}`);
}