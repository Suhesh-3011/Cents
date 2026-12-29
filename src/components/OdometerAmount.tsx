import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CurrencyConfig } from '../types/folio';

interface OdometerAmountProps {
  value: number;
  currency: CurrencyConfig;
  className?: string;
  showSign?: boolean;
  flashOnChange?: boolean;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

const DigitReel: React.FC<{ digit: number }> = ({ digit }) => {
  return (
    <span className="odometer-reel-viewport" aria-hidden="true">
      <motion.span
        className="odometer-reel-strip"
        initial={false}
        animate={{ y: `${-digit * 10}%` }}
        transition={{
          type: 'spring',
          stiffness: 260,
          damping: 26,
          mass: 0.7,
        }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="odometer-digit-cell">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
};

/**
 * Mechanical Rolling Odometer Counter:
 * Spins each digit (0-9) vertically on an inertia spring wheel whenever numbers update,
 * pulsing an emerald or coral halo depending on whether value increased or decreased.
 */
export const OdometerAmount: React.FC<OdometerAmountProps> = ({
  value,
  currency,
  className = '',
  showSign = false,
  flashOnChange = true,
}) => {
  const prevRef = useRef<number>(value);
  const [pulseTone, setPulseTone] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    if (!flashOnChange) return;
    if (prevRef.current !== value) {
      const tone = value > prevRef.current ? 'up' : 'down';
      prevRef.current = value;
      setPulseTone(tone);
      const t = window.setTimeout(() => setPulseTone(null), 850);
      return () => window.clearTimeout(t);
    }
  }, [value, flashOnChange]);

  const abs = Math.abs(value);
  const hasDecimals = Math.round(abs * 100) % 100 !== 0;
  const formatted = new Intl.NumberFormat(currency.locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(abs);

  const signPrefix = value < 0 ? '-' : showSign && value > 0 ? '+' : '';
  const chars = formatted.split('');

  return (
    <span
      className={`odometer-root ${className} ${
        pulseTone === 'up' ? 'odometer-flash-up' : pulseTone === 'down' ? 'odometer-flash-down' : ''
      }`}
      aria-label={`${signPrefix}${currency.symbol}${formatted}`}
    >
      {signPrefix && <span className="odometer-static">{signPrefix}</span>}
      <span className="odometer-currency">{currency.symbol}</span>
      {chars.map((ch, idx) => {
        const keyFromRight = chars.length - idx;
        const code = ch.charCodeAt(0);
        if (code >= 48 && code <= 57) {
          return <DigitReel key={`d-${keyFromRight}`} digit={code - 48} />;
        }
        return (
          <span key={`sep-${keyFromRight}-${ch}`} className="odometer-static">
            {ch}
          </span>
        );
      })}
    </span>
  );
};
