import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Gauge,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CategoryNode, CurrencyConfig, FolioTransaction } from '../types/folio';
import { formatMoney } from '../utils/storage';
import { OdometerAmount } from './OdometerAmount';

interface BentoSplitMosaicProps {
  mode: 'spending' | 'received';
  onModeChange: (m: 'spending' | 'received') => void;
  categories: CategoryNode[];
  transactions: FolioTransaction[];
  currency: CurrencyConfig;
  expandedCategoryId: string | null;
  onToggleCategory: (id: string | null) => void;
  onQuickLogSubItem?: (categoryId: string, subItemId: string) => void;
  onAddCategory?: (flow: 'spending' | 'received', name: string, color: string) => string;
  onRemoveCategory?: (categoryId: string) => void;
  onUpdateCategoryCap?: (categoryId: string, cap: number | undefined) => void;
  onAddSubItem?: (categoryId: string, name: string, emoji: string) => string;
  onRemoveSubItem?: (categoryId: string, subItemId: string) => void;
  onSeparateSubItem?: (categoryId: string, subItemId: string) => void;
  fullWidthStage?: boolean;
}

const RISO_PALETTE: Record<string, { ink: string; tint: string }> = {
  cat_groceries: { ink: '#138458', tint: '#E6F5EE' },
  cat_subscriptions: { ink: '#5736C6', tint: '#EFEBFD' },
  cat_studies: { ink: '#1D5ED6', tint: '#E8F0FE' },
  cat_stationery: { ink: '#C46D0B', tint: '#FDF2E3' },
  cat_dining: { ink: '#D9442A', tint: '#FDECE8' },
  cat_transport: { ink: '#0E7C7B', tint: '#E5F5F5' },
  cat_utilities: { ink: '#B83280', tint: '#FCEAF4' },
  cat_tech: { ink: '#4338CA', tint: '#EEF2FF' },
  cat_income_work: { ink: '#138458', tint: '#E6F5EE' },
  cat_income_freelance: { ink: '#1D5ED6', tint: '#E8F0FE' },
  cat_income_transfers_in: { ink: '#0E7C7B', tint: '#E5F5F5' },
  cat_income_grants: { ink: '#6D28D9', tint: '#F3E8FF' },
};

const SECTION_SWATCHES = [
  { ink: '#1D5ED6', tint: '#E8F0FE' },
  { ink: '#138458', tint: '#E6F5EE' },
  { ink: '#5736C6', tint: '#EFEBFD' },
  { ink: '#D9442A', tint: '#FDECE8' },
  { ink: '#0E7C7B', tint: '#E5F5F5' },
  { ink: '#C46D0B', tint: '#FDF2E3' },
  { ink: '#B83280', tint: '#FCEAF4' },
];

const ITEM_EMOJIS = ['💻', '🔋', '🖥️', '🖱️', '🥛', '🥦', '🍎', '🤖', '🎬', '📚', '📓', '☕', '🚕', '✨'];

function resolveRiso(cat: CategoryNode, idx: number) {
  if (RISO_PALETTE[cat.id]) return RISO_PALETTE[cat.id];
  const found = SECTION_SWATCHES.find(
    (s) => s.ink.toLowerCase() === cat.color?.toLowerCase()
  );
  return found ?? SECTION_SWATCHES[idx % SECTION_SWATCHES.length];
}

const RadialShareRing: React.FC<{ share: number; color: string }> = ({ share, color }) => {
  const r = 12;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, share));
  return (
    <svg width="30" height="30" viewBox="0 0 30 30">
      <circle
        cx="15"
        cy="15"
        r={r}
        fill="none"
        stroke="rgba(23,22,20,0.1)"
        strokeWidth="2.8"
      />
      <motion.circle
        cx="15"
        cy="15"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray={circ}
        initial={{ strokeDashoffset: circ }}
        animate={{ strokeDashoffset: circ * (1 - clamped) }}
        transition={{ type: 'spring', stiffness: 180, damping: 24 }}
        transform="rotate(-90 15 15)"
      />
    </svg>
  );
};

