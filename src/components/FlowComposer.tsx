import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Layers,
  Plus,
  RefreshCw,
  Repeat,
  Stamp,
  X,
} from 'lucide-react';
import {
  AccountWallet,
  CategoryNode,
  CurrencyConfig,
  FlowKind,
  FolioTransaction,
  PaymentChannel,
  RecurringFlowTemplate,
  SplitItemAllocation,
  TransferSubtype,
} from '../types/folio';
import { PAYMENT_CHANNELS, TRANSFER_SUBTYPES } from '../data/defaultLedger';
import { formatMoney } from '../utils/storage';

interface ReceiptStampComposerModalProps {
  open: boolean;
  editingTransaction?: FolioTransaction | null;
  initialPreset?: {
    kind: FlowKind;
    categoryId?: string;
    subItemId?: string;
  } | null;
  onClose: () => void;
  accounts: AccountWallet[];
  categories: CategoryNode[];
  currency: CurrencyConfig;
  onSubmitTransaction: (
    tx: Omit<FolioTransaction, 'id' | 'createdAt'>,
    recurringRule?: Omit<RecurringFlowTemplate, 'id'>
  ) => void;
  onUpdateTransaction?: (
    txId: string,
    updated: Omit<FolioTransaction, 'id' | 'createdAt'>
  ) => void;
  onAddSubItem: (categoryId: string, name: string, emoji: string) => string;
  onRemoveSubItem?: (categoryId: string, subItemId: string) => void;
  onSeparateSubItem?: (categoryId: string, subItemId: string) => void;
  onAddCategory: (flow: 'spending' | 'received', name: string, color: string) => string;
  onRemoveCategory?: (categoryId: string) => void;
}

const QUICK_EMOJIS = ['🥛', '🥦', '🍎', '🤖', '🎬', '📚', '📓', '☕', '⚡', '🚕', '🔬', '💻'];

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

type ComposerFlowKind = 'spending' | 'received' | 'transfer';

