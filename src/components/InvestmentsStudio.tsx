import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Plus,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AccountWallet,
  CurrencyConfig,
  InvestmentBucketId,
  InvestmentHolding,
  PaymentChannel,
} from '../types/folio';
import {
  INVESTMENT_BUCKETS,
  PAYMENT_CHANNELS,
  QUICK_INSTRUMENTS,
} from '../data/defaultLedger';
import { formatMoney } from '../utils/storage';
import { OdometerAmount } from './OdometerAmount';

interface InvestmentsStudioProps {
  investments: InvestmentHolding[];
  accounts: AccountWallet[];
  currency: CurrencyConfig;
  autoOpenNew?: boolean;
  onClearAutoOpen?: () => void;
  onCreateHolding: (params: {
    name: string;
    bucket: InvestmentBucketId;
    instrument: string;
    emoji: string;
    investedAmount: number;
    note?: string;
    deductFromAccountId?: string;
    channel: PaymentChannel;
  }) => void;
  onTopUpHolding: (params: {
    holdingId: string;
    amount: number;
    fromAccountId: string;
    channel: PaymentChannel;
  }) => void;
  onRedeemHolding: (params: {
    holdingId: string;
    amount: number;
    toAccountId: string;
    channel: PaymentChannel;
  }) => void;
  onDeleteHolding: (holdingId: string) => void;
}

