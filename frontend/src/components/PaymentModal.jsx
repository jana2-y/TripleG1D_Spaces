import { useEffect, useMemo, useRef, useState } from 'react';
import {
    X, ChevronDown, Check, ShieldCheck, CreditCard, Wallet, Zap, CircleDot,
    Smartphone, Banknote, CheckCircle2, AlertCircle, Info, Store, Loader2,
} from 'lucide-react';
import '../styles/payment.css';

/* ------------------------------------------------------------------ */
/* Methods                                                             */
/* ------------------------------------------------------------------ */
const METHODS = [
    { id: 'card', label: 'Visa / Mastercard / Meeza', icon: CreditCard },
    { id: 'wallet', label: 'TripleG1D Account Wallet', icon: Wallet },
    { id: 'insta', label: 'InstaPay', icon: Zap },
    { id: 'telda', label: 'Telda', icon: CircleDot },
    { id: 'mobile', label: 'Mobile Wallet (VF, Orange, Etisalat, WE)', icon: Smartphone },
    { id: 'cash', label: 'Cash at Desk', icon: Banknote },
];

const PROVIDERS = ['Vodafone', 'Orange', 'Etisalat', 'WE Pay'];

/* ------------------------------------------------------------------ */
/* Input helpers                                                       */
/* ------------------------------------------------------------------ */
const digits = (v) => v.replace(/\D/g, '');
const fmtCard = (v) => digits(v).slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
const fmtExpiry = (v) => {
    const d = digits(v).slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

const validExpiry = (v) => {
    const m = /^(\d{2})\/(\d{2})$/.exec(v);
    if (!m) return false;
    const month = +m[1];
    const year = 2000 + +m[2];
    if (month < 1 || month > 12) return false;
    const now = new Date();
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
};

const EG_MOBILE = /^01[0125]\d{8}$/;
const INSTAPAY = /^(01[0125]\d{8}|[\w.-]+@[\w.-]+)$/;

/* returns { fieldName: message } – empty object means valid */
function validate(method, f, { canAfford }) {
    const e = {};
    switch (method) {
        case 'card':
            if (f.holder.trim().length < 3) e.holder = 'Enter the name on the card.';
            if (digits(f.number).length !== 16) e.number = 'Card number must be 16 digits.';
            if (!validExpiry(f.expiry)) e.expiry = 'Use a future date as MM/YY.';
            if (!/^\d{3,4}$/.test(f.cvv)) e.cvv = '3 or 4 digits.';
            break;
        case 'wallet':
            if (!canAfford) e.wallet = 'Top up your wallet to continue.';
            break;
        case 'insta':
            if (!INSTAPAY.test(f.insta.trim())) e.insta = 'Enter a phone number or an IPA like name@instapay.';
            break;
        case 'telda':
            if (f.telda.trim().length < 3) e.telda = 'Enter your Telda card number or username.';
            break;
        case 'mobile':
            if (!f.provider) e.provider = 'Choose your network.';
            if (!EG_MOBILE.test(f.phone)) e.phone = 'Enter an 11-digit number starting 010, 011, 012 or 015.';
            break;
        default:
    }
    return e;
}

/* ------------------------------------------------------------------ */
/* Method dropdown                                                     */
/* ------------------------------------------------------------------ */
function MethodSelect({ value, onChange }) {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const root = useRef(null);
    const current = METHODS.find((m) => m.id === value);
    const CurrentIcon = current.icon;

    useEffect(() => {
        if (!open) return undefined;
        const away = (e) => !root.current?.contains(e.target) && setOpen(false);
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [open]);

    const openMenu = () => {
        setActive(METHODS.findIndex((m) => m.id === value));
        setOpen(true);
    };

    const pick = (id) => {
        onChange(id);
        setOpen(false);
    };

    const onKeyDown = (e) => {
        if (e.key === 'Escape' && open) {
            e.stopPropagation();           // close the menu, not the whole modal
            setOpen(false);
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return openMenu();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => (i + step + METHODS.length) % METHODS.length);
        } else if ((e.key === 'Enter' || e.key === ' ') && open) {
            e.preventDefault();
            pick(METHODS[active].id);
        }
    };

    return (
        <div className="pay-select" ref={root}>
            <button
                type="button"
                className="pay-select__btn"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label="Payment method"
                onClick={() => (open ? setOpen(false) : openMenu())}
                onKeyDown={onKeyDown}
            >
                <CurrentIcon size={18} strokeWidth={1.8} />
                <span className="pay-select__label">{current.label}</span>
                <ChevronDown size={18} className={`pay-select__chev ${open ? 'is-open' : ''}`} />
            </button>

            {open && (
                <ul className="pay-select__menu" role="listbox" aria-label="Payment methods">
                    {METHODS.map(({ id, label, icon: Icon }, i) => (
                        <li
                            key={id}
                            role="option"
                            aria-selected={id === value}
                            className={`pay-select__opt ${i === active ? 'is-active' : ''}`}
                            onMouseEnter={() => setActive(i)}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => pick(id)}
                        >
                            <Icon size={18} strokeWidth={1.8} />
                            <span>{label}</span>
                            {id === value && <Check size={16} className="pay-select__tick" />}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Small field wrapper                                                 */
/* ------------------------------------------------------------------ */
function Field({ label, error, children, className = '' }) {
    return (
        <label className={`pay-field ${className}`}>
            <span className="pay-field__label">{label}</span>
            {children}
            {error && <span className="pay-field__error" role="alert">{error}</span>}
        </label>
    );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */
function PaymentPanel({ amount, currency, walletBalance, defaultMethod = 'wallet', discountCode: initialDiscount = '', onClose, onPay }) {
    const [method, setMethod] = useState(defaultMethod);
    const [discountCode, setDiscountCode] = useState(initialDiscount);
    const [submitted, setSubmitted] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const [f, setF] = useState({
        holder: '', number: '', expiry: '', cvv: '',
        insta: '', telda: '', provider: '', phone: '',
    });
    const panel = useRef(null);

    const set = (key) => (e) => setF((s) => ({ ...s, [key]: e.target.value }));
    const setFmt = (key, fn) => (e) => setF((s) => ({ ...s, [key]: fn(e.target.value) }));

    const canAfford = walletBalance >= amount;
    const shortBy = Math.max(0, amount - walletBalance);
    const errors = useMemo(
        () => validate(method, f, { canAfford }),
        [method, f, canAfford],
    );
    const show = (k) => (submitted ? errors[k] : undefined);

    const meta = METHODS.find((m) => m.id === method);
    const isCash = method === 'cash';

    // focus the panel, lock page scroll while open
    useEffect(() => {
        panel.current?.focus();
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, []);

    const changeMethod = (id) => {
        setMethod(id);
        setSubmitted(false);
        setFailure('');
    };

    const handlePay = async () => {
        setSubmitted(true);
        setFailure('');
        if (Object.keys(errors).length) return;

        const details = {
            card: { holder: f.holder.trim(), last4: digits(f.number).slice(-4), expiry: f.expiry },
            wallet: {},
            insta: { handle: f.insta.trim() },
            telda: { account: f.telda.trim() },
            mobile: { provider: f.provider, phone: f.phone },
            cash: {},
        }[method];

        try {
            setBusy(true);
            await onPay?.({ method, amount, currency, details, discountCode: discountCode.trim() || null });
        } catch (err) {
            setFailure(err?.message || 'Payment could not be completed. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="pay-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div
                className="pay-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="pay-title"
                tabIndex={-1}
                ref={panel}
                onKeyDown={(e) => e.key === 'Escape' && onClose()}
            >
                {/* header */}
                <header className="pay-modal__head">
                    <span className="pay-modal__badge"><ShieldCheck size={18} strokeWidth={1.8} /></span>
                    <h2 id="pay-title" className="pay-modal__title">Pay to reserve</h2>
                    <button type="button" className="pay-modal__close" onClick={onClose} aria-label="Close">
                        <X size={16} />
                    </button>
                </header>

                {/* method dropdown */}
                <div className="pay-modal__method">
                    <MethodSelect value={method} onChange={changeMethod} />
                </div>

                {/* method body – one of six */}
                <div className="pay-modal__body" key={method}>
                    {method === 'card' && (
                        <>
                            <Field label="Cardholder name" error={show('holder')}>
                                <input className="pay-input" autoComplete="cc-name" placeholder="Name on card"
                                    value={f.holder} onChange={set('holder')} />
                            </Field>
                            <Field label="Card number" error={show('number')}>
                                <input className="pay-input pay-input--mono" inputMode="numeric" autoComplete="cc-number"
                                    placeholder="0000 0000 0000 0000"
                                    value={f.number} onChange={setFmt('number', fmtCard)} />
                            </Field>
                            <div className="pay-row">
                                <Field label="Expiry MM/YY" error={show('expiry')}>
                                    <input className="pay-input pay-input--mono" inputMode="numeric" autoComplete="cc-exp"
                                        placeholder="MM/YY"
                                        value={f.expiry} onChange={setFmt('expiry', fmtExpiry)} />
                                </Field>
                                <Field label="CVV" error={show('cvv')}>
                                    <input className="pay-input pay-input--mono" inputMode="numeric" autoComplete="cc-csc"
                                        type="password" placeholder="•••" maxLength={4}
                                        value={f.cvv} onChange={setFmt('cvv', (v) => digits(v).slice(0, 4))} />
                                </Field>
                            </div>
                        </>
                    )}

                    {method === 'wallet' && (
                        <>
                            <div className="pay-balance">
                                <div>
                                    <span className="pay-balance__label">Current wallet balance</span>
                                    <strong className="pay-balance__value">
                                        {walletBalance.toLocaleString('en-US')} {currency}
                                    </strong>
                                </div>
                                <Wallet size={26} strokeWidth={1.8} />
                            </div>

                            {canAfford ? (
                                <div className="pay-notice pay-notice--ok" role="status">
                                    <CheckCircle2 size={18} />
                                    <span>Deduction: −{amount} {currency} (sufficient balance)</span>
                                </div>
                            ) : (
                                <div className="pay-notice pay-notice--bad" role="alert">
                                    <AlertCircle size={18} />
                                    <span>Insufficient balance. Top up at least {shortBy} {currency} to continue.</span>
                                </div>
                            )}
                        </>
                    )}

                    {method === 'insta' && (
                        <>
                            <Field label="InstaPay phone number / IPA (Instant Payment Address)" error={show('insta')}>
                                <input className="pay-input" autoComplete="off"
                                    placeholder="01012345678 or username@instapay"
                                    value={f.insta} onChange={set('insta')} />
                            </Field>
                            <p className="pay-hint">
                                A payment request is sent right away to your InstaPay mobile app. Approve it there to confirm.
                            </p>
                        </>
                    )}

                    {method === 'telda' && (
                        <>
                            <Field label="Telda card number or Telda username" error={show('telda')}>
                                <input className="pay-input" autoComplete="off"
                                    placeholder="@username or card number"
                                    value={f.telda} onChange={set('telda')} />
                            </Field>
                            <p className="pay-hint">
                                Confirm the 1-tap push notification in your Telda app to release the court lock.
                            </p>
                        </>
                    )}

                    {method === 'mobile' && (
                        <>
                            <div className="pay-chips" role="radiogroup" aria-label="Mobile network">
                                {PROVIDERS.map((p) => (
                                    <button
                                        key={p}
                                        type="button"
                                        role="radio"
                                        aria-checked={f.provider === p}
                                        className={`pay-chip ${f.provider === p ? 'is-on' : ''}`}
                                        onClick={() => setF((s) => ({ ...s, provider: p }))}
                                    >
                                        {p}
                                    </button>
                                ))}
                            </div>
                            {show('provider') && <span className="pay-field__error" role="alert">{show('provider')}</span>}

                            <Field label="Mobile wallet phone number" error={show('phone')}>
                                <input className="pay-input pay-input--mono" inputMode="tel" autoComplete="tel"
                                    placeholder="01XXXXXXXXX"
                                    value={f.phone} onChange={setFmt('phone', (v) => digits(v).slice(0, 11))} />
                            </Field>
                            <p className="pay-hint">
                                A USSD / STK request will appear on your phone. Enter your wallet PIN to approve.
                            </p>
                        </>
                    )}

                    {method === 'cash' && (
                        <>
                            <div className="pay-info">
                                <Info size={18} />
                                <p>
                                    Your reservation is held for <b>30 minutes</b> before kickoff. Pay and check in at
                                    the reception turnstile.
                                </p>
                                <div className="pay-info__where">
                                    <Store size={15} />
                                    <span>Front Pavilion Counter · no online entry required.</span>
                                </div>
                            </div>
                            <p className="pay-hint pay-hint--center">Your member badge is scanned on arrival at the gate.</p>
                        </>
                    )}

                    {failure && (
                        <div className="pay-notice pay-notice--bad" role="alert">
                            <AlertCircle size={18} /><span>{failure}</span>
                        </div>
                    )}
                </div>

                {/* footer */}
                <footer className="pay-modal__foot">
                    <div>
                        <span className="pay-modal__total-label">Total due</span>
                        <strong className="pay-modal__total">{amount} {currency}</strong>
                    </div>
                    <button
                        type="button"
                        className="pay-modal__pay"
                        onClick={handlePay}
                        disabled={busy || (method === 'wallet' && !canAfford)}
                    >
                        {busy ? <Loader2 size={18} className="pay-spin" /> : isCash ? 'Book with cash' : 'Pay'}
                    </button>
                </footer>
            </div>
        </div>
    );
}

/**
 * Props
 *  open          boolean
 *  amount        number   – total due (default 600)
 *  currency      string   – default 'EGP'
 *  walletBalance number   – user's wallet balance
 *  onClose()     called on X, backdrop click or Esc
 *  onPay({ method, amount, currency, details })  may be async; throw to show an error
 */
export default function PaymentModal({ open, amount = 600, currency = 'EGP', walletBalance = 0, defaultMethod = 'wallet', discountCode = '', onClose, onPay }) {
    if (!open) return null;                // unmounting resets all form state
    return (
        <PaymentPanel
            amount={amount}
            currency={currency}
            walletBalance={walletBalance}
            defaultMethod={defaultMethod}
            discountCode={discountCode}
            onClose={onClose}
            onPay={onPay}
        />
    );
}