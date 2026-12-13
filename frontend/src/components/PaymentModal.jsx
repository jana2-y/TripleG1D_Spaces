import { useEffect, useMemo, useRef, useState } from 'react';
import {
    X, ChevronDown, Check, ShieldCheck, CreditCard, Wallet,
    Banknote, Smartphone, CheckCircle2, AlertCircle, Info, Store, Loader2,
} from 'lucide-react';
import '../styles/payment.css';

/* ------------------------------------------------------------------ */
/* Methods (Wallet, Visa Card, Mobile Wallet & Cash)                  */
/* ------------------------------------------------------------------ */
const METHODS = [
    { id: 'wallet', label: 'Wallet (University Credit)', icon: Wallet },
    { id: 'card', label: 'Visa / Credit-Debit Card', icon: CreditCard },
    { id: 'mobile_wallet', label: 'Mobile Wallet (Vodafone / Orange / Etisalat / WE Cash)', icon: Smartphone },
    { id: 'cash', label: 'Cash (Pay at Venue)', icon: Banknote },
];

const MOBILE_PROVIDERS = [
    { code: 'VODAFONE', chipLabel: 'Vodafone', name: 'Vodafone Cash', prefix: '010', regex: /^010\d{8}$/ },
    { code: 'ETISALAT', chipLabel: 'Etisalat', name: 'Etisalat Cash', prefix: '011', regex: /^011\d{8}$/ },
    { code: 'ORANGE', chipLabel: 'Orange', name: 'Orange Cash', prefix: '012', regex: /^012\d{8}$/ },
    { code: 'WE', chipLabel: 'WE', name: 'WE Cash', prefix: '015', regex: /^015\d{8}$/ },
];

const getMobileProvider = (code) => MOBILE_PROVIDERS.find((p) => p.code === code) || null;

/* ------------------------------------------------------------------ */
/* Input helpers                                                       */
/* ------------------------------------------------------------------ */
const digits = (v) => String(v || '').replace(/\D/g, '');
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

