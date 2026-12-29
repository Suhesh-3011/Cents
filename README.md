# Cents — Paper & Ink Expense, Investment & Money Flow App (Desktop & Mobile)

**Cents** (`C`) runs both as a **standalone Windows laptop app** (`Cents.exe`) and as a **mobile app on Android (optimized for OPPO A78 5G)** via either an installable offline PWA or a native Capacitor Android `.apk`.

---

## Key Capabilities

- **Money Flows & Dedicated Investments Studio**:
  - **Spending**, **Received**, **Investments**, and **Transfers** (*UPI Move*, *Top-Up*, *Cash Out*, *To Vault*, *Bank Wire*, *Card Bill*).
  - **Investments Studio (`Investments` tab)**: Dedicated portfolio tracker for **Deposits (FDs & RDs)**, **Stocks & Shares (Direct Equity, Index ETFs, IPOs)**, **Bonds & Gold (Govt Bonds, Corp Bonds, Gold Bonds)**, and **Mutual Funds (SIPs, Debt, Hybrid)**—complete with a radial allocation ring, principal vs. current value & return `%`, 1-tap Top-Ups from a wallet, market/accrued value updates, maturity redemptions back into a wallet, and an *"Already Owned (Don't Deduct)"* option for existing holdings.
- **Two-Level Hierarchical Splits & Customization**:
  - Categories unfold into primary items (*Groceries* → *Milk*, *Vegetables*, *Fruits*, etc.; *Subscriptions* → *AI*, *Entertainment*, *Music*, etc.; *Studies*; *Stationery*; *Dining*; *Transport*; *Bills*; *Tech & Gear*), with inline **+ Section**, **+ New Item**, **Remove (`🗑`)**, **Separate to Section (`↗`)**, multi-item receipt splitting, and optional **Monthly Budget Cap** pace rings.
- **Daily Workflow Tools**:
  - **Multi-Step Undo & Redo**: Top-bar `↶ Undo` / `↷ Redo`, inline `[↶ Undo]` toast actions, and `Ctrl+Z` / `Ctrl+Y` keyboard shortcuts.
  - **Click-to-Edit Receipts & Wallet Balances**: Tap any receipt row to edit in place, set opening wallet balances directly, save **Monthly Recurring** rules for 1-tap stamping, switch live between **5 typefaces & 3 spacing levels (`Letters`)**, and import/export `.JSON` & `.CSV`.

---

## 1. Run on Windows Laptop

Double-click `Cents.lnk`, `Launch Cents.cmd`, or `release\Cents-win32-x64\Cents.exe`.
Local desktop data saves automatically to `%APPDATA%\Cents\cents-ledger-v1.json`.

## 2. Run on Mobile (OPPO A78 5G)

- **After Pushing to GitHub:** [`.github/workflows/deploy-mobile.yml`](.github/workflows/deploy-mobile.yml) automatically builds **`Cents-Android.apk`** (under **Actions → Artifacts**) and deploys the offline-installable mobile PWA for GitHub Pages.
- **Over Local Wi-Fi:** Double-click `Open on Phone (Wi-Fi).cmd` (or run `npm run mobile:serve`) and open the printed `http://<your-laptop-ip>:5188` URL in Chrome on your OPPO A78 5G.

## Development Scripts

```powershell
# Build web bundle
npm run build:web

# Package standalone Windows executable (release\Cents-win32-x64\Cents.exe)
npm run package:win

# Sync web bundle & adaptive "C" icons into Capacitor Android project (android/)
npm run mobile:sync

# Serve over local Wi-Fi for mobile testing
npm run mobile:serve
```
