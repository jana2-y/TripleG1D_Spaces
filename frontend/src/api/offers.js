// Offers posted by the admin (reward items on the backend).
import { getRewards, createRewardItem } from './rewards';

// Used only if the backend can't be reached. Remove once the backend is stable.
const SEED = [
    {
        id: 'offer-20-next',
        title: '20% off your next booking',
        description: 'Applies to your next booking at any venue.',
        discountPercent: 20,
        pointsCost: 75,
        audience: 'ALL',
        expiresAt: null,
        active: true,
    },
];

// 'YYYY-MM-DD' counts until the end of that day
export const isExpired = (value) => {
    if (!value) return false;
    const end = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T23:59:59`) : new Date(value);
    return end.getTime() < Date.now();
};

// INTERNAL = students, staff and coaches. EXTERNAL = external users. ALL = everyone.
export const audienceAllows = (offer, role) => {
    const a = offer.audience ?? 'ALL';
    if (a === 'ALL') return true;
    if (a === 'EXTERNAL') return role === 'EXTERNAL_GUEST';
    return role !== 'EXTERNAL_GUEST';
};

export const APPLIES_TO_OPTIONS = [
    { value: 'ALL', label: 'Anything (All Bookings, Programs, Events & Tournaments)', short: 'All Services' },
    { value: 'BOOKING', label: 'Facility Bookings Only', short: 'Facility Bookings Only' },
    { value: 'PROGRAM', label: 'Training Programs Only', short: 'Training Programs Only' },
    { value: 'EVENT', label: 'Events Only', short: 'Events Only' },
    { value: 'TOURNAMENT', label: 'Tournaments Only', short: 'Tournaments Only' },
];

export const appliesToLabel = (value) =>
    APPLIES_TO_OPTIONS.find((o) => o.value === String(value || 'ALL').toUpperCase())?.short ?? 'All Services';

const toOffer = (i) => {
    const parsedPct = Number(i.discountPercent) || Number(i.rewardValue) || (String(i.rewardValue || '').match(/\d+/) ? Number(String(i.rewardValue).match(/\d+/)[0]) : 20);
    return {
        id: String(i.id),
        title: i.title,
        description: i.description,
        code: i.code ?? null,
        discountPercent: parsedPct,
        pointsCost: i.pointsCost,
        audience: i.audience ?? 'ALL',
        appliesTo: String(i.appliesTo ?? 'ALL').toUpperCase(),
        expiresAt: i.expiresAt ?? null,
        active: i.isActive !== false,
        claimed: Boolean(i.claimed || i.isClaimed),
        used: Boolean(i.used || i.isUsed),
    };
};

export async function getOffers() {
    let list;
    try {
        const data = await getRewards();
        list = (data?.items ?? []).filter((i) => i.rewardType === 'DISCOUNT_CODE').map(toOffer);
    } catch {
        list = SEED;
    }
    return list.filter((o) => o.active && !isExpired(o.expiresAt));
}

// used by the admin "Add Offer" page
export async function createOffer({ title, description, code, oneUsePerUser = true, discountPercent, pointsCost, audience, appliesTo = 'ALL', expiresAt }) {
    return createRewardItem({
        title,
        description,
        ...(code ? { code } : {}),
        oneUsePerUser,
        discountPercent: Number(discountPercent),
        pointsCost: Number(pointsCost),
        rewardType: 'DISCOUNT_CODE',
        rewardValue: String(discountPercent),
        audience,
        appliesTo: String(appliesTo || 'ALL').toUpperCase(),
        expiresAt,
        tierRequired: 'bronze',
        stock: 100000,
    });
}