export const FlowComposer: React.FC<ReceiptStampComposerModalProps> = ({
  open,
  editingTransaction,
  initialPreset,
  onClose,
  accounts,
  categories,
  currency,
  onSubmitTransaction,
  onUpdateTransaction,
  onAddSubItem,
  onRemoveSubItem,
  onSeparateSubItem,
  onAddCategory,
  onRemoveCategory,
}) => {
  const [kind, setKind] = useState<ComposerFlowKind>('spending');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO);
  const [channel, setChannel] = useState<PaymentChannel>('upi');
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? '');

  // Transfer fields
  const [fromAccountId, setFromAccountId] = useState<string>(accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState<string>(accounts[1]?.id ?? accounts[0]?.id ?? '');
  const [transferSubtype, setTransferSubtype] = useState<TransferSubtype>('upi_instant');

  const flowCats = useMemo(
    () => categories.filter((c) => c.flow === (kind === 'received' ? 'received' : 'spending')),
    [categories, kind]
  );

  const [categoryId, setCategoryId] = useState<string>(flowCats[0]?.id ?? '');
  const activeCat = useMemo(
    () => flowCats.find((c) => c.id === categoryId) ?? flowCats[0] ?? null,
    [flowCats, categoryId]
  );

  const [isMultiSplit, setIsMultiSplit] = useState(false);
  const [singleSubId, setSingleSubId] = useState<string>('');
  const [singleAmount, setSingleAmount] = useState<string>('');
  const [multiAmounts, setMultiAmounts] = useState<Record<string, string>>({});
  const [repeatMonthly, setRepeatMonthly] = useState(false);

  const [addingSub, setAddingSub] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubEmoji, setNewSubEmoji] = useState('🥛');

  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [manageOptions, setManageOptions] = useState(false);

  const [stamping, setStamping] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStamping(false);
    setRepeatMonthly(false);

    if (editingTransaction) {
      setKind(
        editingTransaction.kind === 'investment' ? 'spending' : editingTransaction.kind
      );
      setTitle(editingTransaction.title);
      setDate(editingTransaction.date);
      setChannel(editingTransaction.channel);

      if (editingTransaction.kind === 'transfer') {
        setFromAccountId(editingTransaction.fromAccountId ?? accounts[0]?.id ?? '');
        setToAccountId(
          editingTransaction.toAccountId ?? accounts[1]?.id ?? accounts[0]?.id ?? ''
        );
        setTransferSubtype(editingTransaction.transferSubtype ?? 'upi_instant');
        setSingleAmount(String(editingTransaction.amount));
        setIsMultiSplit(false);
      } else {
        setAccountId(editingTransaction.accountId ?? accounts[0]?.id ?? '');
        if (editingTransaction.categoryId) {
          setCategoryId(editingTransaction.categoryId);
        }
        const sp = editingTransaction.splits ?? [];
        if (sp.length > 1) {
          setIsMultiSplit(true);
          const nextMap: Record<string, string> = {};
          for (const item of sp) {
            nextMap[item.subItemId] = String(item.amount);
          }
          setMultiAmounts(nextMap);
          setSingleAmount('');
        } else {
          setIsMultiSplit(false);
          setMultiAmounts({});
          if (sp.length === 1) {
            setSingleSubId(sp[0].subItemId);
          }
          setSingleAmount(String(editingTransaction.amount));
        }
      }
      return;
    }

    // Creating new entry
    setTitle('');
    setDate(todayISO());
    setSingleAmount('');
    setMultiAmounts({});
    setIsMultiSplit(false);

    if (initialPreset) {
      setKind(initialPreset.kind === 'investment' ? 'spending' : initialPreset.kind);
      if (initialPreset.categoryId) setCategoryId(initialPreset.categoryId);
      if (initialPreset.subItemId) {
        setSingleSubId(initialPreset.subItemId);
      }
    }
  }, [open, editingTransaction, initialPreset]);

  useEffect(() => {
    if (!flowCats.some((c) => c.id === categoryId)) {
      setCategoryId(flowCats[0]?.id ?? '');
    }
  }, [flowCats, categoryId]);

  useEffect(() => {
    if (activeCat && activeCat.items.length > 0) {
      if (!activeCat.items.some((i) => i.id === singleSubId)) {
        setSingleSubId(activeCat.items[0].id);
      }
    }
  }, [activeCat?.id, activeCat?.items.length]);

  const multiTotal = useMemo(() => {
    return Object.values(multiAmounts).reduce((sum, v) => {
      const n = parseFloat(v);
      return sum + (Number.isFinite(n) && n > 0 ? n : 0);
    }, 0);
  }, [multiAmounts]);

  const effectiveAmount =
    kind === 'transfer' || !isMultiSplit
      ? parseFloat(singleAmount) || 0
      : Math.round(multiTotal * 100) / 100;

  const previewLines = useMemo(() => {
    if (kind === 'transfer') {
      const fromName = accounts.find((a) => a.id === fromAccountId)?.name ?? 'Source';
      const toName = accounts.find((a) => a.id === toAccountId)?.name ?? 'Target';
      const subLabel =
        TRANSFER_SUBTYPES.find((t) => t.id === transferSubtype)?.label ?? 'Transfer';
      return [
        { label: subLabel, val: effectiveAmount },
        { label: `${fromName} → ${toName}`, val: null as number | null },
      ];
    }
    if (!activeCat) return [];
    if (isMultiSplit) {
      return activeCat.items
        .filter((it) => parseFloat(multiAmounts[it.id] ?? '') > 0)
        .map((it) => ({
          label: `${it.emoji} ${it.name}`,
          val: parseFloat(multiAmounts[it.id]) || 0,
        }));
    }
    const chosen = activeCat.items.find((i) => i.id === singleSubId) ?? activeCat.items[0];
    return chosen ? [{ label: `${chosen.emoji} ${chosen.name}`, val: effectiveAmount }] : [];
  }, [
    kind,
    accounts,
    fromAccountId,
    toAccountId,
    transferSubtype,
    activeCat,
    isMultiSplit,
    multiAmounts,
    singleSubId,
    effectiveAmount,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (effectiveAmount <= 0 || stamping) return;
    if (kind === 'transfer' && fromAccountId === toAccountId) return;

    setStamping(true);

    window.setTimeout(() => {
      if (kind === 'transfer') {
        const fromName = accounts.find((a) => a.id === fromAccountId)?.name ?? 'Source';
        const toName = accounts.find((a) => a.id === toAccountId)?.name ?? 'Target';
        const payload: Omit<FolioTransaction, 'id' | 'createdAt'> = {
          kind: 'transfer',
          amount: effectiveAmount,
          title: title.trim() || `${fromName} → ${toName}`,
          date,
          channel,
          fromAccountId,
          toAccountId,
          transferSubtype,
        };
        if (editingTransaction && onUpdateTransaction) {
          onUpdateTransaction(editingTransaction.id, payload);
        } else {
          onSubmitTransaction(payload);
        }
      } else if (activeCat) {
        let splits: SplitItemAllocation[] = [];
        if (isMultiSplit) {
          for (const it of activeCat.items) {
            const v = parseFloat(multiAmounts[it.id] ?? '');
            if (Number.isFinite(v) && v > 0) {
              splits.push({
                subItemId: it.id,
                subItemName: it.name,
                emoji: it.emoji,
                amount: Math.round(v * 100) / 100,
              });
            }
          }
        } else {
          const chosen =
            activeCat.items.find((i) => i.id === singleSubId) ?? activeCat.items[0];
          if (chosen) {
            splits = [
              {
                subItemId: chosen.id,
                subItemName: chosen.name,
                emoji: chosen.emoji,
                amount: effectiveAmount,
              },
            ];
          }
        }

        const autoTitle = splits.length === 1 ? splits[0].subItemName : activeCat.name;
        const resolvedTitle = title.trim() || autoTitle;

        const payload: Omit<FolioTransaction, 'id' | 'createdAt'> = {
          kind,
          amount: effectiveAmount,
          title: resolvedTitle,
          date,
          channel,
          accountId,
          categoryId: activeCat.id,
          splits,
        };

        if (editingTransaction && onUpdateTransaction) {
          onUpdateTransaction(editingTransaction.id, payload);
        } else {
          const parsedDay = parseInt(date.split('-')[2] ?? '1', 10) || 1;
          const stampedMonth = date.slice(0, 7);
          const recurringRule: Omit<RecurringFlowTemplate, 'id'> | undefined = repeatMonthly
            ? {
                kind,
                amount: effectiveAmount,
                title: resolvedTitle,
                channel,
                accountId,
                categoryId: activeCat.id,
                splits,
                dayOfMonth: Math.min(28, Math.max(1, parsedDay)),
                lastStampedMonth: stampedMonth,
              }
            : undefined;
          onSubmitTransaction(payload, recurringRule);
        }
      }

      setSingleAmount('');
      setMultiAmounts({});
      setTitle('');
      setRepeatMonthly(false);
      setStamping(false);
      onClose();
    }, 430);
  };

  if (!open) return null;

  const isEditing = Boolean(editingTransaction);

  return (
    <AnimatePresence>
      <motion.div
        className="composer-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="composer-studio-modal"
          initial={{ opacity: 0, y: 36, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* LEFT: Tactile Controls */}
          <form onSubmit={handleSubmit} className="composer-left-controls">
            <div className="paper-label-row">
              <h3 className="sheet-title">
                {isEditing ? 'Edit Receipt' : 'Stamp New Entry'}
              </h3>
              <button type="button" className="paper-icon-btn" onClick={onClose}>
                <X size={14} />
                <span>Close</span>
              </button>
            </div>

            <div className="paper-segmented-flow">
              <button
                type="button"
                className={`paper-flow-btn spending ${kind === 'spending' ? 'active' : ''}`}
                onClick={() => setKind('spending')}
              >
                <ArrowUpRight size={15} />
                Spending
              </button>
              <button
                type="button"
                className={`paper-flow-btn received ${kind === 'received' ? 'active' : ''}`}
                onClick={() => setKind('received')}
              >
                <ArrowDownLeft size={15} />
                Received
              </button>
              <button
                type="button"
                className={`paper-flow-btn transfer ${kind === 'transfer' ? 'active' : ''}`}
                onClick={() => setKind('transfer')}
              >
                <ArrowLeftRight size={15} />
                Transfer
              </button>
            </div>

            {kind === 'transfer' ? (
              <>
                <div>
                  <span className="paper-field-label">Transfer Type</span>
                  <div className="transfer-modes-list" style={{ marginTop: 6 }}>
                    {TRANSFER_SUBTYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`transfer-mode-card ${
                          transferSubtype === t.id ? 'active' : ''
                        }`}
                        onClick={() => {
                          setTransferSubtype(t.id);
                          setChannel(t.defaultChannel);
                        }}
                      >
                        <strong>{t.label}</strong>
                        <small>{t.desc}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="paper-two-col">
                  <div>
                    <span className="paper-field-label">From Wallet</span>
                    <select
                      className="paper-select"
                      style={{ marginTop: 4 }}
                      value={fromAccountId}
                      onChange={(e) => setFromAccountId(e.target.value)}
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatMoney(a.balance, currency)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="paper-label-row">
                      <span className="paper-field-label">To Wallet</span>
                      <button
                        type="button"
                        className="paper-text-btn"
                        onClick={() => {
                          setFromAccountId(toAccountId);
                          setToAccountId(fromAccountId);
                        }}
                      >
                        <RefreshCw size={11} />
                        Swap
                      </button>
                    </div>
                    <select
                      className="paper-select"
                      style={{ marginTop: 4 }}
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatMoney(a.balance, currency)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="paper-big-amount-box">
                  <span>{currency.symbol}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={singleAmount}
                    onChange={(e) => setSingleAmount(e.target.value)}
                    required
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="paper-label-row" style={{ marginBottom: 6 }}>
                    <span className="paper-field-label">1. Section / Category</span>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button
                        type="button"
                        className="paper-text-btn"
                        onClick={() => setManageOptions((v) => !v)}
                      >
                        {manageOptions ? 'Done Editing' : 'Edit / Remove'}
                      </button>
                      <button
                        type="button"
                        className="paper-text-btn"
                        onClick={() => setAddingCat((v) => !v)}
                      >
                        <Plus size={12} />
                        {addingCat ? 'Cancel' : 'New Section'}
                      </button>
                    </div>
                  </div>

                  {addingCat && (
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      <input
                        type="text"
                        className="paper-input"
                        placeholder="Section name (e.g. Laptop)..."
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                      />
                      <button
                        type="button"
                        className="paper-icon-btn"
                        onClick={() => {
                          if (!newCatName.trim()) return;
                          const id = onAddCategory(kind, newCatName.trim(), '#138458');
                          setCategoryId(id);
                          setNewCatName('');
                          setAddingCat(false);
                        }}
                      >
                        Add
                      </button>
                    </div>
                  )}

                  <div className="paper-chip-wrap">
                    {flowCats.map((cat) => (
                      <span key={cat.id} className="editable-chip-pair">
                        <button
                          type="button"
                          className={`paper-choice-chip ${
                            activeCat?.id === cat.id ? 'selected' : ''
                          }`}
                          onClick={() => setCategoryId(cat.id)}
                        >
                          {cat.name}
                        </button>
                        {manageOptions && onRemoveCategory && (
                          <button
                            type="button"
                            className="chip-inline-del"
                            title={`Remove "${cat.name}" section`}
                            onClick={() => onRemoveCategory(cat.id)}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {activeCat && (
                  <div>
                    <div className="paper-label-row" style={{ marginBottom: 6 }}>
                      <span className="paper-field-label">
                        2. Items in {activeCat.name}
                      </span>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button
                          type="button"
                          className="paper-text-btn"
                          onClick={() => setIsMultiSplit((v) => !v)}
                        >
                          <Layers size={12} />
                          {isMultiSplit ? 'Single Item' : 'Split Multiple'}
                        </button>
                        <button
                          type="button"
                          className="paper-text-btn"
                          onClick={() => setAddingSub((v) => !v)}
                        >
                          <Plus size={12} />
                          Add Item
                        </button>
                      </div>
                    </div>

                    {addingSub && (
                      <div
                        style={{
                          background: '#F4F1EA',
                          padding: 8,
                          borderRadius: 10,
                          marginBottom: 8,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {QUICK_EMOJIS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              style={{
                                border:
                                  newSubEmoji === em
                                    ? '1.5px solid #171614'
                                    : '1px solid transparent',
                                background: '#FFFFFF',
                                borderRadius: 6,
                                padding: '2px 5px',
                                cursor: 'pointer',
                              }}
                              onClick={() => setNewSubEmoji(em)}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            type="text"
                            className="paper-input"
                            placeholder={`New item in ${activeCat.name}...`}
                            value={newSubName}
                            onChange={(e) => setNewSubName(e.target.value)}
                          />
                          <button
                            type="button"
                            className="paper-icon-btn"
                            onClick={() => {
                              if (!newSubName.trim()) return;
                              const sid = onAddSubItem(
                                activeCat.id,
                                newSubName.trim(),
                                newSubEmoji
                              );
                              setSingleSubId(sid);
                              setNewSubName('');
                              setAddingSub(false);
                            }}
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}

                    {!isMultiSplit ? (
                      <>
                        <div className="paper-chip-wrap" style={{ marginBottom: 10 }}>
                          {activeCat.items.map((it) => (
                            <span key={it.id} className="editable-chip-pair">
                              <button
                                type="button"
                                className={`paper-choice-chip ${
                                  singleSubId === it.id ? 'selected' : ''
                                }`}
                                onClick={() => setSingleSubId(it.id)}
                              >
                                <span>{it.emoji}</span>
                                <span>{it.name}</span>
                              </button>
                              {manageOptions && onSeparateSubItem && (
                                <button
                                  type="button"
                                  className="chip-inline-promote"
                                  title={`Separate "${it.name}" into its own section`}
                                  onClick={() => onSeparateSubItem(activeCat.id, it.id)}
                                >
                                  ↗
                                </button>
                              )}
                              {manageOptions && onRemoveSubItem && (
                                <button
                                  type="button"
                                  className="chip-inline-del"
                                  title={`Remove "${it.name}" option`}
                                  onClick={() => onRemoveSubItem(activeCat.id, it.id)}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                        </div>

                        <div className="paper-big-amount-box">
                          <span>{currency.symbol}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0.01"
                            placeholder="0.00"
                            value={singleAmount}
                            onChange={(e) => setSingleAmount(e.target.value)}
                            required
                          />
                        </div>
                      </>
                    ) : (
                      <div className="paper-split-list">
                        {activeCat.items.map((it) => {
                          const v = multiAmounts[it.id] ?? '';
                          return (
                            <div
                              key={it.id}
                              className={`paper-split-line ${
                                parseFloat(v) > 0 ? 'has-val' : ''
                              }`}
                            >
                              <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                                {it.emoji} {it.name}
                              </span>
                              <div className="paper-split-amt-input">
                                <span style={{ fontSize: 12, color: '#6E6A61' }}>
                                  {currency.symbol}
                                </span>
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  step="0.01"
                                  min="0"
                                  placeholder="0"
                                  value={v}
                                  onChange={(e) =>
                                    setMultiAmounts((prev) => ({
                                      ...prev,
                                      [it.id]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="paper-two-col">
                  <div>
                    <span className="paper-field-label">Wallet Card</span>
                    <select
                      className="paper-select"
                      style={{ marginTop: 4 }}
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatMoney(a.balance, currency)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="paper-field-label">Payment Mode</span>
                    <select
                      className="paper-select"
                      style={{ marginTop: 4 }}
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as PaymentChannel)}
                    >
                      {PAYMENT_CHANNELS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.short} — {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="paper-two-col">
              <div>
                <span className="paper-field-label">Receipt Label (Optional)</span>
                <input
                  type="text"
                  className="paper-input"
                  style={{ marginTop: 4 }}
                  placeholder="Custom label..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div>
                <span className="paper-field-label">Date</span>
                <input
                  type="date"
                  className="paper-input"
                  style={{ marginTop: 4 }}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {!isEditing && kind !== 'transfer' && (
              <button
                type="button"
                className={`recurring-toggle-pill ${repeatMonthly ? 'active' : ''}`}
                onClick={() => setRepeatMonthly((v) => !v)}
              >
                <Repeat size={13} />
                <span>
                  {repeatMonthly
                    ? 'Saved as Monthly Recurring Rule (1-tap reminder next month)'
                    : 'Make Monthly Recurring (Subscriptions, Rent, Stipend)'}
                </span>
              </button>
            )}
          </form>

          {/* RIGHT: Live Paper Receipt Printer + Physical Rubber Ink Stamp */}
          <div className="composer-right-receipt-stage">
            <div className="live-printed-ticket">
              <div className="ticket-shop-head">
                <strong>CENTS VOUCHER</strong>
                <small>
                  {date} • {channel.toUpperCase()}
                  {repeatMonthly ? ' • MONTHLY' : ''}
                </small>
              </div>

              <div className="ticket-lines">
                {previewLines.length === 0 ? (
                  <div
                    style={{
                      color: '#969186',
                      fontSize: 11.5,
                      textAlign: 'center',
                      marginTop: 22,
                    }}
                  >
                    Select items &amp; enter amount to print receipt lines...
                  </div>
                ) : (
                  previewLines.map((ln, idx) => (
                    <motion.div
                      key={`${ln.label}-${idx}`}
                      className="ticket-item-row"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <span>{ln.label}</span>
                      {ln.val !== null && (
                        <strong>{formatMoney(ln.val, currency)}</strong>
                      )}
                    </motion.div>
                  ))
                )}
              </div>

              <div className="ticket-total-row">
                <span>TOTAL</span>
                <span>{formatMoney(effectiveAmount, currency)}</span>
              </div>

              <AnimatePresence>
                {stamping && (
                  <motion.div
                    className={`rubber-ink-stamp ${kind}`}
                    initial={{ scale: 2.5, opacity: 0, rotate: -22, x: '-50%', y: '-50%' }}
                    animate={{ scale: 1, opacity: 1, rotate: -14, x: '-50%', y: '-50%' }}
                    transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                  >
                    {isEditing
                      ? 'UPDATED'
                      : kind === 'spending'
                      ? 'PAID'
                      : kind === 'received'
                      ? 'RECEIVED'
                      : 'TRANSFERRED'}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <motion.button
              type="button"
              className={`paper-stamp-submit-btn ${kind}`}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.96 }}
              disabled={
                effectiveAmount <= 0 ||
                stamping ||
                (kind === 'transfer' && fromAccountId === toAccountId)
              }
              onClick={handleSubmit}
            >
              <Stamp size={17} />
              <span>
                {isEditing
                  ? `Update Receipt • ${formatMoney(effectiveAmount, currency)}`
                  : `Stamp & Record ${formatMoney(effectiveAmount, currency)}`}
              </span>
            </motion.button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
