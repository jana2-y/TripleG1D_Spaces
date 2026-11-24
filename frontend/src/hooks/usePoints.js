import { useCallback, useEffect, useState } from 'react';
import { getLedger, redeemPoints, claimOffer } from '../api/points';

export const userKeyOf = (user) => String(user?.id ?? user?.universityId ?? user?.email ?? 'guest');

// earned = lifetime points from completed bookings (calculated by the page)
export function usePoints(user, earned) {
    const key = userKeyOf(user);
    const [ledger, setLedger] = useState(() => getLedger(key));

    useEffect(() => { setLedger(getLedger(key)); }, [key]);

    const available = Math.max(0, earned - ledger.spent);

    const redeem = useCallback((points) => {
        const res = redeemPoints(key, points, available);
        setLedger(res.ledger);
        return res.egp;
    }, [key, available]);

    const claim = useCallback((offer) => {
        const res = claimOffer(key, offer, available);
        setLedger(res.ledger);
        return res.claim;
    }, [key, available]);

    return {
        earned,
        spent: ledger.spent,
        available,
        bonus: ledger.bonus,
        claims: ledger.claims,
        redemptions: ledger.redemptions,
        redeem,
        claim,
    };
}