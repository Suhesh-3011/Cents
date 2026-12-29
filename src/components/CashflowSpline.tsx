import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CurrencyConfig, FolioTransaction } from '../types/folio';
import { formatMoney } from '../utils/storage';

interface HorizonInkRibbonProps {
  transactions: FolioTransaction[];
  currency: CurrencyConfig;
}

interface DayBucket {
  date: string;
  label: string;
  spending: number;
  received: number;
  transfer: number;
}

function catmullSpline(pts: { x: number; y: number }[], maxY: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(maxY, p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(maxY, p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(
      1
    )}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const CashflowSpline: React.FC<HorizonInkRibbonProps> = ({
  transactions,
  currency,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const days = useMemo(() => {
    const arr: DayBucket[] = [];
    const map = new Map<string, DayBucket>();
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const b: DayBucket = { date: iso, label, spending: 0, received: 0, transfer: 0 };
      arr.push(b);
      map.set(iso, b);
    }
    for (const tx of transactions) {
      const b = map.get(tx.date);
      if (!b) continue;
      if (tx.kind === 'spending') b.spending += tx.amount;
      else if (tx.kind === 'received') b.received += tx.amount;
      else if (tx.kind === 'transfer') b.transfer += tx.amount;
    }
    return arr;
  }, [transactions]);

  const w = 680;
  const h = 128;
  const padX = 24;
  const padTop = 16;
  const padBot = 24;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;

  const compress = (v: number) => Math.sqrt(Math.max(0, v));
  const maxVal = Math.max(
    10,
    ...days.map((d) => Math.max(compress(d.spending), compress(d.received), compress(d.transfer)))
  );

  const spendPts = days.map((d, i) => ({
    x: padX + (i / (days.length - 1)) * plotW,
    y: padTop + plotH - (compress(d.spending) / maxVal) * plotH,
  }));
  const recPts = days.map((d, i) => ({
    x: padX + (i / (days.length - 1)) * plotW,
    y: padTop + plotH - (compress(d.received) / maxVal) * plotH,
  }));

  const spendD = catmullSpline(spendPts, padTop + plotH);
  const recD = catmullSpline(recPts, padTop + plotH);
  const active = hoverIdx !== null ? days[hoverIdx] : days[days.length - 1];

  return (
    <div className="studio-sheet-card">
      <div className="sheet-header" style={{ marginBottom: 10 }}>
        <div>
          <h3 className="sheet-title">14-Day Pulse</h3>
          <span className="sheet-subtitle">Inflows &amp; spending</span>
        </div>

        {active && (
          <div style={{ display: 'flex', gap: 12, fontSize: 12.5, fontWeight: 800 }}>
            <span style={{ color: '#6E6A61' }}>{active.label}</span>
            <span style={{ color: '#138458' }}>+{formatMoney(active.received, currency)}</span>
            <span style={{ color: '#E0482D' }}>-{formatMoney(active.spending, currency)}</span>
            {active.transfer > 0 && (
              <span style={{ color: '#2956D8' }}>⇄ {formatMoney(active.transfer, currency)}</span>
            )}
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="horizon-ribbon-svg">
        <line
          x1={padX}
          y1={padTop + plotH}
          x2={w - padX}
          y2={padTop + plotH}
          stroke="rgba(23,22,20,0.12)"
          strokeDasharray="3 4"
        />

        <motion.path
          key={`r-${transactions.length}`}
          d={recD}
          pathLength={1}
          strokeDasharray="1"
          fill="none"
          stroke="#138458"
          strokeWidth="2.4"
          strokeLinecap="round"
          initial={{ strokeDashoffset: 0.7 }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        />

        <motion.path
          key={`s-${transactions.length}`}
          d={spendD}
          pathLength={1}
          strokeDasharray="1"
          fill="none"
          stroke="#E0482D"
          strokeWidth="2.6"
          strokeLinecap="round"
          initial={{ strokeDashoffset: 0.7 }}
          animate={{ strokeDashoffset: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        />

        {days.map((d, idx) => {
          const x = spendPts[idx].x;
          const isHov = hoverIdx === idx;
          return (
            <g key={d.date}>
              {isHov && (
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={padTop + plotH}
                  stroke="rgba(23,22,20,0.28)"
                  strokeDasharray="2 3"
                />
              )}
              {(d.spending > 0 || isHov) && (
                <circle
                  cx={x}
                  cy={spendPts[idx].y}
                  r={isHov ? 5 : 3.2}
                  fill="#FFFFFF"
                  stroke="#E0482D"
                  strokeWidth="2.2"
                />
              )}
              {d.received > 0 && (
                <circle
                  cx={x}
                  cy={recPts[idx].y}
                  r={isHov ? 5 : 3.5}
                  fill="#FFFFFF"
                  stroke="#138458"
                  strokeWidth="2.2"
                />
              )}
              {idx % 3 === 0 && (
                <text
                  x={x}
                  y={h - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={650}
                  fill="#6E6A61"
                >
                  {d.label}
                </text>
              )}
              <rect
                x={x - plotW / days.length / 2}
                y={0}
                width={plotW / days.length}
                height={h}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
