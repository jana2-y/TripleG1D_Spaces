import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import BookingCard from './BookingCard';
import '../styles/upcomingBookings.css';

export default function UpcomingBookings({ bookings, activePasses, onView, onCancel, onReschedule }) {
    const trackRef = useRef(null);
    // is there more content to the left / right of what's visible?
    const [more, setMore] = useState({ left: false, right: false });

    const updateArrows = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        setMore({
            left: el.scrollLeft > 4,
            right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
        });
    }, []);

    // re-check when bookings change (cancel / finished) and when the window is resized
    useEffect(() => {
        updateArrows();
        const el = trackRef.current;
        if (!el) return;
        const observer = new ResizeObserver(updateArrows);
        observer.observe(el);
        return () => observer.disconnect();
    }, [bookings, updateArrows]);

    const scrollByCard = (direction) => {
        const el = trackRef.current;
        if (!el) return;
        const card = el.querySelector('.booking-card');
        const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
        const step = card ? card.offsetWidth + gap : el.clientWidth;
        el.scrollBy({ left: direction * step, behavior: 'smooth' });
    };

    return (
        <section className="upcoming">
            <div className="upcoming__head">
                <h2 className="section-title">Upcoming Bookings</h2>
                <span className="pass-pill">{bookings.length} Active Passes</span>
            </div>

            {bookings.length === 0 ? (
                <div className="upcoming__empty">
                    <p>You have no upcoming bookings.</p>
                    <Link to="/booking" className="btn btn--maroon">Book a session</Link>
                </div>
            ) : (
                <div className="upcoming__viewport">
                    {/* arrows only appear when there is more to see in that direction */}
                    {more.left && (
                        <button
                            type="button"
                            className="carousel-btn carousel-btn--left"
                            aria-label="Previous bookings"
                            onClick={() => scrollByCard(-1)}
                        >
                            <ChevronLeft size={20} strokeWidth={2} />
                        </button>
                    )}

                    {/* swipe on touch, arrows or trackpad on desktop */}
                    <div
                        className="upcoming__track"
                        ref={trackRef}
                        onScroll={updateArrows}
                        tabIndex={0}
                        aria-label="Upcoming bookings"
                    >
                        {bookings.map((b) => (
                            <BookingCard
                                key={b.id}
                                booking={b}
                                onView={onView}
                                onCancel={onCancel}
                                onReschedule={onReschedule}
                            />
                        ))}
                    </div>

                    {more.right && (
                        <button
                            type="button"
                            className="carousel-btn carousel-btn--right"
                            aria-label="Next bookings"
                            onClick={() => scrollByCard(1)}
                        >
                            <ChevronRight size={20} strokeWidth={2} />
                        </button>
                    )}
                </div>
            )}
        </section>
    );
}