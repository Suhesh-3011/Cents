import { CurrencyConfig, FolioLedgerState } from '../types/folio';
import {
  createDefaultLedger,
  DEFAULT_ACCOUNTS,
  DEFAULT_CATEGORIES,
  PAYMENT_CHANNELS,
  TRANSFER_SUBTYPES,
} from '../data/defaultLedger';

const LOCAL_KEY = 'cents_desktop_ledger_v2';

const SHORT_STARTER_TITLES: Record<string, string> = {
  tx_101: 'Stipend',
  tx_102: 'Bank → Savings',
  tx_103: 'Subscriptions',
  tx_104: 'Groceries',
  tx_105: 'Studies',
  tx_106: 'Bank → UPI',
  tx_107: 'Stationery',
  tx_108: 'Split Back',
  tx_109: 'Groceries',
  tx_110: 'Coffee',
};

function compactExistingVerboseLedger(state: FolioLedgerState): FolioLedgerState {
  if (state.recurring === undefined && state.transactions.some((t) => t.id === 'tx_103')) {
    const starter = createDefaultLedger();
    state = { ...state, recurring: starter.recurring };
  }
  if (state.investments === undefined && state.transactions.some((t) => t.id === 'tx_103')) {
    const starter = createDefaultLedger();
    state = { ...state, investments: starter.investments };
  }

  if ((state.version ?? 1) >= 3) return state;

  const accRename = new Map(DEFAULT_ACCOUNTS.map((a) => [a.id, a.name]));
  const catLookup = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));
  const subNameLookup = new Map<string, string>();
  for (const cat of DEFAULT_CATEGORIES) {
    for (const it of cat.items) {
      subNameLookup.set(it.id, it.name);
    }
  }

  const updatedCats = state.categories.map((c) => {
    const defCat = catLookup.get(c.id);
    if (!defCat) return c;
    return {
      ...c,
      name: defCat.name,
      items: c.items.map((it) =>
        subNameLookup.has(it.id) ? { ...it, name: subNameLookup.get(it.id)! } : it
      ),
    };
  });

  // Ensure new default categories exist so grids stay evenly paired (8 spending, 4 received)
  for (const defCat of DEFAULT_CATEGORIES) {
    if (!updatedCats.some((c) => c.id === defCat.id)) {
      updatedCats.push({
        ...defCat,
        items: defCat.items.map((i) => ({ ...i })),
      });
    }
  }

  return {
    ...state,
    version: 3,
    accounts: state.accounts.map((a) =>
      accRename.has(a.id) ? { ...a, name: accRename.get(a.id)! } : a
    ),
    categories: updatedCats,
    transactions: state.transactions.map((tx) => ({
      ...tx,
      title: SHORT_STARTER_TITLES[tx.id] ?? tx.title,
      splits: tx.splits?.map((sp) => ({
        ...sp,
        subItemName: subNameLookup.get(sp.subItemId) ?? sp.subItemName,
      })),
    })),
  };
}

export async function loadLedgerState(): Promise<{
  state: FolioLedgerState;
  storagePath: string;
}> {
  if (window.folioDesktop) {
    try {
      const res = await window.folioDesktop.loadData();
      if (res.data && Array.isArray(res.data.accounts) && Array.isArray(res.data.categories)) {
        const compacted = compactExistingVerboseLedger(res.data);
        if (compacted !== res.data) {
          await window.folioDesktop.saveData(compacted);
        }
        return { state: compacted, storagePath: res.storagePath };
      }
      const starter = createDefaultLedger();
      await window.folioDesktop.saveData(starter);
      return { state: starter, storagePath: res.storagePath };
    } catch (err) {
      console.error('Desktop storage read failed, falling back:', err);
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FolioLedgerState;
      if (parsed && Array.isArray(parsed.accounts)) {
        const compacted = compactExistingVerboseLedger(parsed);
        return { state: compacted, storagePath: 'Local Browser Storage' };
      }
    }
  } catch {
    // ignore
  }

  const starter = createDefaultLedger();
  localStorage.setItem(LOCAL_KEY, JSON.stringify(starter));
  return { state: starter, storagePath: 'Local Browser Storage' };
}

export async function saveLedgerState(state: FolioLedgerState): Promise<void> {
  if (window.folioDesktop) {
    await window.folioDesktop.saveData(state);
    return;
  }
  localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
}

export function formatMoney(amount: number, currency: CurrencyConfig, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat(currency.locale, {
    maximumFractionDigits: abs % 1 === 0 ? 0 : 2,
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
  }).format(abs);
  const prefix = amount < 0 ? '-' : showSign && amount > 0 ? '+' : '';
  return `${prefix}${currency.symbol}${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  const txDate = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(txDate.getTime())) return isoDate;
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
  if (isoDate === todayIso) return 'Today';
  return txDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function buildTransactionsCSV(state: FolioLedgerState): string {
  const accountMap = new Map(state.accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
  const channelMap = new Map(PAYMENT_CHANNELS.map((p) => [p.id, p.label]));
  const transferMap = new Map(TRANSFER_SUBTYPES.map((t) => [t.id, t.label]));

  const headers = [
    'Date',
    'Flow Type',
    'Title',
    'Amount',
    'Currency',
    'Mode',
    'Category / Transfer',
    'Items Breakdown',
    'Account',
    'Note',
  ];

  const escapeCsv = (val: string) => `"${(val ?? '').replace(/"/g, '""')}"`;

  const rows = state.transactions.map((tx) => {
    const channelLabel = channelMap.get(tx.channel) ?? tx.channel;
    let catOrTransfer = '';
    let breakdown = '';
    let accountLabel = '';

    if (tx.kind === 'transfer') {
      catOrTransfer = transferMap.get(tx.transferSubtype ?? 'upi_instant') ?? 'Transfer';
      const fromName = accountMap.get(tx.fromAccountId ?? '') ?? 'Source';
      const toName = accountMap.get(tx.toAccountId ?? '') ?? 'Target';
      accountLabel = `${fromName} -> ${toName}`;
      breakdown = 'Transfer';
    } else if (tx.kind === 'investment') {
      catOrTransfer = `Investment (${tx.instrumentType ?? 'Portfolio'})`;
      accountLabel = accountMap.get(tx.accountId ?? '') ?? 'Wallet';
      breakdown = tx.investmentAction === 'redeem' ? 'Redemption' : 'Invested';
    } else {
      catOrTransfer = catMap.get(tx.categoryId ?? '') ?? 'General';
      accountLabel = accountMap.get(tx.accountId ?? '') ?? 'Wallet';
      breakdown = (tx.splits ?? [])
        .map((s) => `${s.subItemName}: ${s.amount}`)
        .join(' | ');
    }

    return [
      escapeCsv(tx.date),
      escapeCsv(tx.kind.toUpperCase()),
      escapeCsv(tx.title),
      String(tx.amount),
      escapeCsv(state.currency.code),
      escapeCsv(channelLabel),
      escapeCsv(catOrTransfer),
      escapeCsv(breakdown),
      escapeCsv(accountLabel),
      escapeCsv(tx.note ?? ''),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
