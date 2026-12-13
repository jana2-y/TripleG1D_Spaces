import { useCallback, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Wallet, Bell, Gift, User } from 'lucide-react';
import { getStoredUser } from '../api/client';
import { useNotifications } from '../hooks/useNotifications';
import { homeForRole } from '../utils/homeFor';
import NotificationsDrawer from './NotificationsDrawer';
import '../styles/header.css';
import '../styles/notification.css';
import '../styles/account.css'; // also holds the notifications panel theme

// roles that do not have a wallet or rewards
const NO_WALLET_ROLES = ['COACH', 'ADMIN'];

// Wallet, Rewards and Profile are pages; the bell opens the notifications sidebar.
// The logo goes to the home page of the signed-in role (coach, admin, facility staff or user).
export default function Header({ user: propUser = null, homePath = null }) {
    const currentUser = propUser ?? getStoredUser();
    const role = currentUser?.role ?? getStoredUser()?.role;
    const displayName = currentUser?.fullName ?? currentUser?.name ?? null;
    const homeTo = homePath ?? homeForRole(role);
    const showWalletAndRewards = !NO_WALLET_ROLES.includes(role);
    // coaches have their own profile page
    const profileTo = role === 'COACH' ? '/coach/profile' : '/profile';

    const [open, setOpen] = useState(false);
    const { items, readIds, unreadCount, markRead, markAllRead, reload } = useNotifications(currentUser);

    const openDrawer = () => { reload(); setOpen(true); };
    const closeDrawer = useCallback(() => setOpen(false), []);

    const iconClass = (primary, isActive) =>
        ['icon-btn', primary && 'icon-btn--primary', isActive && 'is-active'].filter(Boolean).join(' ');

    return (
        <>
            <header className="header">
                <div className="container header__inner">
                    <Link to={homeTo} className="header__logo">TripleG1D</Link>

                    <nav className="header__actions" aria-label="Quick links" style={{ alignItems: 'center' }}>
                        {showWalletAndRewards && (
                            <NavLink to="/wallet" aria-label="Wallet" title="Wallet" className={({ isActive }) => iconClass(false, isActive)}>
                                <Wallet size={18} strokeWidth={1.8} />
                            </NavLink>
                        )}

                        <button
                            type="button"
                            className={iconClass(false, open)}
                            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                            title="Notifications"
                            aria-haspopup="dialog"
                            onClick={openDrawer}
                        >
                            <Bell size={18} strokeWidth={1.8} />
                            {unreadCount > 0 && <span className="icon-btn__dot" />}
                        </button>

                        {showWalletAndRewards && (
                            <NavLink to="/rewards" aria-label="Rewards" title="Rewards" className={({ isActive }) => iconClass(false, isActive)}>
                                <Gift size={18} strokeWidth={1.8} />
                            </NavLink>
                        )}

                        <NavLink
                            to={profileTo}
                            aria-label={displayName ? `Profile (${displayName})` : 'Profile'}
                            title={displayName ? `Profile (${displayName})` : 'Profile'}
                            className={({ isActive }) => iconClass(true, isActive)}
                        >
                            <User size={18} strokeWidth={1.8} />
                        </NavLink>
                    </nav>
                </div>
            </header>

            <NotificationsDrawer
                open={open}
                items={items}
                readIds={readIds}
                onRead={markRead}
                onReadAll={markAllRead}
                onClose={closeDrawer}
                role={role}
            />
        </>
    );
}