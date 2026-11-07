import { api } from './client';
import { toUser } from './adapters';

// returns the logged-in user: { name, role, universityCredit, hasUnreadNotifications, ... }
export async function getCurrentUser() {
  return toUser(await api.get('/auth/me'));
}