import { getStoredUser } from './client';
import { toUser } from './adapters';

// returns the logged-in user: { name, fullName, role, universityCredit, hasUnreadNotifications, ... }
export async function getCurrentUser() {
  const user = window.TripleG1D_API ? window.TripleG1D_API.getCurrentUser() : getStoredUser();
  if (!user) {
    throw new Error('Please sign in to view your account.');
  }
  return toUser(user);
}
