// Converts backend rows into the shapes your components already use,
// so the components don't need to change.

const CAMPUS_LABELS = { GIU: 'GIU', GUC: 'GUC', BERLIN: 'GIU Berlin' };
export const campusLabel = (campus) => CAMPUS_LABELS[campus] ?? campus;

const PAYMENT_LABELS = {
    UNIVERSITY_CREDIT: 'Wallet (University Credit)',
    WALLET: 'Wallet (University Credit)',
    CARD: 'Visa Card',
    VISA: 'Visa Card',
    PAYMOB: 'Visa Card',
    PAYMOB_CARD: 'Visa Card',
    STRIPE: 'Visa Card',
    MOBILE_WALLET: 'Mobile Wallet',
    CASH: 'Cash (Pay at Venue)',
    FREE_VISIT: 'Free Visit',
};

// "2026-11-06T00:00:00.000Z" + "14:00"  ->  ISO string of that local date & time
const at = (date, time) => new Date(`${String(date).slice(0, 10)}T${time}:00`).toISOString();

export function toBooking(b) {
    const { schedule, facility, transaction } = b;
    const isFree =
        Boolean(facility?.isFree) ||
        transaction?.paymentMethod === 'FREE_VISIT' ||
        (transaction && Number(transaction.amount) === 0);
    const amount = transaction ? Number(transaction.amount) : (isFree ? 0 : null);
    return {
        id: b.id,
        // the UI only knows 'confirmed' | 'cancelled'; "finished" is worked out from endsAt
        status: ['CANCELLED', 'EXPIRED'].includes(b.status) ? 'cancelled' : 'confirmed',
        rawStatus: b.status,
        startsAt: at(schedule.date, schedule.startTime),
        endsAt: at(schedule.date, schedule.endTime),
        title: facility.name,
        venue: facility.name,
        place: campusLabel(facility.campus),
        category: String(facility.category).toUpperCase(),
        description: facility.rules ?? undefined,
        price: amount,
        priceNote: isFree ? 'Free Visit Reservation' : undefined,
        paymentMethod: transaction
            ? (PAYMENT_LABELS[transaction.paymentMethod] ?? transaction.paymentMethod)
            : (isFree ? 'Free Visit' : null),
        facilityId: b.facilityId,
        scheduleId: b.scheduleId,
        qrCodeHash: b.qrCodeHash ?? null,
    };
}

export function toFacility(f) {
    const photo = f.imageUrl || f.image || f.photo || null;
    const campusCode = f.campus;
    return {
        id: f.id,                                   // integer, this is what the backend expects
        name: f.name,
        label: f.name,
        where: campusLabel(campusCode),
        university: campusLabel(campusCode),
        campus: campusCode,
        currency: f.currency || (campusCode === 'BERLIN' || campusCode === 'ULM' ? 'EUR' : 'EGP'),
        isFree: Boolean(f.isFree),
        category: f.category,
        subCategory: f.subCategory ?? f.subcategory ?? null,
        sportType: f.sportType || f.category || 'General',
        location: f.location || campusLabel(campusCode),
        building: f.building ?? null,                 // used by the building > floor choice on the booking page
        floor: f.floor ?? null,
        room: f.room ?? null,
        capacity: Number(f.capacity ?? 20),
        description: f.description || f.announcement || '',
        image: photo,
        imageUrl: photo,
        venueState: f.venueState,
        isOpen: f.venueState === 'OPEN',
        rules: f.rules,
        announcement: f.announcement,
        studentPrice: Number(f.studentPrice),
        staffPrice: Number(f.staffPrice),
        guestPrice: Number(f.guestPrice),
        externalPrice: Number(f.externalPrice ?? f.guestPrice),
        twoSlotStudentPrice: Number(f.twoSlotStudentPrice ?? 0),
        twoSlotStaffPrice: Number(f.twoSlotStaffPrice ?? f.twoSlotStudentPrice ?? 0),
        twoSlotGuestPrice: Number(f.twoSlotGuestPrice ?? f.twoSlotExternalPrice ?? 0),
        twoSlotExternalPrice: Number(f.twoSlotExternalPrice ?? f.twoSlotGuestPrice ?? 0),
        peakSurcharge: Number(f.peakSurcharge ?? 0),
        hoursPlayed: Number(f.hoursPlayed ?? 0),
        maintenanceLimit: Number(f.maintenanceLimit ?? 50),
    };
}

export function toUser(u) {
    if (!u) return null;
    const fullName = u.fullName || u.name || 'Member';
    return {
        ...u,
        fullName,
        name: fullName.split(' ')[0],               // "Hello Jana"
        universityCredit: Number(u.universityCredit ?? 0),
        penaltyFee: Number(u.penaltyFee ?? 0),
        cancellationCount: Number(u.cancellationCount ?? 0),
        bannedUntil: u.bannedUntil ?? null,
        bonusPoints: Number(u.bonusPoints ?? 0),
        enrolledPrograms: u.enrolledPrograms ?? 0,
        hasUnreadNotifications: Boolean(u.hasUnreadNotifications),
    };
}