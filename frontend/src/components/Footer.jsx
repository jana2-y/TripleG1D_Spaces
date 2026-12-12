import { Link } from 'react-router-dom';
import '../styles/footer.css';

export default function Footer() {
    return (
        <footer className="footer">
            <div className="container footer__inner">
                <strong className="footer__brand">TRIPLEG1D KINETIC HUB</strong>
                <p className="footer__copy">
                    © {new Date().getFullYear()} TripleG1D Athletic Operations. Precision schedule platform.
                </p>
                <nav className="footer__links" aria-label="Footer">
                    <Link to="/status">Status</Link>
                    <Link to="/terms">Terms</Link>
                    <Link to="/support">Support</Link>
                </nav>
            </div>
        </footer>
    );
}