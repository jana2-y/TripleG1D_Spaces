import { Link } from 'react-router-dom';
import { Wallet, Bell, Gift, User } from 'lucide-react';
import '../styles/header.css';

export default function Header({ hasUnread = false }) {
    const actions = [
        { to: '/wallet', label: 'Wallet', Icon: Wallet },
        { to: '/notifications', label: 'Notifications', Icon: Bell, dot: hasUnread },
        { to: '/rewards', label: 'Rewards', Icon: Gift },
        { to: '/profile', label: 'Profile', Icon: User, primary: true },
    ];

    return (
        <header className="header">
            <div className="container header__inner">
                <Link to="/home" className="header__logo">TripleG1D</Link>

                <nav className="header__actions" aria-label="Quick links">
                    {actions.map(({ to, label, Icon, dot, primary }) => (
                        <Link
                            key={to}
                            to={to}
                            aria-label={label}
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