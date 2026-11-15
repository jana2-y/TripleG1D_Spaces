// Offers posted by the admin. The admin page doesn't exist yet, so one sample offer
// is returned until createOffer() has been used. Remove SEED once the backend is ready.
const KEY = 'tripleg1d_offers';

const SEED = [
    {
        id: 'offer-20-next',
        title: '20% off your next booking',
        description: 'Applies to your next booking at any venue.',
        discountPercent: 20,
        pointsCost: 75,
        active: true,
    },
];

const read = () => {
    try {
        const v = JSON.parse(localStorage.getItem(KEY));
        if (Array.isArray(v)) return v;
    } catch { /* ignore */ }
    return SEED;
};

export async function getOffers() {
    return read().filter((o) => o.active !== false);
}

// for the future admin page
export async function createOffer({ title, description, discountPercent, pointsCost }) {
    const offer = {
        id: crypto.randomUUID(),
        title,
        description,
        discountPercent: Number(discountPercent),
        pointsCost: Number(pointsCost),
        active: true,
    };
    localStorage.setItem(KEY, JSON.stringify([offer, ...read()]));
    return offer;
}