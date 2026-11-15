import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Gift, Sparkles, Plus, Trash2, CheckCircle2, Ticket } from 'lucide-react';

import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PageStatus from '../../components/PageStatus';
import { Field, TextInput, SelectInput } from '../../components/AuthLayout';
import { useAsync } from '../../hooks/useAsync';
import { getCurrentUser } from '../../api/users';
import { getRewards, createRewardItem, deleteRewardItem, grantReward } from '../../api/rewards';
import { getAllUsers } from '../../api/operations';
import '../../styles/account.css';
import '../../styles/coach.css';
import '../../styles/login.css';

export default function AdminRewards() {
    const { data: user, loading: userLoading, error: userError, reload: reloadUser } = useAsync(getCurrentUser, null);
    const { data: rewardsData, loading, error, reload: reloadRewards } = useAsync(getRewards, null);
    const { data: usersList, reload: reloadUsers } = useAsync(getAllUsers, []);

    const [itemForm, setItemForm] = useState({
        title: '',
        description: '',
        pointsCost: '150',
        rewardType: 'DISCOUNT_CODE',
        rewardValue: 'VARSITY-20',
        tierRequired: 'bronze',
        stock: '100',
    });

    const [grantForm, setGrantForm] = useState({
        userId: '',
        bonusPoints: '100',
        discountCode: 'WELCOME-BACK-20',
        addCredit: '0',
    });

    const [busy, setBusy] = useState(null);
    const [notice, setNotice] = useState(null);
    const [actionError, setActionError] = useState(null);

    const items = rewardsData?.items ?? [];
    const allRedemptions = rewardsData?.allRedemptions ?? [];

    const handleCreateItem = async (e) => {
        e.preventDefault();
        setNotice(null);
        setActionError(null);
        setBusy('create-item');
        try {
            const res = await createRewardItem(itemForm);
            setNotice(res?.message || 'Reward item added to database catalog.');
            setItemForm((f) => ({ ...f, title: '', description: '' }));
            reloadRewards();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const handleDeleteItem = async (id) => {
        setNotice(null);
        setActionError(null);
        setBusy(`del-${id}`);
        try {
            await deleteRewardItem(id);
            setNotice('Reward item removed from catalog.');
            reloadRewards();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const handleGrant = async (e) => {
        e.preventDefault();
        setNotice(null);
        setActionError(null);
        const targetId = grantForm.userId || usersList[0]?.id;
        if (!targetId) return setActionError('Please select a member.');
        setBusy('grant');
        try {
            const res = await grantReward({
                userId: Number(targetId),
                bonusPoints: Number(grantForm.bonusPoints || 0),
                discountCode: grantForm.discountCode.trim(),
                addCredit: Number(grantForm.addCredit || 0),
            });
            setNotice(res?.message || 'Reward granted to user!');
            reloadUsers();
            reloadRewards();
            if (user && Number(targetId) === Number(user.id)) reloadUser();
        } catch (err) {
            setActionError(err.message);
        } finally {
            setBusy(null);
        }
    };

    const failed = userError || error;
    const retry = () => { reloadUser(); reloadRewards(); reloadUsers(); };

    return (
        <div className="acct">
            <Header user={user} homePath="/admin/home" />

            <main className="container acct__main">
                <Link to="/admin/home" className="coach__back"><ArrowLeft size={16} /> Back to Admin Console</Link>

                <div>
                    <h1 className="acct__title">Rewards &amp; Loyalty Console</h1>
                    <p className="acct__sub">
                        Manage the redeemable rewards catalog, issue welcome-back discount codes, and grant athlete bonus points.
                    </p>
                </div>

                {userLoading || loading || failed ? (
                    <PageStatus loading={userLoading || loading} error={failed} onRetry={retry} />
                ) : (
                    <>
                        {notice && (
                            <p className="auth__notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <CheckCircle2 size={18} /> {notice}
                            </p>
                        )}
                        {actionError && <p className="auth__error" role="alert">{actionError}</p>}

                        <div className="acct-grid">
                            {/* Catalog Items + Create Item */}
                            <section className="card">
                                <h2 className="acct-card__title"><Gift size={19} style={{ verticalAlign: '-3px' }} /> Rewards Catalog ({items.length})</h2>
                                <ul className="acct-list" style={{ marginBottom: '1.2rem' }}>
                                    {items.map((item) => (
                                        <li key={item.id} className="acct-row">
                                            <span className="acct-row__icon"><Sparkles size={18} /></span>
                                            <div className="acct-row__body">
                                                <strong>{item.title}</strong>
                                                <small>{item.pointsCost} pts · {item.rewardType} ({item.rewardValue}) · Stock: {item.stock}</small>
                                            </div>
                                            <button
                                                type="button"
                                                className="btn btn--danger"
                                                disabled={busy === `del-${item.id}`}
                                                onClick={() => handleDeleteItem(item.id)}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>

                                <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.7rem' }}>Add Catalog Reward</h3>
                                <form onSubmit={handleCreateItem} style={{ display: 'grid', gap: '0.7rem' }}>
                                    <div className="coach-grid">
                                        <Field label="Reward Title" htmlFor="ri-title">
                                            <TextInput id="ri-title" required value={itemForm.title} onChange={(e) => setItemForm((f) => ({ ...f, title: e.target.value }))} />
                                        </Field>
                                        <Field label="Points Cost" htmlFor="ri-pts">
                                            <TextInput id="ri-pts" type="number" min="10" required value={itemForm.pointsCost} onChange={(e) => setItemForm((f) => ({ ...f, pointsCost: e.target.value }))} />
                                        </Field>
                                        <Field label="Reward Type" htmlFor="ri-type">
                                            <SelectInput id="ri-type" value={itemForm.rewardType} onChange={(e) => setItemForm((f) => ({ ...f, rewardType: e.target.value }))}>
                                                <option value="DISCOUNT_CODE">Discount Code</option>
                                                <option value="WALLET_CREDIT">Wallet Credit (EGP)</option>
                                                <option value="PENALTY_WAIVER">Penalty Waiver</option>
                                            </SelectInput>
                                        </Field>
                                        <Field label="Code or Credit Value" htmlFor="ri-val">
                                            <TextInput id="ri-val" required value={itemForm.rewardValue} onChange={(e) => setItemForm((f) => ({ ...f, rewardValue: e.target.value }))} />
                                        </Field>
                                    </div>
                                    <Field label="Description" htmlFor="ri-desc">
                                        <TextInput id="ri-desc" required value={itemForm.description} onChange={(e) => setItemForm((f) => ({ ...f, description: e.target.value }))} />
                                    </Field>
                                    <button type="submit" className="btn btn--maroon" disabled={busy === 'create-item'}>
                                        <Plus size={16} /> {busy === 'create-item' ? 'Adding…' : 'Add Reward Item'}
                                    </button>
                                </form>
                            </section>

                            {/* Grant Points / Discount Code + Redemptions History */}
                            <div style={{ display: 'grid', gap: '1.25rem' }}>
                                <section className="card">
                                    <h2 className="acct-card__title"><Ticket size={19} style={{ verticalAlign: '-3px' }} /> Grant Points or Discount Code</h2>
                                    <form onSubmit={handleGrant} style={{ display: 'grid', gap: '0.75rem' }}>
                                        <Field label="Select Member" htmlFor="gr-user">
                                            <SelectInput
                                                id="gr-user"
                                                value={grantForm.userId || usersList[0]?.id || ''}
                                                onChange={(e) => setGrantForm((f) => ({ ...f, userId: e.target.value }))}
                                            >
                                                {usersList.map((u) => (
                                                    <option key={u.id} value={u.id}>
                                                        {u.fullName} ({u.email}) — {u.bonusPoints || 0} bonus pts
                                                    </option>
                                                ))}
                                            </SelectInput>
                                        </Field>

                                        <div className="coach-grid">
                                            <Field label="Bonus Points (+)" htmlFor="gr-pts">
                                                <TextInput
                                                    id="gr-pts"
                                                    type="number"
                                                    value={grantForm.bonusPoints}
                                                    onChange={(e) => setGrantForm((f) => ({ ...f, bonusPoints: e.target.value }))}
                                                />
                                            </Field>
                                            <Field label="Wallet Credit (+ EGP)" htmlFor="gr-cred">
                                                <TextInput
                                                    id="gr-cred"
                                                    type="number"
                                                    value={grantForm.addCredit}
                                                    onChange={(e) => setGrantForm((f) => ({ ...f, addCredit: e.target.value }))}
                                                />
                                            </Field>
                                        </div>

                                        <Field label="Discount Code (20% Off-Peak)" htmlFor="gr-code">
                                            <TextInput
                                                id="gr-code"
                                                value={grantForm.discountCode}
                                                onChange={(e) => setGrantForm((f) => ({ ...f, discountCode: e.target.value }))}
                                            />
                                        </Field>

                                        <button type="submit" className="btn btn--maroon" disabled={busy === 'grant'}>
                                            {busy === 'grant' ? 'Granting…' : 'Grant to Member'}
                                        </button>
                                    </form>
                                </section>

                                <section className="card">
                                    <h2 className="acct-card__title">Recent Member Redemptions</h2>
                                    {allRedemptions.length === 0 ? (
                                        <div className="acct-empty">No rewards redeemed yet.</div>
                                    ) : (
                                        <ul className="acct-list">
                                            {allRedemptions.slice(0, 8).map((r) => (
                                                <li key={r.id} className="acct-row">
                                                    <span className="acct-row__icon"><Gift size={18} /></span>
                                                    <div className="acct-row__body">
                                                        <strong>{r.rewardItem?.title || 'Reward'}</strong>
                                                        <small>{r.user?.fullName} · Code: {r.codeIssued}</small>
                                                    </div>
                                                    <div className="acct-row__end">
                                                        <b>−{r.pointsSpent} pts</b>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </section>
                            </div>
                        </div>
                    </>
                )}
            </main>

            <Footer />
        </div>
    );
}