export const BentoSplitMosaic: React.FC<BentoSplitMosaicProps> = ({
  mode,
  onModeChange,
  categories,
  transactions,
  currency,
  expandedCategoryId,
  onToggleCategory,
  onQuickLogSubItem,
  onAddCategory,
  onRemoveCategory,
  onUpdateCategoryCap,
  onAddSubItem,
  onRemoveSubItem,
  onSeparateSubItem,
  fullWidthStage = false,
}) => {
  const drawerRef = useRef<HTMLDivElement>(null);

  // Manage / Customize sections & items state
  const [customizeMode, setCustomizeMode] = useState(false);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionColor, setNewSectionColor] = useState(SECTION_SWATCHES[0].ink);

  // Inline Add Item inside unfolded drawer
  const [addingItem, setAddingItem] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemEmoji, setNewItemEmoji] = useState('💻');

  // Inline Monthly Cap editor inside unfolded drawer
  const [editingCap, setEditingCap] = useState(false);
  const [capInput, setCapInput] = useState('');

  const currentYearMonth = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const cards = useMemo(() => {
    const relevant = categories.filter((c) => c.flow === mode);
    const catTotals = new Map<string, number>();
    const monthTotals = new Map<string, number>();
    const subBuckets = new Map<
      string,
      Map<string, { name: string; emoji: string; amount: number }>
    >();

    for (const tx of transactions) {
      if (tx.kind !== mode || !tx.categoryId) continue;
      catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) ?? 0) + tx.amount);
      if (tx.date.startsWith(currentYearMonth)) {
        monthTotals.set(tx.categoryId, (monthTotals.get(tx.categoryId) ?? 0) + tx.amount);
      }
      if (!subBuckets.has(tx.categoryId)) subBuckets.set(tx.categoryId, new Map());
      const bucket = subBuckets.get(tx.categoryId)!;
      for (const sp of tx.splits ?? []) {
        const prev = bucket.get(sp.subItemId);
        bucket.set(sp.subItemId, {
          name: sp.subItemName,
          emoji: sp.emoji,
          amount: (prev?.amount ?? 0) + sp.amount,
        });
      }
    }

    const grandTotal = Array.from(catTotals.values()).reduce((a, b) => a + b, 0);

    return relevant
      .map((cat, idx) => {
        const amount = catTotals.get(cat.id) ?? 0;
        const monthAmount = monthTotals.get(cat.id) ?? 0;
        const share = grandTotal > 0 ? amount / grandTotal : 0;
        const bucket = subBuckets.get(cat.id) ?? new Map();

        const subItems = cat.items.map((it) => ({
          id: it.id,
          name: it.name,
          emoji: it.emoji,
          amount: bucket.get(it.id)?.amount ?? 0,
        }));
        subItems.sort((a, b) => b.amount - a.amount);

        const riso = resolveRiso(cat, idx);
        const cap = cat.monthlyCap && cat.monthlyCap > 0 ? cat.monthlyCap : undefined;
        const capRatio = cap ? monthAmount / cap : undefined;

        return {
          ...cat,
          amount,
          monthAmount,
          cap,
          capRatio,
          share,
          riso,
          subItems,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [categories, transactions, mode, currentYearMonth]);

  const activeExpandedCard = useMemo(
    () => cards.find((c) => c.id === expandedCategoryId) ?? null,
    [cards, expandedCategoryId]
  );

  useEffect(() => {
    setAddingItem(false);
    setNewItemName('');
    setEditingCap(false);
    setCapInput(activeExpandedCard?.cap ? String(activeExpandedCard.cap) : '');
    if (activeExpandedCard && drawerRef.current) {
      window.setTimeout(() => {
        drawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 90);
    }
  }, [activeExpandedCard?.id]);

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim() || !onAddCategory) return;
    const newId = onAddCategory(mode, newSectionName.trim(), newSectionColor);
    setNewSectionName('');
    setAddingSection(false);
    onToggleCategory(newId);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExpandedCard || !newItemName.trim() || !onAddSubItem) return;
    onAddSubItem(activeExpandedCard.id, newItemName.trim(), newItemEmoji);
    setNewItemName('');
    setAddingItem(false);
  };

  return (
    <div className="studio-sheet-card bento-panel-even" data-folio-anchor="sunburst-hub">
      <div className="sheet-header">
        <div>
          <h3 className="sheet-title">Categories &amp; Splits</h3>
          <span className="sheet-subtitle">
            Tap a tile to inspect, add, remove, or separate items
          </span>
        </div>

        <div className="editorial-period-row" style={{ alignItems: 'center' }}>
          {onAddCategory && (
            <button
              type="button"
              className={`period-tag-btn ${addingSection ? 'active' : ''}`}
              onClick={() => setAddingSection((v) => !v)}
              title="Create a new standalone category section (e.g. Laptop)"
            >
              <Plus size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
              Section
            </button>
          )}
          {onRemoveCategory && (
            <button
              type="button"
              className={`period-tag-btn ${customizeMode ? 'active' : ''}`}
              onClick={() => setCustomizeMode((v) => !v)}
              title="Remove or reorganize sections & items"
            >
              <Pencil size={11} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              {customizeMode ? 'Done' : 'Edit'}
            </button>
          )}
          <button
            type="button"
            className={`period-tag-btn ${mode === 'spending' ? 'active' : ''}`}
            onClick={() => {
              onModeChange('spending');
              onToggleCategory(null);
            }}
          >
            Spent
          </button>
          <button
            type="button"
            className={`period-tag-btn ${mode === 'received' ? 'active' : ''}`}
            onClick={() => {
              onModeChange('received');
              onToggleCategory(null);
            }}
          >
            Received
          </button>
        </div>
      </div>

      {/* Inline "+ New Section" Creator Bar (e.g. Add "Laptop" as its own standalone section) */}
      <AnimatePresence>
        {addingSection && (
          <motion.form
            className="section-creator-bar"
            onSubmit={handleCreateSection}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
          >
            <input
              type="text"
              className="paper-input"
              placeholder="New section name (e.g. Laptop, Gym, Travel)..."
              value={newSectionName}
              onChange={(e) => setNewSectionName(e.target.value)}
              autoFocus
              required
            />
            <div className="swatch-dots-inline">
              {SECTION_SWATCHES.map((sw) => (
                <button
                  key={sw.ink}
                  type="button"
                  className={`swatch-dot-btn ${newSectionColor === sw.ink ? 'selected' : ''}`}
                  style={{ backgroundColor: sw.ink }}
                  onClick={() => setNewSectionColor(sw.ink)}
                />
              ))}
            </div>
            <button type="submit" className="paper-icon-btn" style={{ background: '#171614', color: '#fff' }}>
              Create Section
            </button>
            <button
              type="button"
              className="paper-icon-btn"
              onClick={() => setAddingSection(false)}
            >
              Cancel
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* All Category Tiles Stay Together in One Unbroken Even Grid */}
      <div className={`bento-mosaic-grid ${fullWidthStage ? 'cols-4' : 'cols-2'}`}>
        {cards.map((cat) => {
          const isSelected = expandedCategoryId === cat.id;
          const previewSummary =
            cat.subItems.length > 0
              ? cat.subItems
                  .slice(0, 3)
                  .map((s) => `${s.emoji} ${s.name}`)
                  .join(' · ')
              : 'No items yet · Tap to add';

          return (
            <motion.div
              key={cat.id}
              data-folio-anchor={`cat-${cat.id}`}
              className={`bento-cat-tile uniform-collapsed ${
                isSelected ? 'tile-selected' : ''
              }`}
              onClick={() => onToggleCategory(isSelected ? null : cat.id)}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            >
              <div className="bento-tile-top">
                <span
                  className="bento-swatch-pill"
                  style={{
                    backgroundColor: cat.riso.tint,
                    color: cat.riso.ink,
                  }}
                >
                  {cat.name}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {customizeMode && onRemoveCategory ? (
                    <button
                      type="button"
                      className="mini-danger-btn"
                      title={`Delete "${cat.name}" section`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveCategory(cat.id);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  ) : (
                    <>
                      {cat.cap && cat.capRatio !== undefined ? (
                        <>
                          <span
                            className="bento-share-badge"
                            style={{
                              color:
                                cat.capRatio >= 1
                                  ? '#E0482D'
                                  : cat.capRatio >= 0.75
                                  ? '#C97A10'
                                  : '#138458',
                            }}
                            title={`This month: ${formatMoney(cat.monthAmount, currency)} / ${formatMoney(cat.cap, currency)} cap`}
                          >
                            {Math.round(cat.capRatio * 100)}% cap
                          </span>
                          <RadialShareRing
                            share={cat.capRatio}
                            color={
                              cat.capRatio >= 1
                                ? '#E0482D'
                                : cat.capRatio >= 0.75
                                ? '#C97A10'
                                : '#138458'
                            }
                          />
                        </>
                      ) : (
                        <>
                          <span className="bento-share-badge">
                            {(cat.share * 100).toFixed(0)}%
                          </span>
                          <RadialShareRing share={cat.share} color={cat.riso.ink} />
                        </>
                      )}
                      {isSelected ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </>
                  )}
                </div>
              </div>

              <div className="bento-amount-big">
                <OdometerAmount
                  value={cat.amount}
                  currency={currency}
                  flashOnChange={false}
                />
              </div>

              <div className="bento-single-line-items">{previewSummary}</div>
            </motion.div>
          );
        })}
      </div>

      {/* Dedicated Full-Width Unfolded Items Shelf Below All Closed Tiles */}
      <AnimatePresence mode="wait">
        {activeExpandedCard && (
          <motion.div
            ref={drawerRef}
            key={activeExpandedCard.id}
            className="bento-unfolded-drawer"
            initial={{ opacity: 0, y: 10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <div className="bento-drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span
                  className="bento-swatch-pill"
                  style={{
                    backgroundColor: activeExpandedCard.riso.tint,
                    color: activeExpandedCard.riso.ink,
                  }}
                >
                  {activeExpandedCard.name}
                </span>
                <strong style={{ fontSize: 16 }}>
                  {formatMoney(activeExpandedCard.amount, currency)}
                </strong>
                <span className="sheet-subtitle">
                  · {activeExpandedCard.subItems.length} items
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                {mode === 'spending' && onUpdateCategoryCap && (
                  <button
                    type="button"
                    className="paper-icon-btn"
                    style={{ height: 28, padding: '0 10px' }}
                    title="Set an optional monthly budget cap on this ring"
                    onClick={() => {
                      setCapInput(activeExpandedCard.cap ? String(activeExpandedCard.cap) : '');
                      setEditingCap((v) => !v);
                    }}
                  >
                    <Gauge size={12} />
                    <span>
                      {activeExpandedCard.cap
                        ? `Cap: ${formatMoney(activeExpandedCard.cap, currency)}`
                        : 'Set Cap'}
                    </span>
                  </button>
                )}
                {onAddSubItem && (
                  <button
                    type="button"
                    className="paper-icon-btn"
                    style={{ height: 28, padding: '0 10px' }}
                    onClick={() => setAddingItem((v) => !v)}
                  >
                    <Plus size={12} />
                    <span>Add Item</span>
                  </button>
                )}
                {onRemoveCategory && (
                  <button
                    type="button"
                    className="paper-icon-btn"
                    style={{ height: 28, padding: '0 10px', color: '#E0482D' }}
                    title={`Delete entire ${activeExpandedCard.name} section`}
                    onClick={() => onRemoveCategory(activeExpandedCard.id)}
                  >
                    <Trash2 size={12} />
                    <span>Delete Section</span>
                  </button>
                )}
                <button
                  type="button"
                  className="paper-icon-btn"
                  style={{ height: 28, padding: '0 10px' }}
                  onClick={() => onToggleCategory(null)}
                >
                  <X size={13} />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Inline Optional Monthly Cap Editor */}
            <AnimatePresence>
              {editingCap && onUpdateCategoryCap && (
                <motion.form
                  className="item-creator-inline"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const num = parseFloat(capInput);
                    onUpdateCategoryCap(
                      activeExpandedCard.id,
                      Number.isFinite(num) && num > 0 ? Math.round(num) : undefined
                    );
                    setEditingCap(false);
                  }}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>
                      Monthly Cap for {activeExpandedCard.name} ({currency.symbol}):
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="1"
                      className="paper-input"
                      style={{ maxWidth: 160 }}
                      placeholder="e.g. 2500"
                      value={capInput}
                      onChange={(e) => setCapInput(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="paper-icon-btn"
                      style={{ background: '#171614', color: '#fff' }}
                    >
                      Save Cap
                    </button>
                    {activeExpandedCard.cap && (
                      <button
                        type="button"
                        className="paper-icon-btn"
                        onClick={() => {
                          onUpdateCategoryCap(activeExpandedCard.id, undefined);
                          setCapInput('');
                          setEditingCap(false);
                        }}
                      >
                        Clear Cap
                      </button>
                    )}
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Inline New Item Creator inside the Unfolded Section */}
            <AnimatePresence>
              {addingItem && (
                <motion.form
                  className="item-creator-inline"
                  onSubmit={handleCreateItem}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <div className="emoji-strip-inline">
                    {ITEM_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        className={`emoji-pick-chip ${newItemEmoji === em ? 'active' : ''}`}
                        onClick={() => setNewItemEmoji(em)}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="text"
                      className="paper-input"
                      placeholder={`New item inside ${activeExpandedCard.name} (e.g. Laptop)...`}
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      autoFocus
                      required
                    />
                    <button
                      type="submit"
                      className="paper-icon-btn"
                      style={{ background: '#171614', color: '#fff', flexShrink: 0 }}
                    >
                      Add Item
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            <div
              className={`unfolded-subitems-mosaic ${
                fullWidthStage ? 'cols-sub-4' : 'cols-sub-3'
              }`}
            >
              {activeExpandedCard.subItems.map((sub) => {
                const subShare =
                  activeExpandedCard.amount > 0
                    ? sub.amount / activeExpandedCard.amount
                    : 0;
                return (
                  <motion.div
                    key={sub.id}
                    className={`primary-subitem-card uniform-subcard ${
                      sub.amount > 0 ? 'active-spend' : ''
                    }`}
                    whileHover={{ y: -2 }}
                  >
                    <div className="subitem-card-head">
                      <span className="subitem-emoji-circle">{sub.emoji}</span>
                      <div className="subitem-action-cluster">
                        {onSeparateSubItem && (
                          <button
                            type="button"
                            className="subcard-tool-btn"
                            title={`Separate "${sub.name}" into its own standalone section`}
                            onClick={() =>
                              onSeparateSubItem(activeExpandedCard.id, sub.id)
                            }
                          >
                            <ArrowUpRight size={12} />
                          </button>
                        )}
                        {onRemoveSubItem && (
                          <button
                            type="button"
                            className="subcard-tool-btn danger"
                            title={`Remove "${sub.name}" option`}
                            onClick={() =>
                              onRemoveSubItem(activeExpandedCard.id, sub.id)
                            }
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                        {onQuickLogSubItem && (
                          <button
                            type="button"
                            className="subcard-tool-btn log"
                            title={`Record amount for ${sub.name}`}
                            onClick={() =>
                              onQuickLogSubItem(activeExpandedCard.id, sub.id)
                            }
                          >
                            <Plus size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="subitem-title-row">
                      <span className="subitem-card-title">{sub.name}</span>
                      <span className="subitem-pct-ring">
                        {(subShare * 100).toFixed(0)}%
                      </span>
                    </div>

                    <div
                      className="subitem-card-amt"
                      style={{
                        color:
                          sub.amount > 0 ? activeExpandedCard.riso.ink : '#969186',
                      }}
                    >
                      {formatMoney(sub.amount, currency)}
                    </div>
                  </motion.div>
                );
              })}

              {/* Quick "+ Add Item" Tile directly in the Grid */}
              {onAddSubItem && (
                <button
                  type="button"
                  className="add-subitem-ghost-tile uniform-subcard"
                  onClick={() => setAddingItem(true)}
                >
                  <Plus size={18} />
                  <span>New Item</span>
                </button>
              )}
            </div>

            <div className="drawer-helper-legend">
              <span>
                <strong>+</strong> Log amount
              </span>
              <span>
                <strong>↗</strong> Separate into its own section
              </span>
              <span>
                <strong>🗑</strong> Remove option
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
