// Converts backend rows into the shapes your components already use,
// so the components don't need to change.

const CAMPUS_LABELS = { GIU: 'GIU', GUC: 'GUC', BERLIN: 'GIU Berlin' };
export const campusLabel = (campus) => CAMPUS_LABELS[campus] ?? campus;

const PAYMENT_LABELS = {
<<<<<<< HEAD
    UNIVERSITY_CREDIT: 'University Credit',
    PAYMOB: 'Card (Paymob)',
    PAYMOB_CARD: 'Card (Paymob)',
    STRIPE: 'Card (Stripe)',
    INSTAPAY: 'InstaPay',
=======
    UNIVERSITY_CREDIT: 'Wallet (University Credit)',
    WALLET: 'Wallet (University Credit)',
    CARD: 'Visa Card',
    VISA: 'Visa Card',
    PAYMOB: 'Visa Card',
    PAYMOB_CARD: 'Visa Card',
    STRIPE: 'Visa Card',
    CASH: 'Cash (Pay at Venue)',
>>>>>>> 2c3c4db2bbcf04566bceb822b17a5a43f2e3354c
};

// "2026-11-06T00:00:00.000Z" + "14:00"  ->  ISO string of that local date & time
const at = (date, time) => new Date(`${String(date).slice(0, 10)}T${time}:00`).toISOString();

export function toBooking(b) {
    const { schedule, facility, transaction } = b;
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
        price: transaction ? Number(transaction.amount) : null,
        paymentMethod: transaction ? (PAYMENT_LABELS[transaction.paymentMethod] ?? transaction.paymentMethod) : null,
        facilityId: b.facilityId,
        scheduleId: b.scheduleId,
        qrCodeHash: b.qrCodeHash ?? null,
    };
}

export function toFacility(f) {
    const photo = f.imageUrl || f.image || f.photo || null;
    return {
        id: f.id,                                   // integer, this is what the backend expects
        name: f.name,
        label: f.name,
        where: campusLabel(f.campus),
        university: campusLabel(f.campus),
        campus: f.campus,
        category: f.category,
        sportType: f.sportType || f.category || 'General',
        location: f.location || campusLabel(f.campus),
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
        peakSurcharge: Number(f.peakSurcharge ?? 50),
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