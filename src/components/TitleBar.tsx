import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Compass,
  Copy,
  Download,
  FileSpreadsheet,
  FolderOpen,
  LayoutGrid,
  Minus,
  ReceiptText,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  TrendingUp,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { CURRENCIES } from '../data/defaultLedger';
import {
  CurrencyConfig,
  FontPresetId,
  TrackingLevel,
  TypographyPrefs,
} from '../types/folio';

export type PeriodFilter = 'all' | 'month' | '30d' | '7d';
export type StudioStage = 'overview' | 'splits' | 'investments' | 'transfers' | 'journal';

interface TitleBarProps {
  stage: StudioStage;
  onStageChange: (s: StudioStage) => void;
  currency: CurrencyConfig;
  onCurrencyChange: (c: CurrencyConfig) => void;
  typography: TypographyPrefs;
  onTypographyChange: (prefs: TypographyPrefs) => void;
  canUndo: boolean;
  undoLabel?: string;
  onUndo: () => void;
  canRedo: boolean;
  redoLabel?: string;
  onRedo: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onRevealStorage: () => void;
  onResetClean: () => void;
  onLoadSample: () => void;
}

const FONT_PRESETS: {
  id: FontPresetId;
  name: string;
  desc: string;
  sampleFont: string;
}[] = [
  {
    id: 'outfit',
    name: 'Outfit Geometric',
    desc: 'Modern, open circular letters',
    sampleFont: "'Outfit', sans-serif",
  },
  {
    id: 'dmsans',
    name: 'DM Sans Humanist',
    desc: 'Soft, relaxed everyday clarity',
    sampleFont: "'DM Sans', sans-serif",
  },
  {
    id: 'century',
    name: 'Century Wide',
    desc: 'Ultra-open round Futura style',
    sampleFont: "'Century Gothic', sans-serif",
  },
  {
    id: 'editorial',
    name: 'Editorial Book Serif',
    desc: 'Classic printed serif + airy sans',
    sampleFont: "'Sitka Heading', 'Georgia', serif",
  },
  {
    id: 'mono',
    name: 'JetBrains Ledger',
    desc: 'Crisp technical monospace figures',
    sampleFont: "'JetBrains Mono', monospace",
  },
];