/* returns { fieldName: message } – empty object means valid */
function validate(method, f, { canAfford }) {
    const e = {};
    switch (method) {
        case 'card':
            if (f.holder.trim().length < 3) e.holder = 'Enter the name on the card.';
            if (digits(f.number).length !== 16) e.number = 'Card number must be 16 digits.';
            if (!validExpiry(f.expiry)) e.expiry = 'Use a future date as MM/YY.';
            if (!/^\d{3}$/.test(f.cvv)) e.cvv = 'Enter a 3-digit CVV.';
            break;
        case 'mobile_wallet': {
            const provider = getMobileProvider(f.mobileProvider);
            const cleanPhone = digits(f.mobilePhone);
            if (!provider) {
                e.mobileProvider = 'Please select a mobile wallet provider (Vodafone, Etisalat, Orange, or WE).';
            }
            if (provider && !provider.regex.test(cleanPhone)) {
                e.mobilePhone = `${provider.name} numbers must be 11 digits starting with ${provider.prefix}.`;
            } else if (!provider && !/^01[0125]\d{8}$/.test(cleanPhone)) {
                e.mobilePhone = 'Mobile wallet numbers must be 11 digits starting with 010, 011, 012, or 015.';
            }
            break;
        }
        case 'wallet':
            if (!canAfford) e.wallet = 'Top up your wallet or choose Visa Card, Mobile Wallet, or Cash to continue.';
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
    const current = METHODS.find((m) => m.id === value) || METHODS[0];
    const CurrentIcon = current.icon;

    useEffect(() => {
        if (!open) return undefined;
        const away = (e) => !root.current?.contains(e.target) && setOpen(false);
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [open]);

    const openMenu = () => {
        setActive(Math.max(0, METHODS.findIndex((m) => m.id === value)));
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
function PaymentPanel({
    amount,
    currency,
    walletBalance,
    defaultMethod = 'wallet',
    discountCode: initialDiscount = '',
    checkoutType = null,
    onClose,
    onPay,
}) {
    const resolvedDefault = METHODS.some((m) => m.id === defaultMethod) ? defaultMethod : 'wallet';
    const [method, setMethod] = useState(resolvedDefault);
    const [discountCode, setDiscountCode] = useState(initialDiscount);
    const [promoState, setPromoState] = useState({ checking: false, applied: null, error: '' });
    const [submitted, setSubmitted] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const [f, setF] = useState({
        holder: '', number: '', expiry: '', cvv: '', mobilePhone: '', mobileProvider: '',
    });
    const panel = useRef(null);

    const set = (key) => (e) => setF((s) => ({ ...s, [key]: e.target.value }));
    const setFmt = (key, fn) => (e) => setF((s) => ({ ...s, [key]: fn(e.target.value) }));

    const effectiveAmount = promoState.applied ? Number(promoState.applied.discountedTotal) : Number(amount);
    const canAfford = walletBalance >= effectiveAmount;
    const shortBy = Math.max(0, Number((effectiveAmount - walletBalance).toFixed(2)));
    const errors = useMemo(
        () => validate(method, f, { canAfford }),
        [method, f, canAfford],
    );
    const selectedMobileProvider = getMobileProvider(f.mobileProvider);
    const show = (k) => {
        if (method === 'mobile_wallet') {
            if (k === 'mobileProvider') return (submitted || f.mobilePhone.length > 0) ? errors[k] : undefined;
            if (k === 'mobilePhone') return (submitted || f.mobilePhone.length > 0) ? errors[k] : undefined;
        }
        return submitted ? errors[k] : undefined;
    };
    const mobileWalletInvalid =
        method === 'mobile_wallet' && Boolean(errors.mobileProvider || errors.mobilePhone);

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

    const handleApplyCode = async () => {
        const clean = discountCode.trim().toUpperCase();
        if (!clean) {
            setPromoState({ checking: false, applied: null, error: '' });
            return;
        }
        if (typeof window.TripleG1D_API?.validateDiscountCode !== 'function') return;

        setPromoState({ checking: true, applied: null, error: '' });
        setFailure('');
        try {
            const res = await window.TripleG1D_API.validateDiscountCode(clean, amount, checkoutType);
            setPromoState({
                checking: false,
                applied: {
                    code: res.code || clean,
                    discountPercent: Number(res.discountPercent || 0),
                    discountAmount: Number(res.discountAmount || 0),
                    discountedTotal: Number(res.discountedTotal ?? amount),
                    offerTitle: res.offerTitle || 'Discount Offer',
                },
                error: '',
            });
        } catch (err) {
            setPromoState({
                checking: false,
                applied: null,
                error: err?.message || 'Invalid or ineligible discount code.',
            });
        }
    };

    const handlePay = async () => {
        setSubmitted(true);
        setFailure('');
        if (Object.keys(errors).length) return;

        const cleanMobilePhone = method === 'mobile_wallet' ? digits(f.mobilePhone) : null;
        const mobileWalletProvider = method === 'mobile_wallet' ? (selectedMobileProvider?.code || null) : null;
        const details = {
            card: { holder: f.holder.trim(), last4: digits(f.number).slice(-4), expiry: f.expiry },
            mobile_wallet: {
                phone: cleanMobilePhone,
                mobileWalletPhone: cleanMobilePhone,
                provider: mobileWalletProvider,
                mobileWalletProvider,
                providerName: selectedMobileProvider?.name || null,
            },
            wallet: {},
            cash: {},
        }[method] || {};

        const paymentMethod =
            method === 'card'
                ? 'CARD'
                : method === 'cash'
                    ? 'CASH'
                    : method === 'mobile_wallet'
                        ? 'MOBILE_WALLET'
                        : 'UNIVERSITY_CREDIT';

        try {
            setBusy(true);
            if (method === 'mobile_wallet' && mobileWalletProvider && cleanMobilePhone) {
                window.TripleG1D_API?.setPendingMobileWallet?.(mobileWalletProvider, cleanMobilePhone);
            }
            await onPay?.({
                method,
                paymentMethod,
                mobileWalletPhone: cleanMobilePhone,
                mobileWalletProvider,
                amount: effectiveAmount,
                currency,
                details,
                discountCode: discountCode.trim() ? discountCode.trim().toUpperCase() : null,
            });
        } catch (err) {
            setFailure(err?.message || 'Payment could not be completed. Please try again.');
        } finally {
            window.TripleG1D_API?.clearPendingMobileWallet?.();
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

                {/* method body – one of four */}
                <div className="pay-modal__body" key={method}>
                    {method === 'card' && (
                        <>
                            <Field label="Cardholder name" error={show('holder')}>
                                <input className="pay-input" autoComplete="cc-name" placeholder="Name on card"
                                    value={f.holder} onChange={set('holder')} />
                            </Field>
                            <Field label="Visa card number" error={show('number')}>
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
                                <Field label="CVV (3 digits)" error={show('cvv')}>
                                    <input className="pay-input pay-input--mono" inputMode="numeric" autoComplete="cc-csc"
                                        type="password" placeholder="•••" maxLength={3}
                                        value={f.cvv} onChange={setFmt('cvv', (v) => digits(v).slice(0, 3))} />
                                </Field>
                            </div>
                        </>
                    )}

                    {method === 'mobile_wallet' && (
                        <>
                            <div className="pay-field">
                                <span className="pay-field__label">Select mobile wallet provider</span>
                                <div className="pay-chips" role="group" aria-label="Mobile wallet provider">
                                    {MOBILE_PROVIDERS.map((p) => (
                                        <button
                                            key={p.code}
                                            type="button"
                                            aria-pressed={f.mobileProvider === p.code}
                                            className={`pay-chip${f.mobileProvider === p.code ? ' is-on' : ''}`}
                                            onClick={() => {
                                                setF((s) => ({ ...s, mobileProvider: p.code }));
                                                setFailure('');
                                            }}
                                        >
                                            {p.chipLabel}
                                        </button>
                                    ))}
                                </div>
                                {show('mobileProvider') && (
                                    <span className="pay-field__error" role="alert">{show('mobileProvider')}</span>
                                )}
                            </div>
                            <Field
                                label={
                                    selectedMobileProvider
                                        ? `${selectedMobileProvider.name} number (11 digits · starts with ${selectedMobileProvider.prefix})`
                                        : 'Mobile wallet number (11 digits)'
                                }
                                error={show('mobilePhone')}
                            >
                                <input
                                    className="pay-input pay-input--mono"
                                    inputMode="numeric"
                                    maxLength={11}
                                    placeholder={selectedMobileProvider ? `${selectedMobileProvider.prefix}XXXXXXXX` : 'Select a provider first'}
                                    value={f.mobilePhone}
                                    onChange={(e) => {
                                        setF((s) => ({ ...s, mobilePhone: digits(e.target.value).slice(0, 11) }));
                                        setFailure('');
                                    }}
                                />
                            </Field>
                            <p className="pay-hint">
                                {selectedMobileProvider
                                    ? `Enter your 11-digit ${selectedMobileProvider.name} number starting with ${selectedMobileProvider.prefix}. Your university wallet balance will not be deducted.`
                                    : 'Choose Vodafone (010), Etisalat (011), Orange (012), or WE (015) and enter your 11-digit number.'}
                            </p>
                        </>
                    )}

                    {method === 'wallet' && (
                        <>
                            <div className="pay-balance">
                                <div>
                                    <span className="pay-balance__label">Current wallet balance</span>
                                    <strong className="pay-balance__value">
                                        {currency} {walletBalance.toLocaleString('en-US')}
                                    </strong>
                                </div>
                                <Wallet size={26} strokeWidth={1.8} />
                            </div>

                            {canAfford ? (
                                <div className="pay-notice pay-notice--ok" role="status">
                                    <CheckCircle2 size={18} />
                                    <span>Deduction: −{currency} {effectiveAmount} (sufficient balance)</span>
                                </div>
                            ) : (
                                <div className="pay-notice pay-notice--bad" role="alert">
                                    <AlertCircle size={18} />
                                    <span>Insufficient balance. Top up at least {currency} {shortBy} or choose Visa Card, Mobile Wallet, or Cash.</span>
                                </div>
                            )}
                        </>
                    )}

                    {method === 'cash' && (
                        <>
                            <div className="pay-info">
                                <Info size={18} />
                                <p>
                                    Your reservation is held for <b>30 minutes</b> before kickoff. Pay in cash and check in at
                                    the reception turnstile.
                                </p>
                                <div className="pay-info__where">
                                    <Store size={15} />
                                    <span>Front Pavilion Counter · Pay at Venue on arrival.</span>
                                </div>
                            </div>
                            <p className="pay-hint pay-hint--center">Your member badge is scanned on arrival at the gate.</p>
                        </>
                    )}

                    {/* offer code claimed on the Rewards page: checked against checkoutType & applied across all payment methods */}
                    {amount > 0 && (
                        <div className="pay-field">
                            <span className="pay-field__label">Discount code (optional)</span>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <input
                                    className="pay-input pay-input--mono"
                                    style={{ flex: 1 }}
                                    autoComplete="off"
                                    spellCheck={false}
                                    placeholder="Enter your offer code"
                                    value={discountCode}
                                    onChange={(e) => {
                                        setDiscountCode(e.target.value.toUpperCase());
                                        setPromoState({ checking: false, applied: null, error: '' });
                                        setFailure('');
                                    }}
                                />
                                <button
                                    type="button"
                                    className="pay-chip"
                                    style={{ padding: '0 .9rem', whiteSpace: 'nowrap' }}
                                    disabled={promoState.checking || !discountCode.trim()}
                                    onClick={handleApplyCode}
                                >
                                    {promoState.checking ? 'Checking…' : 'Apply'}
                                </button>
                            </div>
                            {promoState.error && (
                                <span className="pay-field__error" role="alert">{promoState.error}</span>
                            )}
                            {promoState.applied && (
                                <div className="pay-notice pay-notice--ok" role="status">
                                    <CheckCircle2 size={16} />
                                    <span>
                                        Code <b>{promoState.applied.code}</b> applied ({promoState.applied.discountPercent}% off · −{currency} {promoState.applied.discountAmount.toFixed(2)})
                                    </span>
                                </div>
                            )}
                        </div>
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
                        <strong className="pay-modal__total">
                            {effectiveAmount === 0 && amount === 0 ? 'Free' : `${currency} ${effectiveAmount}`}
                        </strong>
                    </div>
                    <button
                        type="button"
                        className="pay-modal__pay"
                        onClick={handlePay}
                        disabled={busy || (method === 'wallet' && !canAfford) || mobileWalletInvalid}
                    >
                        {busy ? <Loader2 size={18} className="pay-spin" /> : isCash ? 'Book with cash' : effectiveAmount === 0 ? 'Confirm' : 'Pay'}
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
 *  checkoutType  string   – 'BOOKING' | 'PROGRAM' | 'EVENT' | 'TOURNAMENT'
 *  onClose()     called on X, backdrop click or Esc
 *  onPay({ method, paymentMethod, mobileWalletPhone, amount, currency, details, discountCode })
 */
export default function PaymentModal({
    open,
    amount = 600,
    currency = 'EGP',
    walletBalance = 0,
    defaultMethod = 'wallet',
    discountCode = '',
    checkoutType = null,
    onClose,
    onPay,
}) {
    if (!open) return null;                // unmounting resets all form state
    return (
        <PaymentPanel
            amount={amount}
            currency={currency}
            walletBalance={walletBalance}
            defaultMethod={defaultMethod}
            discountCode={discountCode}
            checkoutType={checkoutType}
            onClose={onClose}
            onPay={onPay}
        />
    );
}