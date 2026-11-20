import { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import Header from '../../components/Header';
import Greeting from '../../components/Greeting';
import UpcomingBookings from '../../components/UpcomingBookings';
import QuickActionHub from '../../components/QuickActionHub';
import Footer from '../../components/Footer';
import CancelBookingModal from '../../components/CancelBookingModal';
import BookingSummaryModal from '../../components/BookingSummaryModal';
import PageStatus from '../../components/PageStatus';

import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getBookings } from '../../api/bookings';
import campusImg from '../../assets/home-campus.jpg';
import '../../styles/home.css';

export default function Home() {
    const navigate = useNavigate();

    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: bookings, setData: setBookings, loading, error, reload } = useAsync(getBookings, []);

    const [bookingToCancel, setBookingToCancel] = useState(null);
    const [bookingToView, setBookingToView] = useState(null);
    const [cancelError, setCancelError] = useState(null);
    const [cancelNotice, setCancelNotice] = useState(null);

    // re-check every minute so finished bookings disappear by themselves
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 60_000);
        return () => clearInterval(id);
    }, []);

    // only confirmed bookings that haven't finished yet, soonest first
    const upcoming = useMemo(
        () =>
            bookings
                .filter((b) => b.status === 'confirmed' && new Date(b.endsAt).getTime() > now)
                .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)),
        [bookings, now]
    );

    const handleView = (b) => setBookingToView(b);
    const closeView = useCallback(() => setBookingToView(null), []);
    const handleReschedule = (b) => navigate(`/booking?reschedule=${b.id}`);
    const handleCancel = (b) => { setCancelError(null); setCancelNotice(null); setBookingToCancel(b); };
    const closeCancel = useCallback(() => setBookingToCancel(null), []);

    const confirmCancel = async () => {
        if (!bookingToCancel) return;
        try {
            const res = await window.TripleG1D_API.cancelBooking(bookingToCancel.id);
            setBookings((prev) =>
                prev.map((x) => (x.id === bookingToCancel.id ? { ...x, status: 'cancelled' } : x))
            );
            setBookingToCancel(null);
            setCancelNotice(res?.message || 'Booking cancelled.');
            reloadUser();
        } catch (err) {
            setBookingToCancel(null);
            setCancelError(err.message);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reload(); };

    return (
        <div className="home" style={{ '--home-img': `url(${campusImg})` }}>
            <Header user={user} hasUnread={user?.hasUnreadNotifications} />

            <main className="container home__main">
                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        <Greeting
                            name={user.name}
                            fullName={user.fullName}
                            sessionCount={upcoming.length}
                        />
                        {cancelNotice && <p className="auth__notice" role="status">{cancelNotice}</p>}
                        {cancelError && <p className="inline-error" role="alert">{cancelError}</p>}
                        <UpcomingBookings
                            bookings={upcoming}
                            onView={handleView}
                            onCancel={handleCancel}
                            onReschedule={handleReschedule}
                        />
                        <QuickActionHub enrolledPrograms={user.enrolledPrograms} />
                    </>
                )}
            </main>

            <Footer />
            <CancelBookingModal booking={bookingToCancel} onClose={closeCancel} onConfirm={confirmCancel} />
            <BookingSummaryModal booking={bookingToView} user={user} onClose={closeView} />
        </div>
    );
}