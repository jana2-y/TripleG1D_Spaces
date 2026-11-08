import '../styles/greeting.css';

export default function Greeting({ name, fullName, universityCredit, sessionCount }) {
    const text =
        sessionCount === 0
            ? <>You have <strong>no confirmed sessions</strong> lined up this week.</>
            : <>You have <strong>{sessionCount} confirmed {sessionCount === 1 ? 'session' : 'sessions'}</strong> lined up this week.</>;

    return (
        <section className="greeting">
            <span className="greeting__dot" aria-hidden="true" />
            <h1 className="greeting__title">
                Hello {name || fullName} <span className="greeting__wave" aria-hidden="true">👋</span>
            </h1>
            <p className="greeting__sub">
                {text}
                {universityCredit != null && (
                    <> · Wallet Balance: <strong>{Number(universityCredit).toFixed(2)} EGP</strong></>
                )}
            </p>
        </section>
    );
}
