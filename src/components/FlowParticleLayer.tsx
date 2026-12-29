import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ParticleBurstEvent } from '../types/folio';

interface ResolvedBurst {
  id: string;
  color: string;
  amountLabel: string;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  x2: number;
  y2: number;
}

function getAnchorCenter(anchorId: string): { x: number; y: number } | null {
  const el = document.querySelector(`[data-folio-anchor="${anchorId}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

/**
 * Kinetic Bezier Token Trajectory Layer:
 * Launches glowing energy tokens along curved parabolic arcs from source wallet to target category
 * (or wallet-to-wallet on Transfers), ending with a shockwave ripple ring at the destination.
 */
export const FlowParticleLayer: React.FC<{ bursts: ParticleBurstEvent[] }> = ({ bursts }) => {
  const [active, setActive] = useState<ResolvedBurst[]>([]);

  useEffect(() => {
    if (bursts.length === 0) return;
    const latest = bursts[bursts.length - 1];

    const start =
      getAnchorCenter(latest.fromAnchor) ?? {
        x: window.innerWidth * 0.28,
        y: window.innerHeight * 0.3,
      };
    const end =
      getAnchorCenter(latest.toAnchor) ?? {
        x: window.innerWidth * 0.68,
        y: window.innerHeight * 0.52,
      };

    const midX = (start.x + end.x) / 2;
    const arcLift = Math.min(180, Math.max(85, Math.hypot(end.x - start.x, end.y - start.y) * 0.32));
    const midY = Math.min(start.y, end.y) - arcLift;

    const resolved: ResolvedBurst = {
      id: latest.id,
      color: latest.color,
      amountLabel: latest.amountLabel,
      x1: start.x,
      y1: start.y,
      cx: midX,
      cy: midY,
      x2: end.x,
      y2: end.y,
    };

    setActive((prev) => [...prev.slice(-3), resolved]);

    const cleanup = window.setTimeout(() => {
      setActive((prev) => prev.filter((b) => b.id !== resolved.id));
    }, 1550);

    return () => window.clearTimeout(cleanup);
  }, [bursts]);

  if (active.length === 0) return null;

  return (
    <div className="particle-overlay-layer" aria-hidden="true">
      <svg className="particle-overlay-svg">
        <defs>
          {active.map((b) => (
            <radialGradient key={`grad-${b.id}`} id={`orb-${b.id}`}>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor={b.color} />
              <stop offset="100%" stopColor={b.color} stopOpacity={0} />
            </radialGradient>
          ))}
        </defs>

        <AnimatePresence>
          {active.map((b) => {
            const pathD = `M ${b.x1} ${b.y1} Q ${b.cx} ${b.cy} ${b.x2} ${b.y2}`;
            return (
              <g key={b.id}>
                {/* Luminous trailing arc ribbon */}
                <motion.path
                  d={pathD}
                  pathLength={1}
                  strokeDasharray="1"
                  fill="none"
                  stroke={b.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  initial={{ strokeDashoffset: 1, opacity: 0.9 }}
                  animate={{ strokeDashoffset: 0, opacity: [0.95, 0.75, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                />

                {/* 5 staggered tokens racing along the quadratic Bezier curve */}
                {[0, 1, 2, 3, 4].map((idx) => (
                  <BezierOrb
                    key={`${b.id}-orb-${idx}`}
                    burst={b}
                    delay={idx * 0.065}
                    radius={idx === 0 ? 9 : 6.5 - idx * 0.7}
                  />
                ))}

                {/* Destination arrival shockwave ripple */}
                <motion.circle
                  cx={b.x2}
                  cy={b.y2}
                  r={6}
                  fill="none"
                  stroke={b.color}
                  strokeWidth={2.5}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: [0.5, 3.6], opacity: [0, 0.95, 0] }}
                  transition={{ delay: 0.62, duration: 0.72, ease: 'easeOut' }}
                  style={{ transformOrigin: `${b.x2}px ${b.y2}px` }}
                />
              </g>
            );
          })}
        </AnimatePresence>
      </svg>

      {/* Floating amount pill rising softly at arrival point */}
      <AnimatePresence>
        {active.map((b) => (
          <motion.div
            key={`pill-${b.id}`}
            className="particle-arrival-badge"
            style={{
              left: b.x2,
              top: b.y2,
              borderColor: b.color,
              color: b.color,
              boxShadow: `0 8px 28px -4px ${b.color}55`,
            }}
            initial={{ opacity: 0, y: 8, scale: 0.75 }}
            animate={{ opacity: [0, 1, 1, 0], y: -34, scale: [0.8, 1.04, 1] }}
            exit={{ opacity: 0 }}
            transition={{ delay: 0.52, duration: 0.95, ease: 'easeOut' }}
          >
            {b.amountLabel}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

const BezierOrb: React.FC<{ burst: ResolvedBurst; delay: number; radius: number }> = ({
  burst,
  delay,
  radius,
}) => {
  const steps = 18;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x = inv * inv * burst.x1 + 2 * inv * t * burst.cx + t * t * burst.x2;
    const y = inv * inv * burst.y1 + 2 * inv * t * burst.cy + t * t * burst.y2;
    xs.push(x);
    ys.push(y);
  }

  return (
    <motion.circle
      r={radius}
      fill={`url(#orb-${burst.id})`}
      initial={{ cx: burst.x1, cy: burst.y1, opacity: 0 }}
      animate={{
        cx: xs,
        cy: ys,
        opacity: [0, 1, 1, 0],
      }}
      transition={{
        delay,
        duration: 0.74,
        ease: [0.25, 0.9, 0.35, 1],
      }}
    />
  );
};
