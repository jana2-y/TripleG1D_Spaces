// Points ledger per user. Earned points come from completed bookings;
// this file tracks what has been spent (redeemed or used to claim offers).
const KEY = 'tripleg1d_points';

export const POINTS_PER_EGP = 4; // 100 points = 25 EGP

const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
};

const blank = () => ({ spent: 0, bonus: 0, claims: [], redemptions: [] });

export const getLedger = (userKey) => ({ ...blank(), ...(read()[userKey] ?? {}) });

const write = (userKey, ledger) => {
    try {
        const all = read();
        all[userKey] = ledger;
        localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
        throw new Error('Could not save. Please try again.');
    }
};

const round2 = (n) => Math.round(n * 100) / 100;

const makeCode = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return 'TG-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
};

export function redeemPoints(userKey, points, available) {
    if (!Number.isInteger(points) || points <= 0) throw new Error('Enter a whole number of points.');
    if (points > available) throw new Error('You do not have that many points.');

    const egp = round2(points / POINTS_PER_EGP);
    const ledger = getLedger(userKey);
    ledger.spent += points;
    ledger.bonus = round2(ledger.bonus + egp);
    ledger.redemptions = [{ id: crypto.randomUUID(), points, egp, at: new Date().toISOString() }, ...ledger.redemptions];
    write(userKey, ledger);
    return { ledger, egp };
}

export function claimOffer(userKey, offer, available) {
    const ledger = getLedger(userKey);
    if (ledger.claims.some((c) => c.offerId === offer.id)) throw new Error('You have already claimed this offer.');
    if (available < offer.pointsCost) throw new Error('You do not have enough points for this offer.');

    const claim = {
        offerId: offer.id,
        title: offer.title,
        discountPercent: offer.discountPercent,
        pointsCost: offer.pointsCost,
        expiresAt: offer.expiresAt ?? null,
        code: makeCode(),
        used: false,
        claimedAt: new Date().toISOString(),
    };
    ledger.spent += offer.pointsCost;
    ledger.claims = [claim, ...ledger.claims];
    write(userKey, ledger);
    return { ledger, claim };
}