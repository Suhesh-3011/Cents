import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Check, RefreshCw } from 'lucide-react';
import {
  AccountWallet,
  CurrencyConfig,
  FolioTransaction,
  PaymentChannel,
  TransferSubtype,
} from '../types/folio';
import { TRANSFER_SUBTYPES } from '../data/defaultLedger';
import { formatMoney } from '../utils/storage';

interface TransferConduitStudioProps {
  accounts: AccountWallet[];
  currency: CurrencyConfig;
  onExecuteTransfer: (tx: Omit<FolioTransaction, 'id' | 'createdAt'>) => void;
}

/**
 * Interactive Node-to-Node Circular Transfer Conduit Studio:
 * Places every wallet around an orbital ring. Selecting From & To draws a live curved ink stream
 * with animated directional droplets racing between the two nodes.
 */
export const TransferConduitStudio: React.FC<TransferConduitStudioProps> = ({
  accounts,
  currency,
  onExecuteTransfer,
}) => {
  const [fromId, setFromId] = useState<string>(accounts[0]?.id ?? '');
  const [toId, setToId] = useState<string>(accounts[1]?.id ?? accounts[0]?.id ?? '');
  const [subtype, setSubtype] = useState<TransferSubtype>('upi_instant');
  const [channel, setChannel] = useState<PaymentChannel>('upi');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [pickingRole, setPickingRole] = useState<'from' | 'to'>('to');
  const [stamped, setStamped] = useState(false);

  const cx = 250;
  const cy = 180;
  const orbitR = 122;

  const positions = accounts.map((acc, idx) => {
    const angle = -Math.PI / 2 + (idx * Math.PI * 2) / Math.max(1, accounts.length);
    return {
      acc,
      x: cx + Math.cos(angle) * orbitR,
      y: cy + Math.sin(angle) * orbitR,
    };
  });

  const fromNode = positions.find((p) => p.acc.id === fromId) ?? positions[0];
  const toNode = positions.find((p) => p.acc.id === toId) ?? positions[1] ?? positions[0];

  const handleNodeClick = (accId: string) => {
    if (pickingRole === 'from') {
      setFromId(accId);
      if (accId === toId) {
        const other = accounts.find((a) => a.id !== accId);
        if (other) setToId(other.id);
      }
      setPickingRole('to');
    } else {
      if (accId === fromId) {
        setFromId(toId);
        setToId(accId);
      } else {
        setToId(accId);
      }
    }
  };

  const handleSwap = () => {
    setFromId(toId);
    setToId(fromId);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!num || num <= 0 || fromId === toId) return;
    const meta = TRANSFER_SUBTYPES.find((t) => t.id === subtype);
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(today.getDate()).padStart(2, '0')}`;

    onExecuteTransfer({
      kind: 'transfer',
      amount: Math.round(num * 100) / 100,
      title: note.trim() || meta?.label || 'Wallet Transfer',
      date: iso,
      channel,
      fromAccountId: fromId,
      toAccountId: toId,
      transferSubtype: subtype,
    });

    setAmount('');
    setNote('');
    setStamped(true);
    window.setTimeout(() => setStamped(false), 900);
  };

  const arcD =
    fromNode && toNode && fromNode.acc.id !== toNode.acc.id
      ? `M ${fromNode.x} ${fromNode.y} Q ${cx} ${cy} ${toNode.x} ${toNode.y}`
      : '';

  return (
    <div className="transfer-studio-grid">
      <div className="conduit-orbit-canvas">
        <div className="sheet-header" style={{ marginBottom: 4 }}>
          <div>
            <h3 className="sheet-title">Conduit Ring</h3>
            <span className="sheet-subtitle">Tap wallets to route transfer</span>
          </div>
          <div className="editorial-period-row">
            <button
              type="button"
              className={`period-tag-btn ${pickingRole === 'from' ? 'active' : ''}`}
              onClick={() => setPickingRole('from')}
            >
              Pick Source
            </button>
            <button
              type="button"
              className={`period-tag-btn ${pickingRole === 'to' ? 'active' : ''}`}
              onClick={() => setPickingRole('to')}
            >
              Pick Target
            </button>
          </div>
        </div>

        <svg viewBox="0 0 500 360" className="conduit-arena-svg">
          <circle
            cx={cx}
            cy={cy}
            r={orbitR}
            fill="none"
            stroke="rgba(23,22,20,0.1)"
            strokeWidth="1.5"
            strokeDasharray="5 6"
          />

          {/* Curved Animated Conduit Stream */}
          {arcD && (
            <g>
              <path
                d={arcD}
                fill="none"
                stroke="rgba(41, 86, 216, 0.16)"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d={arcD}
                fill="none"
                stroke="#2956D8"
                strokeWidth="3"
                strokeDasharray="8 10"
                strokeLinecap="round"
                className="conduit-live-arc"
              />
              {/* Center hub emblem */}
              <circle cx={cx} cy={cy} r={20} fill="#FFFFFF" stroke="#2956D8" strokeWidth={2} />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fontSize="13"
                fontWeight={900}
                fill="#2956D8"
              >
                ⇄
              </text>
            </g>
          )}

          {/* Wallet Ring Nodes */}
          {positions.map(({ acc, x, y }) => {
            const isFrom = acc.id === fromId;
            const isTo = acc.id === toId;
            const borderCol = isFrom ? '#E0482D' : isTo ? '#138458' : 'rgba(23,22,20,0.2)';
            const fillCol = isFrom ? '#FDECE8' : isTo ? '#E6F5EE' : '#FAF8F4';

            return (
              <motion.g
                key={acc.id}
                style={{ cursor: 'pointer' }}
                onClick={() => handleNodeClick(acc.id)}
                whileHover={{ scale: 1.06 }}
              >
                <rect
                  x={x - 66}
                  y={y - 31}
                  width={132}
                  height={62}
                  rx={16}
                  fill={fillCol}
                  stroke={borderCol}
                  strokeWidth={isFrom || isTo ? 2.5 : 1.3}
                />
                {(isFrom || isTo) && (
                  <text
                    x={x}
                    y={y - 14}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight={900}
                    fill={isFrom ? '#E0482D' : '#138458'}
                  >
                    {isFrom ? 'FROM SOURCE' : 'TO TARGET'}
                  </text>
                )}
                <text
                  x={x}
                  y={isFrom || isTo ? y + 1 : y - 4}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight={800}
                  fill="#171614"
                >
                  {acc.name}
                </text>
                <text
                  x={x}
                  y={isFrom || isTo ? y + 17 : y + 14}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={900}
                  fill="#3D3A35"
                >
                  {formatMoney(acc.balance, currency)}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      <form className="transfer-desk-panel" onSubmit={handleSubmit}>
        <div>
          <span className="editorial-kicker">Dispatch Transfer</span>
          <h3 className="sheet-title" style={{ marginTop: 4 }}>
            {fromNode?.acc.name ?? 'Source'} → {toNode?.acc.name ?? 'Target'}
          </h3>
        </div>

        <button
          type="button"
          className="paper-icon-btn"
          style={{ alignSelf: 'flex-start' }}
          onClick={handleSwap}
        >
          <RefreshCw size={13} />
          <span>Reverse Conduit Direction</span>
        </button>

        <div>
          <span className="paper-field-label">Transfer Method</span>
          <div className="transfer-modes-list" style={{ marginTop: 6 }}>
            {TRANSFER_SUBTYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`transfer-mode-card ${subtype === t.id ? 'active' : ''}`}
                onClick={() => {
                  setSubtype(t.id);
                  setChannel(t.defaultChannel);
                }}
              >
                <strong>{t.label}</strong>
                <small>{t.desc}</small>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="paper-field-label">Amount to Move</span>
          <div className="paper-big-amount-box" style={{ marginTop: 5 }}>
            <span>{currency.symbol}</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <span className="paper-field-label">Memo (Optional)</span>
          <input
            type="text"
            className="paper-input"
            style={{ marginTop: 5 }}
            placeholder="e.g. Weekly cash float or vault deposit"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <motion.button
          type="submit"
          className="paper-stamp-submit-btn transfer"
          whileTap={{ scale: 0.97 }}
          disabled={!parseFloat(amount) || fromId === toId}
        >
          {stamped ? (
            <>
              <Check size={17} />
              Transfer Stamped!
            </>
          ) : (
            <>
              <ArrowLeftRight size={17} />
              Send Across Conduit
            </>
          )}
        </motion.button>
      </form>
    </div>
  );
};
