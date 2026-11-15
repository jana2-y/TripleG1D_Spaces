// A booking is in exactly one of three states.
//   cancelled -> the user (or admin) cancelled it
//   active    -> confirmed and not finished yet
//   finished  -> confirmed, but its end time has passed
export function getBookingState(booking, now = Date.now()) {
    if (booking.status === 'cancelled') return 'cancelled';
    return new Date(booking.endsAt).getTime() > now ? 'active' : 'finished';
}