function polar(cx: number, cy: number, r: number, a: number) {
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function describeArcSegment(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const span = Math.max(0.02, endAngle - startAngle - 0.05);
  const s = startAngle + 0.025;
  const e = s + span;
  const large = e - s > Math.PI ? 1 : 0;
  const p1 = polar(cx, cy, r, s);
  const p2 = polar(cx, cy, r, e);
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p2.x.toFixed(
    2
  )} ${p2.y.toFixed(2)}`;
}

/**
 * Simple & Fast Investments Tracker:
 * Focused purely on Total Invested, What it went into (FD, RD, Shares, Bonds, SIP),
 * and Which Wallet it went from—zero return/gain % guesswork or market-price maintenance.
 */
export const InvestmentsStudio: React.FC<InvestmentsStudioProps> = ({
  investments,
  accounts,
  currency,
  autoOpenNew,
  onClearAutoOpen,
  onCreateHolding,
  onTopUpHolding,
  onRedeemHolding,
  onDeleteHolding,
}) => {
  const [bucketFilter, setBucketFilter] = useState<'all' | InvestmentBucketId>('all');
  const [creating, setCreating] = useState(false);

  // Fast 1-Tap Instrument Picker + Amount + Source Wallet
  const [selectedInstIdx, setSelectedInstIdx] = useState(0);
  const [amountInput, setAmountInput] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [deductWallet, setDeductWallet] = useState(true);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [channel, setChannel] = useState<PaymentChannel>('bank_transfer');

  // Inline Add More / Withdraw drawer on a card
  const [activeAction, setActiveAction] = useState<{
    holdingId: string;
    mode: 'topup' | 'redeem';
  } | null>(null);
  const [actionAmount, setActionAmount] = useState('');
  const [actionAccountId, setActionAccountId] = useState(accounts[0]?.id ?? '');

  useEffect(() => {
    if (autoOpenNew) {
      setCreating(true);
      onClearAutoOpen?.();
    }
  }, [autoOpenNew]);

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const summary = useMemo(() => {
    let totalInvested = 0;
    const byBucket = new Map<InvestmentBucketId, number>();
    const bySource = new Map<string, number>();

    for (const h of investments) {
      totalInvested += h.investedAmount;
      byBucket.set(h.bucket, (byBucket.get(h.bucket) ?? 0) + h.investedAmount);

      const srcName = h.sourceAccountId
        ? accountMap.get(h.sourceAccountId) ?? h.sourceLabel?.replace(/^From\s+/i, '') ?? 'Bank'
        : h.sourceLabel?.replace(/^From\s+/i, '') ?? 'Bank';
      bySource.set(srcName, (bySource.get(srcName) ?? 0) + h.investedAmount);
    }

    let cursor = -Math.PI / 2;
    const segments = INVESTMENT_BUCKETS.map((b) => {
      const val = byBucket.get(b.id) ?? 0;
      const share = totalInvested > 0 ? val / totalInvested : 0;
      const start = cursor;
      const end = cursor + share * Math.PI * 2;
      cursor = end;
      return { ...b, value: val, share, start, end };
    });

    const sourceBreakdown = Array.from(bySource.entries()).sort((a, b) => b[1] - a[1]);

    return {
      totalInvested: Math.round(totalInvested * 100) / 100,
      segments,
      sourceBreakdown,
    };
  }, [investments, accountMap]);

  const visibleHoldings = useMemo(() => {
    const list =
      bucketFilter === 'all'
        ? investments
        : investments.filter((h) => h.bucket === bucketFilter);
    return list.slice().sort((a, b) => b.investedAmount - a.investedAmount);
  }, [investments, bucketFilter]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const invAmt = parseFloat(amountInput);
    if (!Number.isFinite(invAmt) || invAmt <= 0) return;

    const chosen = QUICK_INSTRUMENTS[selectedInstIdx] ?? QUICK_INSTRUMENTS[0];
    const finalName = name.trim() || chosen.name;

    onCreateHolding({
      name: finalName,
      bucket: chosen.bucket,
      instrument: chosen.name,
      emoji: chosen.emoji,
      investedAmount: Math.round(invAmt * 100) / 100,
      note: note.trim() || undefined,
      deductFromAccountId: deductWallet ? accountId : undefined,
      channel,
    });

    setName('');
    setAmountInput('');
    setNote('');
    setCreating(false);
  };

  const openCardAction = (h: InvestmentHolding, mode: 'topup' | 'redeem') => {
    if (activeAction?.holdingId === h.id && activeAction?.mode === mode) {
      setActiveAction(null);
      return;
    }
    setActiveAction({ holdingId: h.id, mode });
    setActionAccountId(h.sourceAccountId ?? accounts[0]?.id ?? '');
    setActionAmount(mode === 'redeem' ? String(h.investedAmount) : '');
  };

  const handleCardActionSubmit = (e: React.FormEvent, h: InvestmentHolding) => {
    e.preventDefault();
    if (!activeAction) return;
    const val = parseFloat(actionAmount);
    if (!Number.isFinite(val) || val <= 0) return;

    if (activeAction.mode === 'topup') {
      onTopUpHolding({
        holdingId: h.id,
        amount: Math.round(val * 100) / 100,
        fromAccountId: actionAccountId,
        channel: 'bank_transfer',
      });
    } else {
      onRedeemHolding({
        holdingId: h.id,
        amount: Math.round(val * 100) / 100,
        toAccountId: actionAccountId,
        channel: 'bank_transfer',
      });
    }
    setActiveAction(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* TOP SUMMARY: TOTAL INVESTED + WHERE IT WENT FROM */}
      <section className="editorial-hero-row">
        <div className="editorial-balance-sheet">
          <div>
            <div className="paper-label-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="editorial-kicker">
                <TrendingUp size={14} color="#0E7C7B" />
                Total Invested
              </span>

              <button
                type="button"
                className="paper-icon-btn"
                style={{ background: '#171614', color: '#ffffff', borderColor: '#171614' }}
                onClick={() => setCreating((v) => !v)}
              >
                {creating ? <X size={13} /> : <Plus size={13} />}
                <span>{creating ? 'Close' : 'Add Investment'}</span>
              </button>
            </div>

            <div className="editorial-giant-figure">
              <OdometerAmount value={summary.totalInvested} currency={currency} />
            </div>
          </div>

          {/* Clean Source-Wallet Origin Breakdown ("From where it went") */}
          <div className="editorial-trio-ledger" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
            {summary.sourceBreakdown.length === 0 ? (
              <div className="trio-stat">
                <span className="trio-stat-label">Funded From</span>
                <div className="trio-stat-val" style={{ fontSize: 15, color: '#6E6A61' }}>
                  No entries yet
                </div>
              </div>
            ) : (
              summary.sourceBreakdown.slice(0, 3).map(([srcName, amt]) => (
                <div key={srcName} className="trio-stat">
                  <span className="trio-stat-label">From {srcName}</span>
                  <div className="trio-stat-val invest">
                    <OdometerAmount value={amt} currency={currency} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Asset Split Ring (Deposits FD/RD, Shares, Bonds, Funds) */}
        <div className="studio-sheet-card invest-allocation-card">
          <div className="invest-ring-wrap">
            <svg viewBox="0 0 180 180" width="164" height="164">
              <circle
                cx="90"
                cy="90"
                r="68"
                fill="none"
                stroke="rgba(23,22,20,0.08)"
                strokeWidth="15"
              />
              {summary.segments
                .filter((seg) => seg.share > 0.005)
                .map((seg) => (
                  <motion.path
                    key={seg.id}
                    d={
                      seg.share >= 0.995
                        ? describeArcSegment(90, 90, 68, -Math.PI / 2, Math.PI * 1.49)
                        : describeArcSegment(90, 90, 68, seg.start, seg.end)
                    }
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={bucketFilter === seg.id ? 19 : 15}
                    strokeLinecap="round"
                    style={{ cursor: 'pointer' }}
                    initial={{ opacity: 0 }}
                    animate={{
                      opacity:
                        bucketFilter === 'all' || bucketFilter === seg.id ? 1 : 0.3,
                    }}
                    onClick={() =>
                      setBucketFilter(bucketFilter === seg.id ? 'all' : seg.id)
                    }
                  />
                ))}
              <text
                x="90"
                y="85"
                textAnchor="middle"
                fontSize="10.5"
                fontWeight={600}
                fill="#6E6A61"
              >
                ITEMS
              </text>
              <text
                x="90"
                y="104"
                textAnchor="middle"
                fontSize="18"
                fontWeight={700}
                fill="#171614"
              >
                {investments.length}
              </text>
            </svg>
          </div>

          <div className="invest-buckets-legend">
            {summary.segments.map((seg) => {
              const active = bucketFilter === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  className={`invest-bucket-row ${active ? 'active' : ''}`}
                  onClick={() => setBucketFilter(active ? 'all' : seg.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="invest-dot"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span style={{ fontWeight: 600, fontSize: 12.5 }}>{seg.name}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>
                      {formatMoney(seg.value, currency)}
                    </strong>
                    <span
                      style={{
                        fontSize: 11,
                        color: '#6E6A61',
                        minWidth: 32,
                        textAlign: 'right',
                      }}
                    >
                      {(seg.share * 100).toFixed(0)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAST 3-SECOND NEW INVESTMENT COMPOSER */}
      <AnimatePresence>
        {creating && (
          <motion.form
            className="studio-sheet-card invest-creator-sheet"
            onSubmit={handleCreateSubmit}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <div className="paper-label-row">
              <span className="paper-field-label">1. Pick Type</span>
              <button
                type="button"
                className="paper-text-btn"
                onClick={() => setCreating(false)}
              >
                Close
              </button>
            </div>

            <div className="paper-chip-wrap">
              {QUICK_INSTRUMENTS.map((inst, idx) => (
                <button
                  key={inst.name}
                  type="button"
                  className={`paper-choice-chip ${
                    selectedInstIdx === idx ? 'selected' : ''
                  }`}
                  onClick={() => setSelectedInstIdx(idx)}
                >
                  <span>{inst.emoji}</span>
                  <span>{inst.name}</span>
                </button>
              ))}
            </div>

            <div className="invest-fast-3col">
              <div>
                <span className="paper-field-label">
                  2. Amount ({currency.symbol})
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  className="paper-input"
                  style={{ marginTop: 5, fontWeight: 700, fontSize: 15 }}
                  placeholder="0.00"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              <div>
                <span className="paper-field-label">3. Label (Optional)</span>
                <input
                  type="text"
                  className="paper-input"
                  style={{ marginTop: 5 }}
                  placeholder={`Defaults to "${QUICK_INSTRUMENTS[selectedInstIdx]?.name}"`}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div>
                <span className="paper-field-label">Short Note (Optional)</span>
                <input
                  type="text"
                  className="paper-input"
                  style={{ marginTop: 5 }}
                  placeholder="e.g. SBI 1 Yr / Monthly"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            <div className="invest-funding-bar">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="paper-field-label" style={{ marginRight: 4 }}>
                  From Where:
                </span>
                <button
                  type="button"
                  className={`period-tag-btn ${deductWallet ? 'active' : ''}`}
                  onClick={() => setDeductWallet(true)}
                >
                  From Wallet
                </button>
                <button
                  type="button"
                  className={`period-tag-btn ${!deductWallet ? 'active' : ''}`}
                  onClick={() => setDeductWallet(false)}
                >
                  Already Invested Earlier
                </button>

                {deductWallet && (
                  <>
                    <select
                      className="paper-select"
                      style={{ width: 'auto', minWidth: 155 }}
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatMoney(a.balance, currency)})
                        </option>
                      ))}
                    </select>

                    <select
                      className="paper-select"
                      style={{ width: 'auto' }}
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as PaymentChannel)}
                    >
                      {PAYMENT_CHANNELS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.short}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              <button
                type="submit"
                className="paper-icon-btn"
                style={{
                  background: '#0E7C7B',
                  color: '#ffffff',
                  borderColor: '#0E7C7B',
                  height: 36,
                  padding: '0 18px',
                }}
              >
                <Check size={14} />
                <span>Save Investment</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* CLEAN, EVEN 2-COLUMN INVESTMENTS LIST */}
      <section className="studio-sheet-card">
        <div className="sheet-header">
          <div>
            <h3 className="sheet-title">Where Money Is Invested</h3>
            <span className="sheet-subtitle">
              Total parked per asset &amp; which wallet funded it
            </span>
          </div>

          <div className="editorial-period-row">
            <button
              type="button"
              className={`period-tag-btn ${bucketFilter === 'all' ? 'active' : ''}`}
              onClick={() => setBucketFilter('all')}
            >
              All ({investments.length})
            </button>
            {INVESTMENT_BUCKETS.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`period-tag-btn ${bucketFilter === b.id ? 'active' : ''}`}
                onClick={() => setBucketFilter(b.id)}
              >
                {b.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        {visibleHoldings.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 12px', color: '#6E6A61' }}>
            <strong>No investments recorded yet.</strong>
            <div style={{ fontSize: 12.5, marginTop: 4 }}>
              Click &ldquo;Add Investment&rdquo; above to log an FD, RD, Shares, or Bond.
            </div>
          </div>
        ) : (
          <div className="holdings-even-grid">
            {visibleHoldings.map((h) => {
              const bMeta =
                INVESTMENT_BUCKETS.find((b) => b.id === h.bucket) ??
                INVESTMENT_BUCKETS[0];
              const cardAct =
                activeAction?.holdingId === h.id ? activeAction.mode : null;
              const originText =
                h.sourceLabel ??
                (h.sourceAccountId && accountMap.get(h.sourceAccountId)
                  ? `From ${accountMap.get(h.sourceAccountId)}`
                  : 'From Bank');

              return (
                <motion.div
                  layout
                  key={h.id}
                  className="holding-paper-card compact-holding-card"
                  transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                >
                  <div className="holding-top-row" style={{ alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                      <span
                        className="holding-emoji-badge"
                        style={{ backgroundColor: bMeta.tint }}
                      >
                        {h.emoji}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="holding-title">{h.name}</div>
                        <div className="holding-submeta">
                          <span
                            className="holding-type-pill"
                            style={{
                              backgroundColor: bMeta.tint,
                              color: bMeta.color,
                            }}
                          >
                            {h.instrument}
                          </span>
                          <span>· {originText}</span>
                          {h.note && <span>· {h.note}</span>}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <strong className="holding-invested-figure">
                        {formatMoney(h.investedAmount, currency)}
                      </strong>
                      <button
                        type="button"
                        className="receipt-del-btn"
                        style={{ opacity: 0.7 }}
                        title={`Delete ${h.name}`}
                        onClick={() => onDeleteHolding(h.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="holding-actions-2col">
                    <button
                      type="button"
                      className={`paper-icon-btn holding-act-btn ${
                        cardAct === 'topup' ? 'active-act' : ''
                      }`}
                      onClick={() => openCardAction(h, 'topup')}
                    >
                      <ArrowUpRight size={12} />
                      <span>Add More</span>
                    </button>

                    <button
                      type="button"
                      className={`paper-icon-btn holding-act-btn ${
                        cardAct === 'redeem' ? 'active-act' : ''
                      }`}
                      onClick={() => openCardAction(h, 'redeem')}
                    >
                      <ArrowDownLeft size={12} />
                      <span>Withdraw to Wallet</span>
                    </button>
                  </div>

                  <AnimatePresence>
                    {cardAct && (
                      <motion.form
                        className="holding-inline-drawer"
                        onSubmit={(e) => handleCardActionSubmit(e, h)}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                      >
                        <div className="holding-drawer-row">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0.01"
                            className="paper-input"
                            placeholder={
                              cardAct === 'topup'
                                ? 'Amount to add...'
                                : 'Amount back to wallet...'
                            }
                            value={actionAmount}
                            onChange={(e) => setActionAmount(e.target.value)}
                            autoFocus
                            required
                          />

                          <select
                            className="paper-select"
                            value={actionAccountId}
                            onChange={(e) => setActionAccountId(e.target.value)}
                          >
                            {accounts.map((a) => (
                              <option key={a.id} value={a.id}>
                                {cardAct === 'topup' ? 'From: ' : 'To: '}
                                {a.name}
                              </option>
                            ))}
                          </select>

                          <button
                            type="submit"
                            className="paper-icon-btn"
                            style={{
                              background: '#171614',
                              color: '#fff',
                              flexShrink: 0,
                            }}
                          >
                            {cardAct === 'topup' ? 'Invest' : 'Credit'}
                          </button>
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
