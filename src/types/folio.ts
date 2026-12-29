export type FlowKind = 'spending' | 'received' | 'transfer' | 'investment';

export type PaymentChannel =
  | 'upi'
  | 'bank_transfer'
  | 'card'
  | 'cash'
  | 'wallet'
  | 'autopay'
  | 'p2p_split';

export type TransferSubtype =
  | 'upi_instant'
  | 'bank_wire'
  | 'atm_cash'
  | 'savings_allocation'
  | 'wallet_topup'
  | 'card_settlement'
  | 'peer_split';

export interface AccountWallet {
  id: string;
  name: string;
  kind: 'bank' | 'upi' | 'cash' | 'savings' | 'card';
  balance: number;
  color: string;
  accent: string;
  lastFour?: string;
}

export interface SubCategoryItem {
  id: string;
  name: string;
  emoji: string;
}

export interface CategoryNode {
  id: string;
  name: string;
  flow: 'spending' | 'received';
  color: string;
  icon: string;
  monthlyCap?: number;
  items: SubCategoryItem[];
}

export interface RecurringFlowTemplate {
  id: string;
  kind: 'spending' | 'received';
  amount: number;
  title: string;
  channel: PaymentChannel;
  accountId: string;
  categoryId: string;
  splits: SplitItemAllocation[];
  dayOfMonth: number;
  lastStampedMonth?: string; // 'YYYY-MM'
}

export interface SplitItemAllocation {
  subItemId: string;
  subItemName: string;
  emoji: string;
  amount: number;
}

export interface FolioTransaction {
  id: string;
  kind: FlowKind;
  amount: number;
  title: string;
  note?: string;
  date: string; // ISO date string YYYY-MM-DD
  createdAt: number;
  channel: PaymentChannel;

  // For spending & received:
  accountId?: string;
  categoryId?: string;
  splits?: SplitItemAllocation[];

  // For transfers:
  fromAccountId?: string;
  toAccountId?: string;
  transferSubtype?: TransferSubtype;

  // For investment flows:
  investmentId?: string;
  investmentAction?: 'invest' | 'redeem';
  investmentBucket?: InvestmentBucketId;
  instrumentType?: string;
}

export type InvestmentBucketId = 'deposits' | 'stocks' | 'bonds' | 'funds';

export interface InvestmentHolding {
  id: string;
  name: string;
  bucket: InvestmentBucketId;
  instrument: string; // e.g. 'FD', 'RD', 'Shares', 'Bond', 'ETF', 'Gold', 'SIP'
  emoji: string;
  investedAmount: number;
  sourceAccountId?: string; // Primary wallet it went from (e.g. 'acc_bank')
  sourceLabel?: string; // e.g. 'From Bank' or 'Bank, UPI' or 'Existing'
  note?: string;
  updatedAt: number;
}

export interface CurrencyConfig {
  code: 'INR' | 'USD' | 'EUR' | 'GBP';
  symbol: string;
  locale: string;
}

export type FontPresetId = 'outfit' | 'dmsans' | 'century' | 'editorial' | 'mono';
export type TrackingLevel = 'relaxed' | 'airy' | 'wide';

export interface TypographyPrefs {
  preset: FontPresetId;
  tracking: TrackingLevel;
}

export interface FolioLedgerState {
  version: number;
  currency: CurrencyConfig;
  typography?: TypographyPrefs;
  accounts: AccountWallet[];
  categories: CategoryNode[];
  transactions: FolioTransaction[];
  recurring?: RecurringFlowTemplate[];
  investments?: InvestmentHolding[];
}

export interface ParticleBurstEvent {
  id: string;
  kind: FlowKind;
  fromAnchor: string;
  toAnchor: string;
  color: string;
  amountLabel: string;
}

export interface FolioDesktopAPI {
  isDesktop: boolean;
  loadData: () => Promise<{ data: FolioLedgerState | null; storagePath: string }>;
  saveData: (payload: FolioLedgerState) => Promise<{ ok: boolean; path?: string }>;
  exportJson: (payload: FolioLedgerState) => Promise<{ canceled: boolean; filePath?: string }>;
  importJson: () => Promise<{ canceled: boolean; data?: FolioLedgerState; error?: string }>;
  exportCsv: (csvText: string) => Promise<{ canceled: boolean; filePath?: string }>;
  revealStorage: () => Promise<{ ok: boolean }>;
  windowControl: (action: 'minimize' | 'maximize' | 'close') => Promise<boolean>;
  isMaximized: () => Promise<boolean>;
  onMaximizeChange: (cb: (maximized: boolean) => void) => () => void;
}

declare global {
  interface Window {
    folioDesktop?: FolioDesktopAPI;
  }
}
