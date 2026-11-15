import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { History as HistoryIcon } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import HistoryTabs from '../../components/Historytabs';
import HistoryCard from '../../components/HistoryCard';
import BookPitchBanner from '../../components/Bookpitchbanner';
import BookingSummaryModal from '../../components/BookingSummaryModal';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getBookings } from '../../api/bookings';
import { getCurrentUser } from '../../api/users';
import { getBookingState } from '../../utils/bookingState';
import '../../styles/history.css';

const EMPTY_TEXT = {
    active: 'You have no active bookings right now.',
    finished: 'No finished bookings yet.',
    cancelled: 'You have no cancelled bookings.',
};

export default function BookingsHistory() {
    const location = useLocation();
    const { data: user } = useAsync(getCurrentUser, null);
    const { data: bookings, loading, error, reload } = useAsync(getBookings, []);

    const [tab, setTab] = useState('active');
    const [selected, setSelected] = useState(null);       // booking shown in the summary popup
    const [initialQr, setInitialQr] = useState(null);
    const closeSummary = useCallback(() => {
        setSelected(null);
        setInitialQr(null);
    }, []);

    // Automatically open summary modal with QR pass when redirected after checkout
    useEffect(() => {
        const newBookingId = location.state?.newBookingId;
        if (!newBookingId || !bookings?.length) return;
        const match = bookings.find((b) => Number(b.id) === Number(newBookingId));
        if (match) {
            setInitialQr(location.state?.qrCodeImage ?? null);
            setSelected(match);
        }
    }, [bookings, location.state]);

    // split the bookings into the three groups
    const groups = useMemo(() => {
        const now = Date.now();
        const result = { active: [], finished: [], cancelled: [] };
        bookings.forEach((b) => result[getBookingState(b, now)].push(b));

        const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt);
        result.active.sort(byStart);                                   // soonest first
        result.finished.sort((a, b) => byStart(b, a));                 // most recent first
        result.cancelled.sort((a, b) => byStart(b, a));
        return result;
    }, [bookings]);

    const counts = {
        active: groups.active.length,
        finished: groups.finished.length,
        cancelled: groups.cancelled.length,
    };
    const visible = groups[tab];

    return (
        <div className="history">
            <Header user={user} hasUnread={user?.hasUnreadNotifications} />

            <main className="container history__main">
                <div className="history__top">
                    <div>
                        <p className="history__eyebrow">
                            <HistoryIcon size={16} strokeWidth={1.8} /> Member Portal • Activity Records
                        </p>
                        <h1 className="history__title">Bookings History</h1>
                    </div>
                    {!loading && !error && <span className="total-pill"><i /> {counts.active} Total Scheduled</span>}
                </div>

                {loading || error ? (
                    <PageStatus loading={loading} error={error} onRetry={reload} />
                ) : (
                    <>
                        <HistoryTabs value={tab} counts={counts} onChange={setTab} />

                        {visible.length === 0 ? (
                            <div className="history__empty">{EMPTY_TEXT[tab]}</div>
                        ) : (
                            <div className="history__grid">
                                {visible.map((b) => (
                                    <HistoryCard key={b.id} booking={b} state={tab} onView={setSelected} />
                                ))}
                            </div>
                        )}

                        <BookPitchBanner />
                    </>
                )}
            </main>

            <Footer />

            <BookingSummaryModal
                booking={selected}
                user={user}
                initialQrCode={initialQr}
                onClose={closeSummary}
            />
        </div>
    );
}
