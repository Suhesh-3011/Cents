import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Repeat,
  Stamp,
  Trash2,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import {
  AccountWallet,
  CurrencyConfig,
  FlowKind,
  FolioLedgerState,
  FolioTransaction,
  InvestmentBucketId,
  InvestmentHolding,
  ParticleBurstEvent,
  PaymentChannel,
  RecurringFlowTemplate,
  TypographyPrefs,
} from './types/folio';
import {
  createCleanEmptyLedger,
  createDefaultLedger,
} from './data/defaultLedger';
import {
  buildTransactionsCSV,
  formatMoney,
  loadLedgerState,
  saveLedgerState,
} from './utils/storage';
import { TitleBar, PeriodFilter, StudioStage } from './components/TitleBar';
import { OdometerAmount } from './components/OdometerAmount';
import { WalletFanDeck } from './components/WalletDeck';
import { BentoSplitMosaic } from './components/SunburstHierarchy';
import { TransferConduitStudio } from './components/CategoryConstellation';
import { CashflowSpline } from './components/CashflowSpline';
import { FlowComposer } from './components/FlowComposer';
import { TransactionFeed } from './components/TransactionFeed';
import { FlowParticleLayer } from './components/FlowParticleLayer';
import { InvestmentsStudio } from './components/InvestmentsStudio';

function isWithinPeriod(dateStr: string, period: PeriodFilter): boolean {
  if (period === 'all') return true;
  const now = new Date();
  const txDate = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(txDate.getTime())) return true;
  if (period === 'month') {
    return (
      txDate.getFullYear() === now.getFullYear() &&
      txDate.getMonth() === now.getMonth()
    );
  }
  const diffDays = (now.getTime() - txDate.getTime()) / 86400000;
  if (period === '7d') return diffDays <= 7.5 && diffDays >= -1;
  if (period === '30d') return diffDays <= 30.5 && diffDays >= -1;
  return true;
}

