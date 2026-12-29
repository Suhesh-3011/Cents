import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Banknote,
  Check,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Vault,
  X,
} from 'lucide-react';
import { AccountWallet, CurrencyConfig } from '../types/folio';
import { OdometerAmount } from './OdometerAmount';

interface WalletFanDeckProps {
  accounts: AccountWallet[];
  currency: CurrencyConfig;
  selectedAccountId: string | null;
  onSelectAccount: (id: string | null) => void;
  onAddAccount: (wallet: Omit<AccountWallet, 'id'>) => void;
  onUpdateAccount: (id: string, updates: { name: string; balance: number }) => void;
  onDeleteAccount: (id: string) => void;
}

const CARD_GRADIENTS = [
  'linear-gradient(135deg, #1E242B 0%, #343D46 100%)',
  'linear-gradient(135deg, #136F50 0%, #1CA376 100%)',
  'linear-gradient(135deg, #254EDB 0%, #4472F5 100%)',
  'linear-gradient(135deg, #B85128 0%, #DF6A3B 100%)',
  'linear-gradient(135deg, #6438A8 0%, #8758D4 100%)',
];

function CardSymbol({ kind }: { kind: AccountWallet['kind'] }) {
  switch (kind) {
    case 'bank':
      return <Landmark size={13} />;
    case 'upi':
      return <Smartphone size={13} />;
    case 'cash':
      return <Banknote size={13} />;
    case 'savings':
      return <Vault size={13} />;
    case 'card':
      return <CreditCard size={13} />;
  }
}

