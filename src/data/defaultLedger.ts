import {
  AccountWallet,
  CategoryNode,
  CurrencyConfig,
  FolioLedgerState,
  FolioTransaction,
  InvestmentBucketId,
  InvestmentHolding,
  PaymentChannel,
  TransferSubtype,
} from '../types/folio';

export const CURRENCIES: CurrencyConfig[] = [
  { code: 'INR', symbol: '₹', locale: 'en-IN' },
  { code: 'USD', symbol: '$', locale: 'en-US' },
  { code: 'EUR', symbol: '€', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', locale: 'en-GB' },
];

export const PAYMENT_CHANNELS: { id: PaymentChannel; label: string; short: string }[] = [
  { id: 'upi', label: 'UPI', short: 'UPI' },
  { id: 'bank_transfer', label: 'Bank Wire', short: 'Wire' },
  { id: 'card', label: 'Card', short: 'Card' },
  { id: 'cash', label: 'Cash', short: 'Cash' },
  { id: 'wallet', label: 'Wallet', short: 'Wallet' },
  { id: 'autopay', label: 'AutoPay', short: 'AutoPay' },
  { id: 'p2p_split', label: 'Split', short: 'Split' },
];

export const TRANSFER_SUBTYPES: {
  id: TransferSubtype;
  label: string;
  desc: string;
  defaultChannel: PaymentChannel;
}[] = [
  {
    id: 'upi_instant',
    label: 'UPI Move',
    desc: 'Instant account shift',
    defaultChannel: 'upi',
  },
  {
    id: 'wallet_topup',
    label: 'Top-Up',
    desc: 'Load daily wallet',
    defaultChannel: 'upi',
  },
  {
    id: 'atm_cash',
    label: 'Cash Out',
    desc: 'ATM to cash pocket',
    defaultChannel: 'cash',
  },
  {
    id: 'savings_allocation',
    label: 'To Vault',
    desc: 'Move to savings',
    defaultChannel: 'bank_transfer',
  },
  {
    id: 'bank_wire',
    label: 'Bank Wire',
    desc: 'NEFT / IMPS transfer',
    defaultChannel: 'bank_transfer',
  },
  {
    id: 'card_settlement',
    label: 'Card Bill',
    desc: 'Settle card dues',
    defaultChannel: 'bank_transfer',
  },
];

export const DEFAULT_ACCOUNTS: AccountWallet[] = [
  {
    id: 'acc_bank',
    name: 'Bank',
    kind: 'bank',
    balance: 48650,
    color: '#34D399',
    accent: '#059669',
    lastFour: '4821',
  },
  {
    id: 'acc_upi',
    name: 'UPI',
    kind: 'upi',
    balance: 6420,
    color: '#38BDF8',
    accent: '#0284C7',
    lastFour: 'UPI',
  },
  {
    id: 'acc_cash',
    name: 'Cash',
    kind: 'cash',
    balance: 2350,
    color: '#FBBF24',
    accent: '#D97706',
    lastFour: 'CASH',
  },
  {
    id: 'acc_savings',
    name: 'Savings',
    kind: 'savings',
    balance: 85000,
    color: '#A78BFA',
    accent: '#7C3AED',
    lastFour: '9014',
  },
];

export const DEFAULT_CATEGORIES: CategoryNode[] = [
  {
    id: 'cat_groceries',
    name: 'Groceries',
    flow: 'spending',
    color: '#34D399',
    icon: 'ShoppingBasket',
    items: [
      { id: 'sub_milk', name: 'Milk', emoji: '🥛' },
      { id: 'sub_vegetables', name: 'Vegetables', emoji: '🥦' },
      { id: 'sub_fruits', name: 'Fruits', emoji: '🍎' },
      { id: 'sub_grains', name: 'Grains', emoji: '🌾' },
      { id: 'sub_protein', name: 'Eggs', emoji: '🥚' },
      { id: 'sub_snacks', name: 'Snacks', emoji: '🧃' },
    ],
  },
  {
    id: 'cat_subscriptions',
    name: 'Subscriptions',
    flow: 'spending',
    color: '#818CF8',
    icon: 'Sparkles',
    items: [
      { id: 'sub_ai', name: 'AI', emoji: '🤖' },
      { id: 'sub_entertainment', name: 'Entertainment', emoji: '🎬' },
      { id: 'sub_music', name: 'Music', emoji: '🎧' },
      { id: 'sub_cloud', name: 'Cloud', emoji: '☁️' },
      { id: 'sub_productivity', name: 'Apps', emoji: '⚡' },
      { id: 'sub_reading', name: 'News', emoji: '📰' },
    ],
  },
  {
    id: 'cat_studies',
    name: 'Studies',
    flow: 'spending',
    color: '#38BDF8',
    icon: 'GraduationCap',
    items: [
      { id: 'sub_books', name: 'Books', emoji: '📚' },
      { id: 'sub_courses', name: 'Courses', emoji: '🎓' },
      { id: 'sub_lab', name: 'Lab Gear', emoji: '🔬' },
      { id: 'sub_exams', name: 'Exams', emoji: '📝' },
      { id: 'sub_printing', name: 'Prints', emoji: '🖨️' },
    ],
  },
  {
    id: 'cat_stationery',
    name: 'Stationery',
    flow: 'spending',
    color: '#FBBF24',
    icon: 'PenTool',
    items: [
      { id: 'sub_notebooks', name: 'Notebooks', emoji: '📓' },
      { id: 'sub_pens', name: 'Pens', emoji: '🖊️' },
      { id: 'sub_markers', name: 'Markers', emoji: '🖍️' },
      { id: 'sub_files', name: 'Folders', emoji: '🗂️' },
      { id: 'sub_desk', name: 'Clips', emoji: '📎' },
    ],
  },
  {
    id: 'cat_dining',
    name: 'Dining',
    flow: 'spending',
    color: '#FB7185',
    icon: 'Coffee',
    items: [
      { id: 'sub_coffee', name: 'Coffee', emoji: '☕' },
      { id: 'sub_meals', name: 'Meals', emoji: '🍜' },
      { id: 'sub_delivery', name: 'Delivery', emoji: '🛵' },
      { id: 'sub_canteen', name: 'Canteen', emoji: '🥪' },
    ],
  },
  {
    id: 'cat_transport',
    name: 'Transport',
    flow: 'spending',
    color: '#2DD4BF',
    icon: 'TrainFront',
    items: [
      { id: 'sub_metro', name: 'Metro', emoji: '🚇' },
      { id: 'sub_cab', name: 'Cab', emoji: '🚕' },
      { id: 'sub_fuel', name: 'Fuel', emoji: '⛽' },
      { id: 'sub_tickets', name: 'Travel', emoji: '✈️' },
    ],
  },
  {
    id: 'cat_utilities',
    name: 'Bills',
    flow: 'spending',
    color: '#F472B6',
    icon: 'Zap',
    items: [
      { id: 'sub_wifi', name: 'Wi-Fi', emoji: '📡' },
      { id: 'sub_power', name: 'Power', emoji: '💡' },
      { id: 'sub_rent', name: 'Rent', emoji: '🏠' },
      { id: 'sub_mobile', name: 'Mobile', emoji: '📱' },
      { id: 'sub_health', name: 'Health', emoji: '💊' },
    ],
  },
  {
    id: 'cat_tech',
    name: 'Tech & Gear',
    flow: 'spending',
    color: '#6366F1',
    icon: 'Cpu',
    items: [
      { id: 'sub_cables', name: 'Adapters', emoji: '🔌' },
      { id: 'sub_parts', name: 'Hardware', emoji: '⚙️' },
      { id: 'sub_peripherals', name: 'Accessories', emoji: '🖱️' },
      { id: 'sub_repairs', name: 'Repairs', emoji: '🛠️' },
    ],
  },

  {
    id: 'cat_income_work',
    name: 'Work',
    flow: 'received',
    color: '#10B981',
    icon: 'Briefcase',
    items: [
      { id: 'sub_stipend', name: 'Stipend', emoji: '🏛️' },
      { id: 'sub_salary', name: 'Salary', emoji: '💼' },
      { id: 'sub_ta', name: 'Fellowship', emoji: '🎓' },
      { id: 'sub_bonus', name: 'Bonus', emoji: '🏆' },
    ],
  },
  {
    id: 'cat_income_freelance',
    name: 'Projects',
    flow: 'received',
    color: '#34D399',
    icon: 'Code2',
    items: [
      { id: 'sub_client', name: 'Payout', emoji: '💻' },
      { id: 'sub_consulting', name: 'Consulting', emoji: '🧠' },
      { id: 'sub_prize', name: 'Grant', emoji: '🚀' },
    ],
  },
  {
    id: 'cat_income_transfers_in',
    name: 'Refunds',
    flow: 'received',
    color: '#2DD4BF',
    icon: 'ArrowDownLeft',
    items: [
      { id: 'sub_family', name: 'Allowance', emoji: '🏡' },
      { id: 'sub_split_in', name: 'Split Back', emoji: '🤝' },
      { id: 'sub_refund', name: 'Cashback', emoji: '✨' },
      { id: 'sub_interest', name: 'Interest', emoji: '📈' },
    ],
  },
  {
    id: 'cat_income_grants',
    name: 'Grants',
    flow: 'received',
    color: '#8B5CF6',
    icon: 'Award',
    items: [
      { id: 'sub_scholarship', name: 'Scholarship', emoji: '🎖️' },
      { id: 'sub_award', name: 'Research Grant', emoji: '🔬' },
      { id: 'sub_dividend', name: 'Returns', emoji: '📊' },
    ],
  },
];

function daysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createStarterTransactions(): FolioTransaction[] {
  const now = Date.now();
  return [
    {
      id: 'tx_101',
      kind: 'received',
      amount: 38000,
      title: 'Stipend',
      date: daysAgoISO(12),
      createdAt: now - 12 * 86400000,
      channel: 'bank_transfer',
      accountId: 'acc_bank',
      categoryId: 'cat_income_work',
      splits: [{ subItemId: 'sub_stipend', subItemName: 'Stipend', emoji: '🏛️', amount: 38000 }],
    },
    {
      id: 'tx_102',
      kind: 'transfer',
      amount: 10000,
      title: 'Bank → Savings',
      date: daysAgoISO(11),
      createdAt: now - 11 * 86400000,
      channel: 'bank_transfer',
      fromAccountId: 'acc_bank',
      toAccountId: 'acc_savings',
      transferSubtype: 'savings_allocation',
    },
    {
      id: 'tx_103',
      kind: 'spending',
      amount: 2450,
      title: 'Subscriptions',
      date: daysAgoISO(9),
      createdAt: now - 9 * 86400000,
      channel: 'autopay',
      accountId: 'acc_bank',
      categoryId: 'cat_subscriptions',
      splits: [
        { subItemId: 'sub_ai', subItemName: 'AI', emoji: '🤖', amount: 1800 },
        { subItemId: 'sub_entertainment', subItemName: 'Entertainment', emoji: '🎬', amount: 499 },
        { subItemId: 'sub_music', subItemName: 'Music', emoji: '🎧', amount: 151 },
      ],
    },
    {
      id: 'tx_104',
      kind: 'spending',
      amount: 845,
      title: 'Groceries',
      date: daysAgoISO(7),
      createdAt: now - 7 * 86400000,
      channel: 'upi',
      accountId: 'acc_upi',
      categoryId: 'cat_groceries',
      splits: [
        { subItemId: 'sub_milk', subItemName: 'Milk', emoji: '🥛', amount: 165 },
        { subItemId: 'sub_vegetables', subItemName: 'Vegetables', emoji: '🥦', amount: 340 },
        { subItemId: 'sub_fruits', subItemName: 'Fruits', emoji: '🍎', amount: 340 },
      ],
    },
    {
      id: 'tx_105',
      kind: 'spending',
      amount: 1680,
      title: 'Studies',
      date: daysAgoISO(5),
      createdAt: now - 5 * 86400000,
      channel: 'card',
      accountId: 'acc_bank',
      categoryId: 'cat_studies',
      splits: [
        { subItemId: 'sub_books', subItemName: 'Books', emoji: '📚', amount: 980 },
        { subItemId: 'sub_lab', subItemName: 'Lab Gear', emoji: '🔬', amount: 700 },
      ],
    },
    {
      id: 'tx_106',
      kind: 'transfer',
      amount: 3500,
      title: 'Bank → UPI',
      date: daysAgoISO(4),
      createdAt: now - 4 * 86400000,
      channel: 'upi',
      fromAccountId: 'acc_bank',
      toAccountId: 'acc_upi',
      transferSubtype: 'wallet_topup',
    },
    {
      id: 'tx_107',
      kind: 'spending',
      amount: 460,
      title: 'Stationery',
      date: daysAgoISO(3),
      createdAt: now - 3 * 86400000,
      channel: 'upi',
      accountId: 'acc_upi',
      categoryId: 'cat_stationery',
      splits: [
        { subItemId: 'sub_notebooks', subItemName: 'Notebooks', emoji: '📓', amount: 280 },
        { subItemId: 'sub_pens', subItemName: 'Pens', emoji: '🖊️', amount: 180 },
      ],
    },
    {
      id: 'tx_108',
      kind: 'received',
      amount: 1450,
      title: 'Split Back',
      date: daysAgoISO(2),
      createdAt: now - 2 * 86400000,
      channel: 'p2p_split',
      accountId: 'acc_upi',
      categoryId: 'cat_income_transfers_in',
      splits: [
        { subItemId: 'sub_split_in', subItemName: 'Split Back', emoji: '🤝', amount: 1450 },
      ],
    },
    {
      id: 'tx_109',
      kind: 'spending',
      amount: 510,
      title: 'Groceries',
      date: daysAgoISO(1),
      createdAt: now - 1 * 86400000,
      channel: 'cash',
      accountId: 'acc_cash',
      categoryId: 'cat_groceries',
      splits: [
        { subItemId: 'sub_milk', subItemName: 'Milk', emoji: '🥛', amount: 120 },
        { subItemId: 'sub_fruits', subItemName: 'Fruits', emoji: '🍎', amount: 230 },
        { subItemId: 'sub_vegetables', subItemName: 'Vegetables', emoji: '🥦', amount: 160 },
      ],
    },
    {
      id: 'tx_110',
      kind: 'spending',
      amount: 320,
      title: 'Coffee',
      date: daysAgoISO(0),
      createdAt: now - 3600000,
      channel: 'upi',
      accountId: 'acc_upi',
      categoryId: 'cat_dining',
      splits: [{ subItemId: 'sub_coffee', subItemName: 'Coffee', emoji: '☕', amount: 320 }],
    },
  ];
}

export const INVESTMENT_BUCKETS: {
  id: InvestmentBucketId;
  name: string;
  color: string;
  tint: string;
  instruments: { name: string; emoji: string }[];
}[] = [
  {
    id: 'deposits',
    name: 'Deposits (FD & RD)',
    color: '#0E7C7B',
    tint: '#E5F5F5',
    instruments: [
      { name: 'FD', emoji: '🏛️' },
      { name: 'RD', emoji: '📅' },
      { name: 'PPF / Deposit', emoji: '🔒' },
    ],
  },
  {
    id: 'stocks',
    name: 'Stocks & Shares',
    color: '#1D5ED6',
    tint: '#E8F0FE',
    instruments: [
      { name: 'Shares', emoji: '📈' },
      { name: 'Index ETF', emoji: '📊' },
      { name: 'IPO / Equity', emoji: '🚀' },
    ],
  },
  {
    id: 'bonds',
    name: 'Bonds & Gold',
    color: '#B4690E',
    tint: '#FDF2E3',
    instruments: [
      { name: 'Govt Bond', emoji: '📜' },
      { name: 'Corp Bond', emoji: '🏢' },
      { name: 'Gold Bond', emoji: '🪙' },
    ],
  },
  {
    id: 'funds',
    name: 'Mutual Funds',
    color: '#5736C6',
    tint: '#EFEBFD',
    instruments: [
      { name: 'Equity SIP', emoji: '🌱' },
      { name: 'Debt Fund', emoji: '🛡️' },
      { name: 'Hybrid Fund', emoji: '⚖️' },
    ],
  },
];

export const QUICK_INSTRUMENTS: {
  name: string;
  emoji: string;
  bucket: InvestmentBucketId;
}[] = [
  { name: 'FD', emoji: '🏛️', bucket: 'deposits' },
  { name: 'RD', emoji: '📅', bucket: 'deposits' },
  { name: 'Shares', emoji: '📈', bucket: 'stocks' },
  { name: 'ETF', emoji: '📊', bucket: 'stocks' },
  { name: 'Bonds', emoji: '📜', bucket: 'bonds' },
  { name: 'Gold', emoji: '🪙', bucket: 'bonds' },
  { name: 'SIP / Fund', emoji: '🌱', bucket: 'funds' },
];

export const DEFAULT_INVESTMENTS: InvestmentHolding[] = [
  {
    id: 'inv_fd_1',
    name: 'Bank FD',
    bucket: 'deposits',
    instrument: 'FD',
    emoji: '🏛️',
    investedAmount: 50000,
    sourceAccountId: 'acc_bank',
    sourceLabel: 'From Bank',
    note: '1 Yr Deposit',
    updatedAt: Date.now() - 10 * 86400000,
  },
  {
    id: 'inv_rd_1',
    name: 'Monthly RD',
    bucket: 'deposits',
    instrument: 'RD',
    emoji: '📅',
    investedAmount: 15000,
    sourceAccountId: 'acc_bank',
    sourceLabel: 'From Bank',
    note: '₹2,500/mo',
    updatedAt: Date.now() - 6 * 86400000,
  },
  {
    id: 'inv_shares_1',
    name: 'Equity Shares',
    bucket: 'stocks',
    instrument: 'Shares',
    emoji: '📈',
    investedAmount: 24000,
    sourceAccountId: 'acc_upi',
    sourceLabel: 'From UPI',
    updatedAt: Date.now() - 3 * 86400000,
  },
  {
    id: 'inv_bonds_1',
    name: 'Govt Bonds',
    bucket: 'bonds',
    instrument: 'Bonds',
    emoji: '📜',
    investedAmount: 20000,
    sourceAccountId: 'acc_bank',
    sourceLabel: 'From Bank',
    updatedAt: Date.now() - 8 * 86400000,
  },
];

export function createDefaultLedger(): FolioLedgerState {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return {
    version: 3,
    currency: CURRENCIES[0],
    accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
    categories: DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      items: c.items.map((it) => ({ ...it })),
    })),
    transactions: createStarterTransactions(),
    recurring: [
      {
        id: 'rec_wifi',
        kind: 'spending',
        amount: 799,
        title: 'Wi-Fi',
        channel: 'autopay',
        accountId: 'acc_bank',
        categoryId: 'cat_utilities',
        splits: [{ subItemId: 'sub_wifi', subItemName: 'Wi-Fi', emoji: '📡', amount: 799 }],
        dayOfMonth: 5,
        lastStampedMonth: undefined, // Due this month for 1-tap demo!
      },
      {
        id: 'rec_ai',
        kind: 'spending',
        amount: 1800,
        title: 'AI',
        channel: 'autopay',
        accountId: 'acc_bank',
        categoryId: 'cat_subscriptions',
        splits: [{ subItemId: 'sub_ai', subItemName: 'AI', emoji: '🤖', amount: 1800 }],
        dayOfMonth: 18,
        lastStampedMonth: ym,
      },
    ],
    investments: DEFAULT_INVESTMENTS.map((inv) => ({ ...inv })),
  };
}

export function createCleanEmptyLedger(currentCurrency?: CurrencyConfig): FolioLedgerState {
  return {
    version: 3,
    currency: currentCurrency ?? CURRENCIES[0],
    accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a, balance: 0 })),
    categories: DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      items: c.items.map((it) => ({ ...it })),
    })),
    transactions: [],
    recurring: [],
    investments: [],
  };
}