export const App: React.FC = () => {
  const [ledger, setLedger] = useState<FolioLedgerState | null>(null);
  const [stage, setStage] = useState<StudioStage>('overview');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [bentoMode, setBentoMode] = useState<'spending' | 'received'>('spending');
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FolioTransaction | null>(null);
  const [composerPreset, setComposerPreset] = useState<{
    kind: FlowKind;
    categoryId?: string;
    subItemId?: string;
  } | null>(null);
  const [showAllRecurring, setShowAllRecurring] = useState(false);
  const [autoOpenNewInvestment, setAutoOpenNewInvestment] = useState(false);
  const fileImportRef = useRef<HTMLInputElement>(null);

  const [bursts, setBursts] = useState<ParticleBurstEvent[]>([]);
  const [toast, setToast] = useState<{ msg: string; canUndo?: boolean } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Multi-step Undo / Redo snapshot history (ref-backed for rapid consecutive Ctrl+Z)
  const [undoStack, setUndoStack] = useState<{ label: string; snapshot: FolioLedgerState }[]>([]);
  const [redoStack, setRedoStack] = useState<{ label: string; snapshot: FolioLedgerState }[]>([]);
  const ledgerRef = useRef<FolioLedgerState | null>(null);
  const undoRef = useRef<{ label: string; snapshot: FolioLedgerState }[]>([]);
  const redoRef = useRef<{ label: string; snapshot: FolioLedgerState }[]>([]);

  useEffect(() => {
    ledgerRef.current = ledger;
  }, [ledger]);

  useEffect(() => {
    loadLedgerState().then(({ state }) => {
      ledgerRef.current = state;
      setLedger(state);
    });
  }, []);

  const showToast = useCallback((msg: string, withUndo = false) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ msg, canUndo: withUndo });
    toastTimerRef.current = window.setTimeout(
      () => {
        setToast(null);
      },
      withUndo ? 5500 : 2600
    );
  }, []);

  const persist = (
    updater: (prev: FolioLedgerState) => FolioLedgerState,
    historyLabel?: string
  ) => {
    const current = ledgerRef.current;
    if (!current) return;
    const next = updater(current);
    if (historyLabel) {
      const nextUndo = [...undoRef.current.slice(-39), { label: historyLabel, snapshot: current }];
      undoRef.current = nextUndo;
      redoRef.current = [];
      setUndoStack(nextUndo);
      setRedoStack([]);
    }
    ledgerRef.current = next;
    setLedger(next);
    saveLedgerState(next).catch((err) => console.error('Save error:', err));
  };

  const handleUndo = useCallback(() => {
    const current = ledgerRef.current;
    if (!current || undoRef.current.length === 0) return;
    const lastEntry = undoRef.current[undoRef.current.length - 1];
    const nextUndo = undoRef.current.slice(0, -1);
    const nextRedo = [...redoRef.current.slice(-39), { label: lastEntry.label, snapshot: current }];

    const restored: FolioLedgerState = {
      ...lastEntry.snapshot,
      typography: current.typography ?? lastEntry.snapshot.typography,
    };

    undoRef.current = nextUndo;
    redoRef.current = nextRedo;
    ledgerRef.current = restored;
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    setLedger(restored);
    saveLedgerState(restored).catch((err) => console.error('Undo save error:', err));
    showToast(`Undid: ${lastEntry.label}`, false);
  }, [showToast]);

  const handleRedo = useCallback(() => {
    const current = ledgerRef.current;
    if (!current || redoRef.current.length === 0) return;
    const entry = redoRef.current[redoRef.current.length - 1];
    const nextRedo = redoRef.current.slice(0, -1);
    const nextUndo = [...undoRef.current.slice(-39), { label: entry.label, snapshot: current }];

    const restored: FolioLedgerState = {
      ...entry.snapshot,
      typography: current.typography ?? entry.snapshot.typography,
    };

    undoRef.current = nextUndo;
    redoRef.current = nextRedo;
    ledgerRef.current = restored;
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    setLedger(restored);
    saveLedgerState(restored).catch((err) => console.error('Redo save error:', err));
    showToast(`Redid: ${entry.label}`, false);
  }, [showToast]);

  // Global Ctrl+Z / Cmd+Z Undo & Ctrl+Y / Ctrl+Shift+Z Redo keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        e.key.toLowerCase() === 'y' ||
        (e.key.toLowerCase() === 'z' && e.shiftKey)
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Keep selected/expanded IDs valid after an Undo/Redo restores earlier categories or accounts
  useEffect(() => {
    if (!ledger) return;
    if (
      expandedCategoryId &&
      !ledger.categories.some((c) => c.id === expandedCategoryId)
    ) {
      setExpandedCategoryId(null);
    }
    if (
      selectedAccountId &&
      !ledger.accounts.some((a) => a.id === selectedAccountId)
    ) {
      setSelectedAccountId(null);
    }
  }, [ledger, expandedCategoryId, selectedAccountId]);

  const periodTransactions = useMemo(() => {
    if (!ledger) return [];
    return ledger.transactions.filter((tx) => isWithinPeriod(tx.date, period));
  }, [ledger, period]);

  const metrics = useMemo(() => {
    if (!ledger) {
      return {
        netWorth: 0,
        totalInvested: 0,
        totalReceived: 0,
        totalSpending: 0,
        totalTransferred: 0,
      };
    }
    const netWorth = ledger.accounts.reduce((s, a) => s + a.balance, 0);
    const holdings = ledger.investments ?? [];
    const totalInvested = Math.round(
      holdings.reduce((s, h) => s + h.investedAmount, 0) * 100
    ) / 100;

    let totalReceived = 0;
    let totalSpending = 0;
    let totalTransferred = 0;
    for (const tx of periodTransactions) {
      if (tx.kind === 'received') totalReceived += tx.amount;
      else if (tx.kind === 'spending') totalSpending += tx.amount;
      else if (tx.kind === 'transfer') totalTransferred += tx.amount;
    }
    return {
      netWorth,
      totalInvested,
      totalReceived,
      totalSpending,
      totalTransferred,
    };
  }, [ledger, periodTransactions]);

  if (!ledger) {
    return (
      <div className="boot-loading-screen">
        <div className="boot-logo-pulse">C</div>
        <span>Opening Cents Binder...</span>
      </div>
    );
  }

  const activeTypography: TypographyPrefs = ledger.typography ?? {
    preset: 'outfit',
    tracking: 'airy',
  };

  const handleTypographyChange = (typography: TypographyPrefs) => {
    persist((prev) => ({ ...prev, typography }));
  };

  const openComposer = (
    kind: FlowKind,
    categoryId?: string,
    subItemId?: string
  ) => {
    setEditingTx(null);
    setComposerPreset({ kind, categoryId, subItemId });
    setComposerOpen(true);
  };

  const openEditReceipt = (tx: FolioTransaction) => {
    setComposerPreset(null);
    setEditingTx(tx);
    setComposerOpen(true);
  };

  const handleCurrencyChange = (currency: CurrencyConfig) => {
    persist((prev) => ({ ...prev, currency }));
  };

  const handleAddAccount = (wallet: Omit<AccountWallet, 'id'>) => {
    const id = `acc_${Date.now()}`;
    persist(
      (prev) => ({
        ...prev,
        accounts: [...prev.accounts, { ...wallet, id }],
      }),
      `Added card "${wallet.name}"`
    );
    showToast(`Added card "${wallet.name}"`, true);
  };

  const handleUpdateAccount = (
    accountId: string,
    updates: { name: string; balance: number }
  ) => {
    persist(
      (prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === accountId
            ? { ...a, name: updates.name, balance: updates.balance }
            : a
        ),
      }),
      `Updated "${updates.name}" balance`
    );
    showToast(`Updated "${updates.name}"`, true);
  };

  const handleDeleteAccount = (accountId: string) => {
    if (ledger.accounts.length <= 1) {
      showToast('Keep at least one wallet card');
      return;
    }
    const target = ledger.accounts.find((a) => a.id === accountId);
    const label = target ? `Removed card "${target.name}"` : 'Removed card';
    if (selectedAccountId === accountId) {
      setSelectedAccountId(null);
    }
    persist(
      (prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== accountId),
      }),
      label
    );
    showToast(label, true);
  };

  const handleUpdateCategoryCap = (categoryId: string, cap: number | undefined) => {
    const cat = ledger.categories.find((c) => c.id === categoryId);
    const label = cap
      ? `Set ${cat?.name ?? 'section'} cap to ${formatMoney(cap, ledger.currency)}`
      : `Cleared ${cat?.name ?? 'section'} monthly cap`;
    persist(
      (prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId ? { ...c, monthlyCap: cap } : c
        ),
      }),
      label
    );
    showToast(label, true);
  };

  const handleAddCategory = (flow: 'spending' | 'received', name: string, color: string) => {
    const id = `cat_${Date.now()}`;
    persist(
      (prev) => ({
        ...prev,
        categories: [
          ...prev.categories,
          {
            id,
            name,
            flow,
            color,
            icon: 'Folder',
            items: [{ id: `sub_${Date.now()}`, name: 'Primary', emoji: '✨' }],
          },
        ],
      }),
      `Added section "${name}"`
    );
    showToast(`Added section "${name}"`, true);
    return id;
  };

  const handleAddSubItem = (categoryId: string, name: string, emoji: string) => {
    const subId = `sub_${Date.now()}`;
    persist(
      (prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId
            ? { ...c, items: [...c.items, { id: subId, name, emoji }] }
            : c
        ),
      }),
      `Added item "${name}"`
    );
    showToast(`Added "${emoji} ${name}"`, true);
    return subId;
  };

  const handleRemoveSubItem = (categoryId: string, subItemId: string) => {
    const cat = ledger.categories.find((c) => c.id === categoryId);
    const targetItem = cat?.items.find((i) => i.id === subItemId);
    const label = targetItem
      ? `Removed "${targetItem.name}" from ${cat?.name ?? 'section'}`
      : 'Removed item';
    persist(
      (prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId
            ? { ...c, items: c.items.filter((i) => i.id !== subItemId) }
            : c
        ),
      }),
      label
    );
    showToast(label, true);
  };

  const handleRemoveCategory = (categoryId: string) => {
    const cat = ledger.categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const remainingSameFlow = ledger.categories.filter(
      (c) => c.flow === cat.flow && c.id !== categoryId
    );
    if (remainingSameFlow.length === 0) {
      showToast('Keep at least one category section');
      return;
    }
    if (expandedCategoryId === categoryId) {
      setExpandedCategoryId(null);
    }
    const label = `Removed section "${cat.name}"`;
    persist(
      (prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
      }),
      label
    );
    showToast(label, true);
  };

  const handleSeparateSubItemToCategory = (categoryId: string, subItemId: string) => {
    const sourceCat = ledger.categories.find((c) => c.id === categoryId);
    const subItem = sourceCat?.items.find((i) => i.id === subItemId);
    if (!sourceCat || !subItem) return;

    const newCatId = `cat_${Date.now()}`;
    const palette = ['#1D5ED6', '#138458', '#5736C6', '#D9442A', '#0E7C7B', '#C46D0B', '#B83280'];
    const pickedColor = palette[ledger.categories.length % palette.length];
    const defaultSubId = `sub_${Date.now()}_main`;
    const label = `Separated "${subItem.name}" into its own section`;

    persist((prev) => {
      const migratedTxs: FolioTransaction[] = [];
      for (const tx of prev.transactions) {
        if (tx.categoryId !== categoryId || !tx.splits || tx.splits.length === 0) {
          migratedTxs.push(tx);
          continue;
        }
        const matching = tx.splits.filter((s) => s.subItemId === subItemId);
        const others = tx.splits.filter((s) => s.subItemId !== subItemId);
        if (matching.length === 0) {
          migratedTxs.push(tx);
        } else if (others.length === 0) {
          migratedTxs.push({
            ...tx,
            categoryId: newCatId,
            title: tx.title === sourceCat.name ? subItem.name : tx.title,
            splits: matching.map((m) => ({
              ...m,
              subItemId: defaultSubId,
              subItemName: subItem.name,
            })),
          });
        } else {
          const movedAmt = Math.round(matching.reduce((s, m) => s + m.amount, 0) * 100) / 100;
          const remainAmt = Math.round(others.reduce((s, m) => s + m.amount, 0) * 100) / 100;
          migratedTxs.push({
            ...tx,
            amount: remainAmt,
            splits: others,
          });
          migratedTxs.push({
            ...tx,
            id: `${tx.id}_sep_${Date.now()}`,
            categoryId: newCatId,
            title: subItem.name,
            amount: movedAmt,
            splits: [
              {
                subItemId: defaultSubId,
                subItemName: subItem.name,
                emoji: subItem.emoji,
                amount: movedAmt,
              },
            ],
          });
        }
      }

      return {
        ...prev,
        categories: [
          ...prev.categories.map((c) =>
            c.id === categoryId
              ? { ...c, items: c.items.filter((i) => i.id !== subItemId) }
              : c
          ),
          {
            id: newCatId,
            name: subItem.name,
            flow: sourceCat.flow,
            color: pickedColor,
            icon: 'Folder',
            items: [
              { id: defaultSubId, name: subItem.name, emoji: subItem.emoji },
            ],
          },
        ],
        transactions: migratedTxs,
      };
    }, label);

    setExpandedCategoryId(newCatId);
    showToast(label, true);
  };

  const handleSubmitTransaction = (
    draft: Omit<FolioTransaction, 'id' | 'createdAt'>,
    recurringRule?: Omit<RecurringFlowTemplate, 'id'>
  ) => {
    const newTx: FolioTransaction = {
      ...draft,
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };

    persist((prev) => {
      const updatedAccounts = prev.accounts.map((acc) => {
        if (newTx.kind === 'spending' && acc.id === newTx.accountId) {
          return { ...acc, balance: Math.round((acc.balance - newTx.amount) * 100) / 100 };
        }
        if (newTx.kind === 'received' && acc.id === newTx.accountId) {
          return { ...acc, balance: Math.round((acc.balance + newTx.amount) * 100) / 100 };
        }
        if (newTx.kind === 'transfer') {
          if (acc.id === newTx.fromAccountId) {
            return { ...acc, balance: Math.round((acc.balance - newTx.amount) * 100) / 100 };
          }
          if (acc.id === newTx.toAccountId) {
            return { ...acc, balance: Math.round((acc.balance + newTx.amount) * 100) / 100 };
          }
        }
        return acc;
      });

      const nextRecurring = recurringRule
        ? [
            ...(prev.recurring ?? []),
            { ...recurringRule, id: `rec_${Date.now()}` },
          ]
        : prev.recurring;

      return {
        ...prev,
        accounts: updatedAccounts,
        transactions: [newTx, ...prev.transactions],
        recurring: nextRecurring,
      };
    }, `Recorded ${newTx.title}`);
    showToast(
      recurringRule
        ? `Recorded "${newTx.title}" & saved monthly rule`
        : `Recorded "${newTx.title}"`,
      true
    );

    // Launch pigment droplet trajectory across desk
    if (newTx.kind === 'spending') {
      const targetExists = document.querySelector(`[data-folio-anchor="cat-${newTx.categoryId}"]`);
      setBursts((prev) => [
        ...prev,
        {
          id: newTx.id,
          kind: 'spending',
          fromAnchor: `account-${newTx.accountId}`,
          toAnchor: targetExists ? `cat-${newTx.categoryId}` : 'ledger-feed',
          color: '#E0482D',
          amountLabel: `-${formatMoney(newTx.amount, ledger.currency)}`,
        },
      ]);
    } else if (newTx.kind === 'received') {
      setBursts((prev) => [
        ...prev,
        {
          id: newTx.id,
          kind: 'received',
          fromAnchor: 'ledger-feed',
          toAnchor: `account-${newTx.accountId}`,
          color: '#138458',
          amountLabel: `+${formatMoney(newTx.amount, ledger.currency)}`,
        },
      ]);
    } else if (newTx.kind === 'transfer') {
      setBursts((prev) => [
        ...prev,
        {
          id: newTx.id,
          kind: 'transfer',
          fromAnchor: `account-${newTx.fromAccountId}`,
          toAnchor: `account-${newTx.toAccountId}`,
          color: '#2956D8',
          amountLabel: `⇄ ${formatMoney(newTx.amount, ledger.currency)}`,
        },
      ]);
    }
  };

  const handleUpdateTransaction = (
    txId: string,
    updatedDraft: Omit<FolioTransaction, 'id' | 'createdAt'>
  ) => {
    persist((prev) => {
      const oldTx = prev.transactions.find((t) => t.id === txId);
      if (!oldTx) return prev;

      // Step 1: Revert oldTx effect on accounts
      const revertedAccounts = prev.accounts.map((acc) => {
        let bal = acc.balance;
        if (oldTx.kind === 'spending' && acc.id === oldTx.accountId) {
          bal += oldTx.amount;
        } else if (oldTx.kind === 'received' && acc.id === oldTx.accountId) {
          bal -= oldTx.amount;
        } else if (oldTx.kind === 'transfer') {
          if (acc.id === oldTx.fromAccountId) bal += oldTx.amount;
          if (acc.id === oldTx.toAccountId) bal -= oldTx.amount;
        }
        return { ...acc, balance: Math.round(bal * 100) / 100 };
      });

      // Step 2: Apply updatedDraft effect on accounts
      const finalAccounts = revertedAccounts.map((acc) => {
        let bal = acc.balance;
        if (updatedDraft.kind === 'spending' && acc.id === updatedDraft.accountId) {
          bal -= updatedDraft.amount;
        } else if (updatedDraft.kind === 'received' && acc.id === updatedDraft.accountId) {
          bal += updatedDraft.amount;
        } else if (updatedDraft.kind === 'transfer') {
          if (acc.id === updatedDraft.fromAccountId) bal -= updatedDraft.amount;
          if (acc.id === updatedDraft.toAccountId) bal += updatedDraft.amount;
        }
        return { ...acc, balance: Math.round(bal * 100) / 100 };
      });

      const replacement: FolioTransaction = {
        ...updatedDraft,
        id: oldTx.id,
        createdAt: oldTx.createdAt,
      };

      return {
        ...prev,
        accounts: finalAccounts,
        transactions: prev.transactions.map((t) => (t.id === txId ? replacement : t)),
      };
    }, `Edited "${updatedDraft.title}"`);

    showToast(`Updated "${updatedDraft.title}"`, true);
  };

  const handleStampRecurring = (rec: RecurringFlowTemplate) => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    const currentYm = today.slice(0, 7);
    const fallbackAcc = ledger.accounts[0]?.id ?? '';
    const targetAcc = ledger.accounts.some((a) => a.id === rec.accountId)
      ? rec.accountId
      : fallbackAcc;

    const newTx: FolioTransaction = {
      id: `tx_${Date.now()}_rec`,
      createdAt: Date.now(),
      kind: rec.kind,
      amount: rec.amount,
      title: rec.title,
      date: today,
      channel: rec.channel,
      accountId: targetAcc,
      categoryId: rec.categoryId,
      splits: rec.splits,
    };

    persist((prev) => {
      const updatedAccounts = prev.accounts.map((acc) => {
        if (acc.id !== targetAcc) return acc;
        const delta = rec.kind === 'spending' ? -rec.amount : rec.amount;
        return { ...acc, balance: Math.round((acc.balance + delta) * 100) / 100 };
      });

      return {
        ...prev,
        accounts: updatedAccounts,
        transactions: [newTx, ...prev.transactions],
        recurring: (prev.recurring ?? []).map((r) =>
          r.id === rec.id ? { ...r, lastStampedMonth: currentYm } : r
        ),
      };
    }, `Stamped monthly "${rec.title}"`);

    showToast(`Stamped monthly "${rec.title}"`, true);
  };

  const handleDeleteRecurring = (recId: string) => {
    const rec = (ledger.recurring ?? []).find((r) => r.id === recId);
    const label = rec ? `Removed monthly "${rec.title}"` : 'Removed recurring rule';
    persist(
      (prev) => ({
        ...prev,
        recurring: (prev.recurring ?? []).filter((r) => r.id !== recId),
      }),
      label
    );
    showToast(label, true);
  };

  const handleDeleteTransaction = (txId: string) => {
    const existing = ledger.transactions.find((t) => t.id === txId);
    const label = existing ? `Deleted "${existing.title}"` : 'Deleted receipt';
    persist((prev) => {
      const target = prev.transactions.find((t) => t.id === txId);
      if (!target) return prev;
      const restored = prev.accounts.map((acc) => {
        if (target.kind === 'spending' && acc.id === target.accountId) {
          return { ...acc, balance: Math.round((acc.balance + target.amount) * 100) / 100 };
        }
        if (target.kind === 'received' && acc.id === target.accountId) {
          return { ...acc, balance: Math.round((acc.balance - target.amount) * 100) / 100 };
        }
        if (target.kind === 'investment' && acc.id === target.accountId) {
          const delta = target.investmentAction === 'redeem' ? -target.amount : target.amount;
          return { ...acc, balance: Math.round((acc.balance + delta) * 100) / 100 };
        }
        if (target.kind === 'transfer') {
          if (acc.id === target.fromAccountId) {
            return { ...acc, balance: Math.round((acc.balance + target.amount) * 100) / 100 };
          }
          if (acc.id === target.toAccountId) {
            return { ...acc, balance: Math.round((acc.balance - target.amount) * 100) / 100 };
          }
        }
        return acc;
      });

      return {
        ...prev,
        accounts: restored,
        transactions: prev.transactions.filter((t) => t.id !== txId),
      };
    }, label);
    showToast(label, true);
  };

  // ======================== INVESTMENT HANDLERS ========================
  const handleCreateHolding = (params: {
    name: string;
    bucket: InvestmentBucketId;
    instrument: string;
    emoji: string;
    investedAmount: number;
    note?: string;
    deductFromAccountId?: string;
    channel: PaymentChannel;
  }) => {
    const srcWallet = params.deductFromAccountId
      ? ledger.accounts.find((a) => a.id === params.deductFromAccountId)
      : undefined;

    const newHolding: InvestmentHolding = {
      id: `inv_${Date.now()}`,
      name: params.name,
      bucket: params.bucket,
      instrument: params.instrument,
      emoji: params.emoji,
      investedAmount: params.investedAmount,
      sourceAccountId: params.deductFromAccountId,
      sourceLabel: srcWallet ? `From ${srcWallet.name}` : 'Existing',
      note: params.note,
      updatedAt: Date.now(),
    };

    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;

    persist((prev) => {
      let nextAccounts = prev.accounts;
      let nextTxs = prev.transactions;

      if (params.deductFromAccountId) {
        nextAccounts = prev.accounts.map((acc) =>
          acc.id === params.deductFromAccountId
            ? {
                ...acc,
                balance: Math.round((acc.balance - params.investedAmount) * 100) / 100,
              }
            : acc
        );
        const invTx: FolioTransaction = {
          id: `tx_${Date.now()}_inv`,
          createdAt: Date.now(),
          kind: 'investment',
          amount: params.investedAmount,
          title: params.name,
          date: today,
          channel: params.channel,
          accountId: params.deductFromAccountId,
          investmentId: newHolding.id,
          investmentAction: 'invest',
          investmentBucket: params.bucket,
          instrumentType: params.instrument,
          splits: [
            {
              subItemId: newHolding.id,
              subItemName: params.instrument,
              emoji: params.emoji,
              amount: params.investedAmount,
            },
          ],
        };
        nextTxs = [invTx, ...prev.transactions];
      }

      return {
        ...prev,
        accounts: nextAccounts,
        transactions: nextTxs,
        investments: [newHolding, ...(prev.investments ?? [])],
      };
    }, `Invested in "${params.name}"`);

    showToast(`Saved ${params.instrument} "${params.name}"`, true);
  };

  const handleTopUpHolding = (params: {
    holdingId: string;
    amount: number;
    fromAccountId: string;
    channel: PaymentChannel;
  }) => {
    const target = (ledger.investments ?? []).find((h) => h.id === params.holdingId);
    if (!target) return;
    const fromAccName =
      ledger.accounts.find((a) => a.id === params.fromAccountId)?.name ?? 'Wallet';
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;

    persist((prev) => {
      const nextAccounts = prev.accounts.map((acc) =>
        acc.id === params.fromAccountId
          ? { ...acc, balance: Math.round((acc.balance - params.amount) * 100) / 100 }
          : acc
      );
      const nextHoldings = (prev.investments ?? []).map((h) => {
        if (h.id !== params.holdingId) return h;
        const prevSrc = h.sourceLabel ?? '';
        const updatedLabel =
          !prevSrc || prevSrc === 'Existing' || prevSrc === `From ${fromAccName}`
            ? `From ${fromAccName}`
            : prevSrc.includes(fromAccName)
            ? prevSrc
            : `${prevSrc}, ${fromAccName}`;
        return {
          ...h,
          investedAmount: Math.round((h.investedAmount + params.amount) * 100) / 100,
          sourceAccountId: params.fromAccountId,
          sourceLabel: updatedLabel,
          updatedAt: Date.now(),
        };
      });
      const invTx: FolioTransaction = {
        id: `tx_${Date.now()}_top`,
        createdAt: Date.now(),
        kind: 'investment',
        amount: params.amount,
        title: target.name,
        date: today,
        channel: params.channel,
        accountId: params.fromAccountId,
        investmentId: target.id,
        investmentAction: 'invest',
        investmentBucket: target.bucket,
        instrumentType: target.instrument,
        splits: [
          {
            subItemId: target.id,
            subItemName: target.instrument,
            emoji: target.emoji,
            amount: params.amount,
          },
        ],
      };
      return {
        ...prev,
        accounts: nextAccounts,
        investments: nextHoldings,
        transactions: [invTx, ...prev.transactions],
      };
    }, `Added to "${target.name}"`);

    showToast(
      `Added ${formatMoney(params.amount, ledger.currency)} from ${fromAccName}`,
      true
    );
  };

  const handleRedeemHolding = (params: {
    holdingId: string;
    amount: number;
    toAccountId: string;
    channel: PaymentChannel;
  }) => {
    const target = (ledger.investments ?? []).find((h) => h.id === params.holdingId);
    if (!target) return;
    const toAccName =
      ledger.accounts.find((a) => a.id === params.toAccountId)?.name ?? 'Wallet';
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;

    persist((prev) => {
      const nextAccounts = prev.accounts.map((acc) =>
        acc.id === params.toAccountId
          ? { ...acc, balance: Math.round((acc.balance + params.amount) * 100) / 100 }
          : acc
      );

      const nextHoldings = (prev.investments ?? [])
        .map((h) => {
          if (h.id !== params.holdingId) return h;
          const remaining = Math.round((h.investedAmount - params.amount) * 100) / 100;
          if (remaining <= 0) return null;
          return {
            ...h,
            investedAmount: remaining,
            updatedAt: Date.now(),
          };
        })
        .filter((h): h is InvestmentHolding => h !== null);

      const redTx: FolioTransaction = {
        id: `tx_${Date.now()}_red`,
        createdAt: Date.now(),
        kind: 'investment',
        amount: params.amount,
        title: `${target.name} Withdrawn`,
        date: today,
        channel: params.channel,
        accountId: params.toAccountId,
        investmentId: target.id,
        investmentAction: 'redeem',
        investmentBucket: target.bucket,
        instrumentType: target.instrument,
        splits: [
          {
            subItemId: target.id,
            subItemName: target.instrument,
            emoji: target.emoji,
            amount: params.amount,
          },
        ],
      };

      return {
        ...prev,
        accounts: nextAccounts,
        investments: nextHoldings,
        transactions: [redTx, ...prev.transactions],
      };
    }, `Withdrew from "${target.name}"`);

    showToast(
      `Credited ${formatMoney(params.amount, ledger.currency)} to ${toAccName}`,
      true
    );
  };

  const handleDeleteHolding = (holdingId: string) => {
    const target = (ledger.investments ?? []).find((h) => h.id === holdingId);
    const label = target ? `Removed "${target.name}"` : 'Removed investment';
    persist(
      (prev) => ({
        ...prev,
        investments: (prev.investments ?? []).filter((h) => h.id !== holdingId),
      }),
      label
    );
    showToast(label, true);
  };

  const shareOrDownloadMobileFile = async (
    filename: string,
    content: string,
    mimeType: string,
    toastLabel: string
  ) => {
    try {
      const file = new File([content], filename, { type: mimeType });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: filename, files: [file] });
        showToast(toastLabel);
        return;
      }
    } catch {
      // fall through to anchor download
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(toastLabel);
  };

  const handleExportCsv = async () => {
    const csv = buildTransactionsCSV(ledger);
    if (window.folioDesktop) {
      const res = await window.folioDesktop.exportCsv(csv);
      if (!res.canceled) showToast('Exported CSV spreadsheet');
      return;
    }
    await shareOrDownloadMobileFile(
      `cents-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8;',
      'Shared CSV spreadsheet'
    );
  };

  const handleExportJson = async () => {
    if (window.folioDesktop) {
      const res = await window.folioDesktop.exportJson(ledger);
      if (!res.canceled) showToast('Saved JSON backup');
      return;
    }
    await shareOrDownloadMobileFile(
      `cents-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(ledger, null, 2),
      'application/json',
      'Shared JSON backup'
    );
  };

  const handleImportJson = async () => {
    if (window.folioDesktop) {
      const res = await window.folioDesktop.importJson();
      if (res.canceled) return;
      if (res.error || !res.data) {
        showToast(res.error ?? 'Could not read JSON backup');
        return;
      }
      persist(() => res.data!, 'Imported JSON backup');
      showToast('Imported JSON backup', true);
      return;
    }
    fileImportRef.current?.click();
  };

  const handleWebFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as FolioLedgerState;
        if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.categories)) {
          showToast('Invalid Cents backup file');
          return;
        }
        persist(() => parsed, 'Imported JSON backup');
        showToast('Imported JSON backup', true);
      } catch {
        showToast('Failed parsing JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleResetClean = () => {
    const clean = createCleanEmptyLedger(ledger.currency);
    clean.typography = ledger.typography;
    setSelectedAccountId(null);
    setExpandedCategoryId(null);
    persist(() => clean, 'Started fresh zero-balance binder');
    showToast('Started fresh zero-balance binder', true);
  };

  const handleLoadSample = () => {
    const sample = createDefaultLedger();
    sample.currency = ledger.currency;
    sample.typography = ledger.typography;
    persist(() => sample, 'Loaded showcase ledger');
    showToast('Loaded showcase ledger', true);
  };

  const nowDate = new Date();
  const currentYm = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(
    2,
    '0'
  )}`;
  const allRecurring = ledger.recurring ?? [];
  const dueRecurring = allRecurring.filter((r) => r.lastStampedMonth !== currentYm);

  return (
    <div
      className={`studio-shell font-preset-${activeTypography.preset} tracking-${activeTypography.tracking}`}
    >
      <input
        ref={fileImportRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={handleWebFileImport}
      />

      <TitleBar
        stage={stage}
        onStageChange={setStage}
        currency={ledger.currency}
        onCurrencyChange={handleCurrencyChange}
        typography={activeTypography}
        onTypographyChange={handleTypographyChange}
        canUndo={undoStack.length > 0}
        undoLabel={undoStack[undoStack.length - 1]?.label}
        onUndo={handleUndo}
        canRedo={redoStack.length > 0}
        redoLabel={redoStack[redoStack.length - 1]?.label}
        onRedo={handleRedo}
        onExportCsv={handleExportCsv}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onRevealStorage={() => window.folioDesktop?.revealStorage()}
        onResetClean={handleResetClean}
        onLoadSample={handleLoadSample}
      />

      <FlowParticleLayer bursts={bursts} />

      <main className="studio-stage-scroll">
        <div className="studio-container">
          <AnimatePresence mode="wait">
            {/* STAGE 1: DESK OVERVIEW */}
            {stage === 'overview' && (
              <motion.div
                key="stage-overview"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
              >
                <section className="editorial-hero-row">
                  {/* Oversized Editorial Balance Sheet */}
                  <div className="editorial-balance-sheet">
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <span className="editorial-kicker">
                          <span className="kicker-live-dot" />
                          Combined Net Liquidity
                        </span>

                        <div className="editorial-period-row">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'month', label: 'Month' },
                              { id: '30d', label: '30D' },
                              { id: '7d', label: '7D' },
                            ] as const
                          ).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className={`period-tag-btn ${period === p.id ? 'active' : ''}`}
                              onClick={() => setPeriod(p.id)}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="editorial-giant-figure">
                        <OdometerAmount value={metrics.netWorth} currency={ledger.currency} />
                      </div>

                      <button
                        type="button"
                        className="desk-portfolio-bridge-pill"
                        onClick={() => setStage('investments')}
                        title="Open Investments (FDs, RDs, Shares, Bonds)"
                      >
                        <TrendingUp size={13} color="#0E7C7B" />
                        <span>
                          Total Invested:{' '}
                          <strong>
                            {formatMoney(metrics.totalInvested, ledger.currency)}
                          </strong>
                        </span>
                        <span style={{ color: '#6E6A61' }}>→</span>
                      </button>
                    </div>

                    <div className="editorial-trio-ledger four-cols">
                      <div className="trio-stat">
                        <span className="trio-stat-label">
                          <ArrowDownLeft size={13} color="#138458" />
                          Received
                        </span>
                        <div className="trio-stat-val receive">
                          <OdometerAmount
                            value={metrics.totalReceived}
                            currency={ledger.currency}
                            showSign
                          />
                        </div>
                      </div>

                      <div className="trio-stat">
                        <span className="trio-stat-label">
                          <ArrowUpRight size={13} color="#E0482D" />
                          Spending
                        </span>
                        <div className="trio-stat-val spend">
                          <OdometerAmount
                            value={metrics.totalSpending}
                            currency={ledger.currency}
                          />
                        </div>
                      </div>

                      <div
                        className="trio-stat"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setStage('investments')}
                      >
                        <span className="trio-stat-label">
                          <TrendingUp size={13} color="#0E7C7B" />
                          Invested
                        </span>
                        <div className="trio-stat-val invest">
                          <OdometerAmount
                            value={metrics.totalInvested}
                            currency={ledger.currency}
                          />
                        </div>
                      </div>

                      <div className="trio-stat">
                        <span className="trio-stat-label">
                          <ArrowLeftRight size={13} color="#2956D8" />
                          Transfers
                        </span>
                        <div className="trio-stat-val transfer">
                          <OdometerAmount
                            value={metrics.totalTransferred}
                            currency={ledger.currency}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Fanned Physical Wallet Cards */}
                  <WalletFanDeck
                    accounts={ledger.accounts}
                    currency={ledger.currency}
                    selectedAccountId={selectedAccountId}
                    onSelectAccount={setSelectedAccountId}
                    onAddAccount={handleAddAccount}
                    onUpdateAccount={handleUpdateAccount}
                    onDeleteAccount={handleDeleteAccount}
                  />
                </section>

                {/* 1-Tap Monthly Recurring Subscriptions & Bills Strip */}
                {allRecurring.length > 0 && (
                  <section className="recurring-strip-card">
                    <div className="recurring-strip-head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="recurring-badge-icon">
                          <Repeat size={13} />
                        </span>
                        <strong style={{ fontSize: 13.5 }}>
                          {dueRecurring.length > 0
                            ? `${dueRecurring.length} Monthly Recurring Due`
                            : 'Monthly Recurring Up to Date'}
                        </strong>
                        <span className="sheet-subtitle">
                          · {allRecurring.length} active {allRecurring.length === 1 ? 'rule' : 'rules'}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="paper-text-btn"
                        onClick={() => setShowAllRecurring((v) => !v)}
                      >
                        {showAllRecurring ? 'Hide Rules' : 'Manage All'}
                      </button>
                    </div>

                    {(dueRecurring.length > 0 || showAllRecurring) && (
                      <div className="recurring-chips-row">
                        {(showAllRecurring ? allRecurring : dueRecurring).map((rec) => {
                          const isDue = rec.lastStampedMonth !== currentYm;
                          return (
                            <div
                              key={rec.id}
                              className={`recurring-item-pill ${isDue ? 'is-due' : ''}`}
                            >
                              <span>
                                {rec.splits?.[0]?.emoji ?? '↻'}{' '}
                                <strong>{rec.title}</strong> ·{' '}
                                {formatMoney(rec.amount, ledger.currency)}
                              </span>
                              <button
                                type="button"
                                className="recurring-stamp-mini"
                                title={
                                  isDue
                                    ? 'Stamp this month’s entry now'
                                    : 'Already stamped this month (click to stamp again)'
                                }
                                onClick={() => handleStampRecurring(rec)}
                              >
                                <Stamp size={11} />
                                {isDue ? 'Stamp' : 'Again'}
                              </button>
                              <button
                                type="button"
                                className="recurring-del-mini"
                                title="Cancel recurring rule"
                                onClick={() => handleDeleteRecurring(rec.id)}
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

                {/* 14-Day Ink Horizon Curve */}
                <CashflowSpline
                  transactions={ledger.transactions}
                  currency={ledger.currency}
                />

                {/* Unfolding Bento Split Mosaic + Perforated Receipt Tape Side-by-Side */}
                <section className="overview-lower-grid">
                  <BentoSplitMosaic
                    mode={bentoMode}
                    onModeChange={setBentoMode}
                    categories={ledger.categories}
                    transactions={periodTransactions}
                    currency={ledger.currency}
                    expandedCategoryId={expandedCategoryId}
                    onToggleCategory={setExpandedCategoryId}
                    onQuickLogSubItem={(catId, subId) =>
                      openComposer(bentoMode, catId, subId)
                    }
                    onAddCategory={handleAddCategory}
                    onRemoveCategory={handleRemoveCategory}
                    onUpdateCategoryCap={handleUpdateCategoryCap}
                    onAddSubItem={handleAddSubItem}
                    onRemoveSubItem={handleRemoveSubItem}
                    onSeparateSubItem={handleSeparateSubItemToCategory}
                  />

                  <TransactionFeed
                    transactions={periodTransactions}
                    accounts={ledger.accounts}
                    categories={ledger.categories}
                    currency={ledger.currency}
                    selectedCategoryId={null}
                    selectedAccountId={selectedAccountId}
                    onClearExternalFilters={() => setSelectedAccountId(null)}
                    onEditTransaction={openEditReceipt}
                    onDeleteTransaction={handleDeleteTransaction}
                    compactLimit={expandedCategoryId ? 11 : 8}
                    onOpenFullJournal={() => setStage('journal')}
                  />
                </section>
              </motion.div>
            )}

            {/* STAGE 2: FULL-BLEED SPLIT MOSAIC */}
            {stage === 'splits' && (
              <motion.div
                key="stage-splits"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <BentoSplitMosaic
                  mode={bentoMode}
                  onModeChange={setBentoMode}
                  categories={ledger.categories}
                  transactions={periodTransactions}
                  currency={ledger.currency}
                  expandedCategoryId={expandedCategoryId}
                  onToggleCategory={setExpandedCategoryId}
                  onQuickLogSubItem={(catId, subId) =>
                    openComposer(bentoMode, catId, subId)
                  }
                  onAddCategory={handleAddCategory}
                  onRemoveCategory={handleRemoveCategory}
                  onUpdateCategoryCap={handleUpdateCategoryCap}
                  onAddSubItem={handleAddSubItem}
                  onRemoveSubItem={handleRemoveSubItem}
                  onSeparateSubItem={handleSeparateSubItemToCategory}
                  fullWidthStage
                />
              </motion.div>
            )}

            {/* STAGE 2B: DEDICATED INVESTMENTS STUDIO (FDs, RDs, Shares, Bonds, Funds) */}
            {stage === 'investments' && (
              <motion.div
                key="stage-investments"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <InvestmentsStudio
                  investments={ledger.investments ?? []}
                  accounts={ledger.accounts}
                  currency={ledger.currency}
                  autoOpenNew={autoOpenNewInvestment}
                  onClearAutoOpen={() => setAutoOpenNewInvestment(false)}
                  onCreateHolding={handleCreateHolding}
                  onTopUpHolding={handleTopUpHolding}
                  onRedeemHolding={handleRedeemHolding}
                  onDeleteHolding={handleDeleteHolding}
                />
              </motion.div>
            )}

            {/* STAGE 3: INTERACTIVE TRANSFER CONDUIT STUDIO */}
            {stage === 'transfers' && (
              <motion.div
                key="stage-transfers"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <TransferConduitStudio
                  accounts={ledger.accounts}
                  currency={ledger.currency}
                  onExecuteTransfer={handleSubmitTransaction}
                />
              </motion.div>
            )}

            {/* STAGE 4: FULL RECEIPT JOURNAL TAPE */}
            {stage === 'journal' && (
              <motion.div
                key="stage-journal"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <TransactionFeed
                  transactions={periodTransactions}
                  accounts={ledger.accounts}
                  categories={ledger.categories}
                  currency={ledger.currency}
                  selectedCategoryId={null}
                  selectedAccountId={selectedAccountId}
                  onClearExternalFilters={() => setSelectedAccountId(null)}
                  onEditTransaction={openEditReceipt}
                  onDeleteTransaction={handleDeleteTransaction}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* FLOATING BOTTOM COMMAND DOCK */}
      <div className="floating-command-dock">
        <button
          type="button"
          className="dock-action-pill spend"
          onClick={() => openComposer('spending')}
        >
          <ArrowUpRight size={16} />
          <span className="dock-label-full">Record Spending</span>
          <span className="dock-label-mobile">Spend</span>
        </button>
        <button
          type="button"
          className="dock-action-pill receive"
          onClick={() => openComposer('received')}
        >
          <ArrowDownLeft size={16} />
          <span className="dock-label-full">Record Received</span>
          <span className="dock-label-mobile">Receive</span>
        </button>
        <button
          type="button"
          className="dock-action-pill invest"
          onClick={() => {
            setAutoOpenNewInvestment(true);
            setStage('investments');
          }}
        >
          <TrendingUp size={15} />
          <span className="dock-label-full">Invest</span>
          <span className="dock-label-mobile">Invest</span>
        </button>
        <button
          type="button"
          className="dock-action-pill transfer"
          onClick={() => openComposer('transfer')}
        >
          <ArrowLeftRight size={15} />
          <span className="dock-label-full">Transfer Money</span>
          <span className="dock-label-mobile">Transfer</span>
        </button>
      </div>

      {/* LIVE RECEIPT PRINTER & RUBBER STAMP MODAL */}
      <FlowComposer
        open={composerOpen}
        editingTransaction={editingTx}
        initialPreset={composerPreset}
        onClose={() => {
          setComposerOpen(false);
          setEditingTx(null);
        }}
        accounts={ledger.accounts}
        categories={ledger.categories}
        currency={ledger.currency}
        onSubmitTransaction={handleSubmitTransaction}
        onUpdateTransaction={handleUpdateTransaction}
        onAddSubItem={handleAddSubItem}
        onRemoveSubItem={handleRemoveSubItem}
        onSeparateSubItem={handleSeparateSubItemToCategory}
        onAddCategory={handleAddCategory}
        onRemoveCategory={handleRemoveCategory}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.msg}
            className="studio-toast"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <span>{toast.msg}</span>
            {toast.canUndo && undoStack.length > 0 && (
              <button
                type="button"
                className="toast-undo-action"
                onClick={handleUndo}
              >
                <Undo2 size={13} />
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
