import React, { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  FilterX,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  AccountWallet,
  CategoryNode,
  CurrencyConfig,
  FlowKind,
  FolioTransaction,
} from '../types/folio';
import { PAYMENT_CHANNELS, TRANSFER_SUBTYPES } from '../data/defaultLedger';
import { formatMoney, formatShortDate } from '../utils/storage';

interface ReceiptTapeProps {
  transactions: FolioTransaction[];
  accounts: AccountWallet[];
  categories: CategoryNode[];
  currency: CurrencyConfig;
  selectedCategoryId: string | null;
  selectedAccountId: string | null;
  onClearExternalFilters: () => void;
  onEditTransaction?: (tx: FolioTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  compactLimit?: number;
  onOpenFullJournal?: () => void;
}

/**
 * Even-Height Receipt Panel:
 * Every row has the exact same 2-line structure and fixed 62px height—no tall wrapping multi-pill rows
 * vs thin 1-line rows—and stretches evenly to match its side-by-side Categories & Splits panel.
 */
export const TransactionFeed: React.FC<ReceiptTapeProps> = ({
  transactions,
  accounts,
  categories,
  currency,
  selectedCategoryId,
  selectedAccountId,
  onClearExternalFilters,
  onEditTransaction,
  onDeleteTransaction,
  compactLimit,
  onOpenFullJournal,
}) => {
  const [kindFilter, setKindFilter] = useState<'all' | FlowKind>('all');
  const [search, setSearch] = useState('');

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const channelMap = useMemo(() => new Map(PAYMENT_CHANNELS.map((c) => [c.id, c.short])), []);
  const subtypeMap = useMemo(() => new Map(TRANSFER_SUBTYPES.map((t) => [t.id, t.label])), []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (kindFilter !== 'all' && tx.kind !== kindFilter) return false;
      if (selectedCategoryId && tx.categoryId !== selectedCategoryId) return false;
      if (selectedAccountId) {
        const hit =
          tx.accountId === selectedAccountId ||
          tx.fromAccountId === selectedAccountId ||
          tx.toAccountId === selectedAccountId;
        if (!hit) return false;
      }
      if (q) {
        const cat = categoryMap.get(tx.categoryId ?? '')?.name ?? '';
        const splits = (tx.splits ?? []).map((s) => s.subItemName).join(' ');
        if (!`${tx.title} ${cat} ${splits} ${tx.note ?? ''}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, kindFilter, selectedCategoryId, selectedAccountId, search, categoryMap]);

  const visible = compactLimit ? filtered.slice(0, compactLimit) : filtered;

  return (
    <div className="studio-sheet-card receipts-panel-even" data-folio-anchor="ledger-feed">
      <div className="sheet-header">
        <div>
          <h3 className="sheet-title">Receipts</h3>
          <span className="sheet-subtitle">
            {filtered.length} entries · Tap any row to edit
          </span>
        </div>

        {compactLimit && onOpenFullJournal ? (
          <button type="button" className="period-tag-btn" onClick={onOpenFullJournal}>
            View All →
          </button>
        ) : (
          <div className="editorial-period-row">
            {(['all', 'spending', 'received', 'investment', 'transfer'] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`period-tag-btn ${kindFilter === k ? 'active' : ''}`}
                onClick={() => setKindFilter(k)}
              >
                {k === 'all'
                  ? 'All'
                  : k === 'spending'
                  ? 'Spent'
                  : k === 'received'
                  ? 'Received'
                  : k === 'investment'
                  ? 'Invested'
                  : 'Transfers'}
              </button>
            ))}
          </div>
        )}
      </div>

      {!compactLimit && (
        <div style={{ marginBottom: 14 }}>
          <input
            type="text"
            className="paper-input"
            style={{ maxWidth: 280 }}
            placeholder="Search milk, AI, books..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {(selectedCategoryId || selectedAccountId) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#EAEFFD',
            padding: '6px 11px',
            borderRadius: 10,
            marginBottom: 10,
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          <span>
            {selectedCategoryId && categoryMap.get(selectedCategoryId)?.name}{' '}
            {selectedAccountId && accountMap.get(selectedAccountId)?.name}
          </span>
          <button type="button" className="paper-text-btn" onClick={onClearExternalFilters}>
            <FilterX size={13} />
            Clear
          </button>
        </div>
      )}

      <div className="receipt-rows-stack even-rows-stack">
        <LayoutGroup>
          <AnimatePresence initial={false}>
            {visible.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '26px 10px', color: '#6E6A61' }}>
                <strong>No entries yet</strong>
              </div>
            ) : (
              visible.map((tx) => {
                const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
                const acc = tx.accountId ? accountMap.get(tx.accountId) : undefined;
                const fromAcc = tx.fromAccountId ? accountMap.get(tx.fromAccountId) : undefined;
                const toAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;

                const singleEmoji = tx.splits?.length === 1 ? tx.splits[0].emoji : null;
                const shortDate = formatShortDate(tx.date);

                const headline =
                  tx.kind === 'transfer'
                    ? `${fromAcc?.name ?? 'Source'} → ${toAcc?.name ?? 'Target'}`
                    : tx.title;

                // Uniform 2nd line across EVERY row so all cards have identical height
                let secondLine = '';
                if (tx.kind === 'transfer') {
                  const modeName =
                    subtypeMap.get(tx.transferSubtype ?? 'upi_instant') ?? 'Transfer';
                  secondLine = `${modeName} · ${channelMap.get(tx.channel) ?? tx.channel}`;
                } else if (tx.kind === 'investment') {
                  const actLabel =
                    tx.investmentAction === 'redeem' ? 'Redeemed to' : 'Invested from';
                  secondLine = [
                    tx.instrumentType ?? 'Portfolio',
                    `${actLabel} ${acc?.name ?? 'Wallet'}`,
                    channelMap.get(tx.channel),
                  ]
                    .filter(Boolean)
                    .join(' · ');
                } else if (tx.splits && tx.splits.length > 1) {
                  secondLine = tx.splits
                    .map((sp) => `${sp.emoji} ${sp.subItemName} ${formatMoney(sp.amount, currency)}`)
                    .join('  ·  ');
                } else {
                  const parts = [
                    cat?.name,
                    acc?.name,
                    channelMap.get(tx.channel),
                  ].filter((p) => p && p.toLowerCase() !== headline.toLowerCase());
                  secondLine = parts.join(' · ');
                }

                const isEditable = tx.kind !== 'investment';

                return (
                  <motion.div
                    layout
                    key={tx.id}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                    className={`receipt-line-item uniform-receipt-row ${
                      isEditable ? 'clickable-receipt' : ''
                    }`}
                    title={isEditable ? `Click to edit · ${secondLine}` : secondLine}
                    onClick={() => {
                      if (isEditable) onEditTransaction?.(tx);
                    }}
                  >
                    <div className="receipt-compact-lead">
                      <span className={`receipt-mini-glyph ${tx.kind}`}>
                        {singleEmoji ? (
                          singleEmoji
                        ) : tx.kind === 'spending' ? (
                          <ArrowUpRight size={14} />
                        ) : tx.kind === 'received' ? (
                          <ArrowDownLeft size={14} />
                        ) : tx.kind === 'investment' ? (
                          <TrendingUp size={14} />
                        ) : (
                          <ArrowLeftRight size={13} />
                        )}
                      </span>

                      <div className="receipt-uniform-texts">
                        <div className="receipt-top-bar">
                          <span className="receipt-line-title">{headline}</span>
                          <span className="receipt-date-pill">{shortDate}</span>
                        </div>
                        <div className="receipt-second-line">{secondLine}</div>
                      </div>
                    </div>

                    <div className="receipt-line-right">
                      <span className={`receipt-amt ${tx.kind}`}>
                        {tx.kind === 'spending'
                          ? `-${formatMoney(tx.amount, currency)}`
                          : tx.kind === 'received'
                          ? `+${formatMoney(tx.amount, currency)}`
                          : tx.kind === 'investment'
                          ? tx.investmentAction === 'redeem'
                            ? `+${formatMoney(tx.amount, currency)}`
                            : `◈ ${formatMoney(tx.amount, currency)}`
                          : `⇄ ${formatMoney(tx.amount, currency)}`}
                      </span>
                      <button
                        type="button"
                        className="receipt-del-btn"
                        title="Delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTransaction(tx.id);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </LayoutGroup>
      </div>
    </div>
  );
};