export const TitleBar: React.FC<TitleBarProps> = ({
  stage,
  onStageChange,
  currency,
  onCurrencyChange,
  typography,
  onTypographyChange,
  canUndo,
  undoLabel,
  onUndo,
  canRedo,
  redoLabel,
  onRedo,
  onExportCsv,
  onExportJson,
  onImportJson,
  onRevealStorage,
  onResetClean,
  onLoadSample,
}) => {
  const [isMax, setIsMax] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fontOpen, setFontOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fontRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.folioDesktop) return;
    window.folioDesktop.isMaximized().then(setIsMax).catch(() => {});
    return window.folioDesktop.onMaximizeChange(setIsMax);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (fontRef.current && !fontRef.current.contains(e.target as Node)) {
        setFontOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const stages: { id: StudioStage; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Desk', icon: <Compass size={14} /> },
    { id: 'splits', label: 'Splits', icon: <LayoutGrid size={14} /> },
    { id: 'investments', label: 'Investments', icon: <TrendingUp size={14} /> },
    { id: 'transfers', label: 'Transfers', icon: <ArrowLeftRight size={14} /> },
    { id: 'journal', label: 'Receipts', icon: <ReceiptText size={14} /> },
  ];

  return (
    <header className="binder-topbar">
      <div className="binder-brand">
        {/* Minimal Open "C" App Emblem for Cents */}
        <div className="binder-f-mark" aria-hidden="true">
          <svg viewBox="0 0 36 36" width="21" height="21" fill="none">
            <path
              d="M23.5 11.8A8.4 8.4 0 1 0 23.5 24.2"
              stroke="#FAF8F4"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <circle cx="25.8" cy="18" r="2.1" fill="#20B87E" />
          </svg>
        </div>
        <div className="binder-title-wrap">
          <span className="binder-name">Cents</span>
          <span className="binder-tagline">Paper &amp; Ink Ledger</span>
        </div>
      </div>

      {/* Center Stage Binder Switcher */}
      <nav className="stage-nav-pill no-drag" aria-label="Workspace Stages">
        {stages.map((st) => {
          const active = stage === st.id;
          return (
            <button
              key={st.id}
              type="button"
              className={`stage-tab-btn ${active ? 'active' : ''}`}
              onClick={() => onStageChange(st.id)}
            >
              {active && (
                <motion.span
                  layoutId="binderStageActivePill"
                  className="stage-tab-pill-bg"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="stage-tab-label">
                {st.icon}
                {st.label}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="binder-right-tools no-drag">
        {/* Top-bar Undo / Redo Controls */}
        <div className="undo-redo-cluster">
          <button
            type="button"
            className="paper-icon-btn undo-top-btn"
            disabled={!canUndo}
            onClick={onUndo}
            title={
              canUndo
                ? `Undo: ${undoLabel ?? 'last change'} (Ctrl+Z)`
                : 'Nothing to undo yet'
            }
          >
            <Undo2 size={14} />
            <span className="undo-btn-text">Undo</span>
          </button>

          {canRedo && (
            <button
              type="button"
              className="paper-icon-btn redo-top-btn"
              onClick={onRedo}
              title={`Redo: ${redoLabel ?? 'last undone change'} (Ctrl+Y)`}
            >
              <Redo2 size={14} />
            </button>
          )}
        </div>

        {/* Live Aa Font & Letter-Spacing Picker */}
        <div className="paper-dropdown-wrap" ref={fontRef}>
          <button
            type="button"
            className="paper-icon-btn"
            onClick={() => {
              setFontOpen((o) => !o);
              setMenuOpen(false);
            }}
            title="Choose Lettering & Spacing"
          >
            <Type size={14} />
            <span>Letters</span>
          </button>

          {fontOpen && (
            <div className="type-popover">
              <div className="paper-dropdown-heading" style={{ padding: '0 2px' }}>
                Letter Spacing (Breathing Room)
              </div>
              <div className="tracking-pills-row">
                {(
                  [
                    { id: 'relaxed', label: 'Relaxed' },
                    { id: 'airy', label: 'Airy' },
                    { id: 'wide', label: 'Extra Wide' },
                  ] as { id: TrackingLevel; label: string }[]
                ).map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    className={`tracking-pill-btn ${
                      typography.tracking === tr.id ? 'active' : ''
                    }`}
                    onClick={() =>
                      onTypographyChange({ ...typography, tracking: tr.id })
                    }
                  >
                    {tr.label}
                  </button>
                ))}
              </div>

              <div className="paper-dropdown-heading" style={{ padding: '2px 2px 0' }}>
                Typeface Style
              </div>
              <div className="type-preset-list">
                {FONT_PRESETS.map((fp) => {
                  const active = typography.preset === fp.id;
                  return (
                    <button
                      key={fp.id}
                      type="button"
                      className={`type-preset-item ${active ? 'active' : ''}`}
                      onClick={() =>
                        onTypographyChange({ ...typography, preset: fp.id })
                      }
                    >
                      <span className="type-preset-meta">
                        <strong style={{ fontFamily: fp.sampleFont }}>
                          {fp.name}
                        </strong>
                        <small>{fp.desc}</small>
                      </span>
                      <span
                        className="type-sample-glyph"
                        style={{ fontFamily: fp.sampleFont }}
                      >
                        Aa
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <select
          aria-label="Currency"
          className="paper-pill-select"
          value={currency.code}
          onChange={(e) => {
            const next = CURRENCIES.find((c) => c.code === e.target.value);
            if (next) onCurrencyChange(next);
          }}
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.symbol} {c.code}
            </option>
          ))}
        </select>

        <div className="paper-dropdown-wrap" ref={menuRef}>
          <button
            type="button"
            className="paper-icon-btn"
            onClick={() => {
              setMenuOpen((o) => !o);
              setFontOpen(false);
            }}
          >
            <SlidersHorizontal size={14} />
            <span>Vault</span>
          </button>

          {menuOpen && (
            <div className="paper-dropdown">
              <div className="paper-dropdown-heading">Export &amp; Files</div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onExportCsv();
                }}
              >
                <FileSpreadsheet size={14} />
                Export Spreadsheet (.CSV)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onExportJson();
                }}
              >
                <Download size={14} />
                Save JSON Backup
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onImportJson();
                }}
              >
                <Upload size={14} />
                Import JSON Backup
              </button>
              {window.folioDesktop && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRevealStorage();
                  }}
                >
                  <FolderOpen size={14} />
                  Open Local Vault Folder
                </button>
              )}

              <div className="paper-dropdown-sep" />
              <div className="paper-dropdown-heading">Ledger Reset</div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLoadSample();
                }}
              >
                <Sparkles size={14} />
                Load Sample Showcase
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  setMenuOpen(false);
                  onResetClean();
                }}
              >
                <RotateCcw size={14} />
                Start Fresh (Zero Balances)
              </button>
            </div>
          )}
        </div>

        {window.folioDesktop && (
          <div className="win-btns-light">
            <button
              type="button"
              className="win-btn-light"
              aria-label="Minimize"
              onClick={() => window.folioDesktop?.windowControl('minimize')}
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              className="win-btn-light"
              aria-label="Maximize"
              onClick={() => window.folioDesktop?.windowControl('maximize')}
            >
              {isMax ? <Copy size={12} /> : <Square size={12} />}
            </button>
            <button
              type="button"
              className="win-btn-light close"
              aria-label="Close"
              onClick={() => window.folioDesktop?.windowControl('close')}
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