export const WalletFanDeck: React.FC<WalletFanDeckProps> = ({
  accounts,
  currency,
  selectedAccountId,
  onSelectAccount,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
}) => {
  const [fanned, setFanned] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountWallet['kind']>('bank');
  const [bal, setBal] = useState('');

  // Inline Edit Opening/Current Balance & Rename for selected or picked card
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editBal, setEditBal] = useState('');

  const editingAccount = accounts.find((a) => a.id === editingId) ?? null;

  useEffect(() => {
    if (editingAccount) {
      setEditName(editingAccount.name);
      setEditBal(String(editingAccount.balance));
    }
  }, [editingAccount?.id]);

  const startEditing = (targetId: string) => {
    const found = accounts.find((a) => a.id === targetId);
    if (!found) return;
    setAdding(false);
    setEditingId(found.id);
    setEditName(found.name);
    setEditBal(String(found.balance));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddAccount({
      name: name.trim(),
      kind,
      balance: Number(bal) || 0,
      color: '#138458',
      accent: '#0f6a46',
      lastFour: kind.toUpperCase(),
    });
    setName('');
    setBal('');
    setAdding(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || !editName.trim()) return;
    const parsedBal = Number(editBal);
    onUpdateAccount(editingAccount.id, {
      name: editName.trim(),
      balance: Number.isFinite(parsedBal) ? Math.round(parsedBal * 100) / 100 : 0,
    });
    setEditingId(null);
  };

  const count = accounts.length;
  const mid = (count - 1) / 2;

  return (
    <div
      className="wallet-fan-stage"
      onMouseEnter={() => setFanned(true)}
      onMouseLeave={() => setFanned(false)}
    >
      <div className="wallet-fan-header">
        <div>
          <span className="editorial-kicker">Wallet Pocket ({count})</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="paper-icon-btn"
            title="Edit card name or set starting balance"
            onClick={() => {
              if (editingId) {
                setEditingId(null);
              } else {
                startEditing(selectedAccountId ?? accounts[0]?.id ?? '');
              }
            }}
          >
            <Pencil size={12} />
            <span>{editingId ? 'Done' : 'Edit Balance'}</span>
          </button>
          <button
            type="button"
            className="paper-icon-btn"
            onClick={() => {
              setEditingId(null);
              setAdding((v) => !v);
            }}
          >
            {adding ? <X size={13} /> : <Plus size={13} />}
            <span>{adding ? 'Close' : 'New Card'}</span>
          </button>
        </div>
      </div>

      <div className="wallet-fan-deck-area">
        {accounts.map((acc, idx) => {
          const offset = idx - mid;
          const isSelected = selectedAccountId === acc.id || editingId === acc.id;
          const spreadX = fanned ? offset * 84 : offset * 48;
          const rot = isSelected ? 0 : fanned ? offset * 7.5 : offset * 4.5;
          const liftY = isSelected
            ? -22
            : fanned
            ? Math.abs(offset) * 4 - 6
            : Math.abs(offset) * 5;

          return (
            <motion.div
              key={acc.id}
              data-folio-anchor={`account-${acc.id}`}
              className="physical-wallet-card"
              onClick={() => {
                if (editingId) {
                  startEditing(acc.id);
                } else {
                  onSelectAccount(selectedAccountId === acc.id ? null : acc.id);
                }
              }}
              animate={{
                x: spreadX,
                y: liftY,
                rotate: rot,
                scale: isSelected ? 1.06 : 1,
                zIndex: isSelected ? 30 : idx + 1,
              }}
              whileHover={{
                y: -20,
                scale: 1.05,
                zIndex: 28,
              }}
              transition={{
                type: 'spring',
                stiffness: 270,
                damping: 22,
              }}
              style={{
                background: CARD_GRADIENTS[idx % CARD_GRADIENTS.length],
                outline: isSelected ? '3px solid #171614' : 'none',
                outlineOffset: '3px',
              }}
            >
              <div className="physical-card-top">
                <span className="physical-card-chip">
                  <CardSymbol kind={acc.kind} />
                </span>
                <span className="physical-card-kind">
                  {acc.lastFour ?? acc.kind}
                </span>
              </div>

              <div>
                <div className="physical-card-name">{acc.name}</div>
                <div className="physical-card-bal">
                  <OdometerAmount
                    value={acc.balance}
                    currency={currency}
                    flashOnChange={false}
                  />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="wallet-fan-footer">
        <span>
          {editingAccount
            ? `Editing ${editingAccount.name} · Tap another card to switch`
            : selectedAccountId
            ? `${accounts.find((a) => a.id === selectedAccountId)?.name} selected · Click to clear`
            : 'Hover to fan · Click card to filter'}
        </span>
        {selectedAccountId && !editingId && (
          <button
            type="button"
            className="paper-text-btn"
            onClick={() => startEditing(selectedAccountId)}
          >
            Set Balance
          </button>
        )}
      </div>

      {/* Inline Edit Balance / Rename / Delete Drawer */}
      <AnimatePresence>
        {editingAccount && (
          <motion.form
            className="add-pocket-form"
            onSubmit={handleSaveEdit}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            <select
              value={editingAccount.id}
              onChange={(e) => startEditing(e.target.value)}
              style={{ maxWidth: 115, fontWeight: 600 }}
              title="Choose wallet to edit"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Card name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
            />
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="Current balance"
              value={editBal}
              onChange={(e) => setEditBal(e.target.value)}
              required
            />
            <button
              type="submit"
              className="paper-icon-btn"
              style={{ background: '#171614', color: '#fff' }}
              title="Save balance & name"
            >
              <Check size={13} />
              <span>Save</span>
            </button>
            {accounts.length > 1 && (
              <button
                type="button"
                className="paper-icon-btn"
                style={{ color: '#E0482D', padding: '0 9px' }}
                title={`Remove ${editingAccount.name}`}
                onClick={() => {
                  const target = editingAccount.id;
                  setEditingId(null);
                  onDeleteAccount(target);
                }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </motion.form>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {adding && (
          <motion.form
            className="add-pocket-form"
            onSubmit={handleCreate}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
          >
            <input
              type="text"
              placeholder="Card name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as AccountWallet['kind'])}
            >
              <option value="bank">Bank</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="savings">Vault</option>
              <option value="card">Card</option>
            </select>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="Balance"
              value={bal}
              onChange={(e) => setBal(e.target.value)}
            />
            <button type="submit" className="paper-icon-btn">
              Add
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};
