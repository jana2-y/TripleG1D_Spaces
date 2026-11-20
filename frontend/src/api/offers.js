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

const toOffer = (i) => {
    const parsedPct = Number(i.rewardValue) || (String(i.rewardValue || '').match(/\d+/) ? Number(String(i.rewardValue).match(/\d+/)[0]) : 20);
    return {
        id: String(i.id),
        title: i.title,
        description: i.description,
        discountPercent: parsedPct,
        pointsCost: i.pointsCost,
        audience: i.audience ?? 'ALL',
        expiresAt: i.expiresAt ?? null,
        active: i.isActive !== false,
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
export async function createOffer({ title, description, discountPercent, pointsCost, audience, expiresAt }) {
    return createRewardItem({
        title,
        description,
        pointsCost: Number(pointsCost),
        rewardType: 'DISCOUNT_CODE',
        rewardValue: String(discountPercent),
        audience,
        expiresAt,
        tierRequired: 'bronze',
        stock: 100000,
    });
}