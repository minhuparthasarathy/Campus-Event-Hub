import { useState, useEffect, useCallback } from 'react';
import { Wallet, CheckCircle2, AlertCircle, Building2, Smartphone, ShieldCheck } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { fetchOrganiserPayoutSummary, validatePayoutAccountForm } from '../utils/eventPayments';
import { formatRupees } from '../utils/eventRevenue';

function PayoutAccountCard({ userId }) {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    const [payoutMethod, setPayoutMethod] = useState('upi');
    const [accountHolderName, setAccountHolderName] = useState('');
    const [upiId, setUpiId] = useState('');
    const [bankName, setBankName] = useState('');
    const [bankAccountNumber, setBankAccountNumber] = useState('');
    const [ifscCode, setIfscCode] = useState('');

    const [savedAccount, setSavedAccount] = useState(null);
    const [totals, setTotals] = useState({ grossRupees: 0, netRupees: 0, pendingRupees: 0, settledRupees: 0 });
    const [feedback, setFeedback] = useState(null);

    const loadPayoutData = useCallback(async () => {
        if (!userId) return;
        try {
            // 1. Load directly from RLS-protected organiser_payout_accounts
            const { data: accountRow } = await supabase
                .from('organiser_payout_accounts')
                .select('profile_id, payout_method, account_holder_name, upi_id, bank_name, account_number_last4, ifsc_code, verification_status, updated_at')
                .eq('profile_id', userId)
                .maybeSingle();

            if (accountRow) {
                setSavedAccount(accountRow);
                setPayoutMethod(accountRow.payout_method || 'upi');
                setAccountHolderName(accountRow.account_holder_name || '');
                setUpiId(accountRow.upi_id || '');
                setBankName(accountRow.bank_name || '');
                setIfscCode(accountRow.ifsc_code || '');
                setIsEditing(false);
            } else {
                setSavedAccount(null);
                setIsEditing(true);
            }

            // 2. Load ledger totals from payment server (best-effort if server is running)
            try {
                const summary = await fetchOrganiserPayoutSummary(supabase);
                if (summary?.totals) {
                    setTotals(summary.totals);
                }
            } catch {
                // Fallback to direct RLS read of payout_ledger if payment API is offline
                const { data: ledgerRows } = await supabase
                    .from('payout_ledger')
                    .select('gross_amount_paise, net_amount_paise, settlement_status')
                    .eq('organiser_id', userId);

                if (ledgerRows) {
                    const computed = ledgerRows.reduce((acc, row) => {
                        if (row.settlement_status === 'reversed') return acc;
                        acc.gross += row.gross_amount_paise || 0;
                        acc.net += row.net_amount_paise || 0;
                        if (row.settlement_status === 'settled') acc.settled += row.net_amount_paise || 0;
                        else acc.pending += row.net_amount_paise || 0;
                        return acc;
                    }, { gross: 0, net: 0, pending: 0, settled: 0 });

                    setTotals({
                        grossRupees: Number((computed.gross / 100).toFixed(2)),
                        netRupees: Number((computed.net / 100).toFixed(2)),
                        pendingRupees: Number((computed.pending / 100).toFixed(2)),
                        settledRupees: Number((computed.settled / 100).toFixed(2))
                    });
                }
            }
        } catch (err) {
            console.error('Failed to load payout details:', err.message);
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        if (!userId) return undefined;
        let isActive = true;
        Promise.resolve().then(() => {
            if (isActive) return loadPayoutData();
            return undefined;
        });
        return () => {
            isActive = false;
        };
    }, [userId, loadPayoutData]);

    const handleSavePayout = async (e) => {
        e.preventDefault();
        setFeedback(null);

        const validation = validatePayoutAccountForm({
            payoutMethod,
            accountHolderName,
            upiId,
            bankName,
            bankAccountNumber,
            ifscCode
        });

        if (!validation.valid) {
            setFeedback({ type: 'error', message: validation.error });
            return;
        }

        setSaving(true);
        try {
            const payload = {
                profile_id: userId,
                ...validation.record,
                verification_status: 'verified',
                updated_at: new Date().toISOString()
            };

            const { error } = await supabase
                .from('organiser_payout_accounts')
                .upsert(payload);

            if (error) throw error;

            setFeedback({ type: 'success', message: 'Payout account saved. Paid ticket proceeds will settle to this destination.' });
            setBankAccountNumber('');
            await loadPayoutData();
        } catch (err) {
            setFeedback({ type: 'error', message: err.message || 'Unable to save payout account.' });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return null;
    }

    return (
        <section className="glass-card" style={{ padding: '24px 28px', marginBottom: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 18 }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <Wallet size={18} color="var(--accent-magenta)" />
                        <h3 style={{ margin: 0, fontSize: '1.15rem' }}>Payout Account & Settlements</h3>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                        Configure where ticket proceeds for paid events are settled. Stored privately under your organiser account.
                    </p>
                </div>

                {savedAccount && !isEditing && (
                    <button
                        type="button"
                        className="button button-outline"
                        style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                        onClick={() => setIsEditing(true)}
                    >
                        Update Payout Account
                    </button>
                )}
            </div>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 12,
                marginBottom: 20
            }}>
                <div style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>Gross Collected</span>
                    <strong style={{ fontSize: '1.1rem' }}>{formatRupees(totals.grossRupees)}</strong>
                </div>
                <div style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>Pending Settlement</span>
                    <strong style={{ fontSize: '1.1rem', color: '#fbbf24' }}>{formatRupees(totals.pendingRupees)}</strong>
                </div>
                <div style={{ padding: '12px 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block' }}>Settled to Account</span>
                    <strong style={{ fontSize: '1.1rem', color: '#4ade80' }}>{formatRupees(totals.settledRupees)}</strong>
                </div>
            </div>

            {feedback && (
                <div
                    className={`form-feedback ${feedback.type === 'error' ? 'form-feedback--error' : 'form-feedback--success'}`}
                    style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}
                >
                    {feedback.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
                    <span>{feedback.message}</span>
                </div>
            )}

            {savedAccount && !isEditing ? (
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '14px 18px',
                    borderRadius: 12,
                    border: '1px solid rgba(34, 197, 94, 0.35)',
                    background: 'rgba(34, 197, 94, 0.08)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {savedAccount.payout_method === 'upi' ? <Smartphone size={20} color="#4ade80" /> : <Building2 size={20} color="#4ade80" />}
                        <div>
                            <div style={{ fontWeight: 600 }}>{savedAccount.account_holder_name}</div>
                            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                {savedAccount.payout_method === 'upi'
                                    ? `UPI ID: ${savedAccount.upi_id}`
                                    : `${savedAccount.bank_name} • A/C ****${savedAccount.account_number_last4 || ''} • IFSC ${savedAccount.ifsc_code}`}
                            </div>
                        </div>
                    </div>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700, color: '#4ade80' }}>
                        <ShieldCheck size={16} /> Ready for Paid Events
                    </span>
                </div>
            ) : (
                <form onSubmit={handleSavePayout}>
                    <div className="form-grid-2">
                        <div className="form-group">
                            <label><span>*</span>Payout Method</label>
                            <select value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value)}>
                                <option value="upi">UPI ID (Club / Coordinator UPI)</option>
                                <option value="bank_transfer">Bank Account (NEFT / IMPS)</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label><span>*</span>Account / Club Holder Name</label>
                            <input
                                type="text"
                                placeholder="e.g. CIT Coding Club"
                                required
                                value={accountHolderName}
                                onChange={(e) => setAccountHolderName(e.target.value)}
                            />
                        </div>
                    </div>

                    {payoutMethod === 'upi' ? (
                        <div className="form-group">
                            <label><span>*</span>UPI ID</label>
                            <input
                                type="text"
                                placeholder="e.g. codingclub@okicici"
                                required
                                value={upiId}
                                onChange={(e) => setUpiId(e.target.value)}
                            />
                        </div>
                    ) : (
                        <div className="form-grid-2">
                            <div className="form-group">
                                <label><span>*</span>Bank Name</label>
                                <input
                                    type="text"
                                    placeholder="e.g. State Bank of India"
                                    required
                                    value={bankName}
                                    onChange={(e) => setBankName(e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label><span>*</span>IFSC Code</label>
                                <input
                                    type="text"
                                    placeholder="e.g. SBIN0001234"
                                    required
                                    value={ifscCode}
                                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                                />
                            </div>
                            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                <label><span>*</span>Bank Account Number</label>
                                <input
                                    type="password"
                                    autoComplete="off"
                                    placeholder="9 to 18 digit account number"
                                    required
                                    value={bankAccountNumber}
                                    onChange={(e) => setBankAccountNumber(e.target.value)}
                                />
                            </div>
                        </div>
                    )}

                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                        {savedAccount && (
                            <button
                                type="button"
                                className="button button-secondary"
                                onClick={() => setIsEditing(false)}
                            >
                                Cancel
                            </button>
                        )}
                        <button type="submit" className="button button-primary" disabled={saving}>
                            {saving ? 'Saving...' : 'Save Payout Account'}
                        </button>
                    </div>
                </form>
            )}
        </section>
    );
}

export default PayoutAccountCard;
