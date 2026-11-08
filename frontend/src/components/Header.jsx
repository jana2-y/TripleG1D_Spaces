import { Link } from 'react-router-dom';
import { Wallet, Bell, Gift, User } from 'lucide-react';
import { getStoredUser } from '../api/client';
import '../styles/header.css';

export default function Header({ user: propUser = null, hasUnread = false }) {
    const currentUser = propUser ?? getStoredUser();
    const displayName = currentUser?.fullName ?? currentUser?.name ?? null;
    const creditBalance = currentUser?.universityCredit != null
        ? Number(currentUser.universityCredit).toFixed(2)
        : null;

    const actions = [
        { to: '/booking', label: creditBalance != null ? `Wallet (${creditBalance} EGP)` : 'Wallet', Icon: Wallet },
        { to: '/home', label: 'Notifications', Icon: Bell, dot: hasUnread },
        { to: '/past-bookings', label: 'Rewards', Icon: Gift },
        { to: '/home', label: displayName ? `Profile (${displayName})` : 'Profile', Icon: User, primary: true },
    ];

    return (
        <header className="header">
            <div className="container header__inner">
                <Link to="/home" className="header__logo">TripleG1D</Link>

                <nav className="header__actions" aria-label="Quick links" style={{ alignItems: 'center' }}>
                    {creditBalance != null && (
                        <span
                            className="pass-pill"
                            title="University Credit Wallet Balance"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                        >
                            <Wallet size={14} strokeWidth={2} />
                            <span>{creditBalance} EGP</span>
                        </span>
                    )}
                    {displayName && (
                        <span
                            className="pass-pill"
                            title="Logged-in Member"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                        >
                            <span>{displayName}</span>
                        </span>
                    )}
                    {actions.map(({ to, label, Icon, dot, primary }) => (
                        <Link
                            key={label}
                            to={to}
                            aria-label={label}
                            title={label}
                            className={`icon-btn ${primary ? 'icon-btn--primary' : ''}`}
                        >
                            <Icon size={18} strokeWidth={1.8} />
                            {dot && <span className="icon-btn__dot" />}
                        </Link>
                    ))}
                </nav>
            </div>
        </header>
    );
}
