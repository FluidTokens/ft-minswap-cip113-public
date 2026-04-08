# UX Flow — Minswap CIP-113 Token Swap

Complete walkthrough of the user journey from landing to order management.

---

## Flow Overview

```
Homepage → Connect Wallet → Order Preview (Buy or Sell) → Execution (Awaiting Signature) → Assets Purchased → Dashboard
```

---

## 1. Homepage — Swap Interface

![Home](public/images/screenshots/home.png)

**URL / Route:** `/` (Swap tab active)

**Purpose:** Entry point. Users configure a token swap before connecting their wallet.

### Layout
- Top navigation: **Swap** | **Dashboard**
- Tab switcher: **BUY TOKEN** / **SELL TOKEN**
- Input fields:
  - **You pay** — amount + token selector (default: ADA)
  - **You receive** — amount + token selector (default: realUSDC)
- Directional arrow icon between fields (swap direction indicator)
- **BUY** / **SELL** CTA button (disabled until inputs are filled)
- Fee notice banner at the bottom

### Fee Notice
> Attention: Fees — A fee of 2.8 ADA for the batcher and 5 ADA to cover transaction costs will be added (the 5 ADA will be refunded if not needed).

### User Actions
| Action | Trigger |
|---|---|
| Enter pay amount | Type in "You pay" field |
| Select token to receive | Dropdown on "You receive" field |
| Switch to Sell mode | Click **SELL TOKEN** tab |
| Open wallet modal | Click **BUY** or **SELL** button (triggers wallet connect if not connected) |
| Go to Dashboard | Click **Dashboard** in top nav |

---

## 2. Connect Wallet — Modal

![Wallets](public/images/screenshots/wallets.png)

**Trigger:** User clicks **BUY** or **SELL** without a connected wallet.

**Purpose:** Let the user select and connect a Cardano wallet extension.

### Layout
- Modal overlay with close (×) button
- Title: **Connect Your Wallet**
- Subtitle: *Choose a wallet to connect and interact with the application.*
- List of supported wallets:

| Wallet | Status |
|---|---|
| Eternl | Available |
| Gero | Not installed |
| Typhon | Not installed |
| Lace | Available |
| Yoroi | Not installed |
| Nufi | Not installed |

Each row shows the wallet logo, name, install status, and a `>` arrow to proceed.

### User Actions
| Action | Result |
|---|---|
| Click an available wallet | Initiates wallet connection handshake |
| Click a "Not installed" wallet | Redirects to wallet extension install page |
| Click × | Closes modal, returns to homepage |

---

## 3a. Order Preview — Buy

![Buy Order Preview](public/images/screenshots/buy_order_preview.png)

**Trigger:** Wallet is connected, **BUY TOKEN** tab is active, user has entered a valid amount, then clicks **BUY**.

**Purpose:** Final confirmation screen showing exact amounts before signing a buy order.

### Layout
- **You pay:** `10 ADA`
- **You receive:** `2 realUSDC`
- Directional arrow between fields
- **BUY** CTA button (full-width, blue/purple)
- Fee breakdown banner:

> Attention: Fees — A fee of 2.8 ADA for the batcher and 5 ADA to cover transaction costs will be added (the 5 ADA will be refunded if not needed).

### User Actions
| Action | Result |
|---|---|
| Click **BUY** | Submits order, opens execution/signature screen |
| Edit amounts | Returns to homepage input state |

---

## 3b. Order Preview — Sell

![Sell Order Preview](public/images/screenshots/sell_order_preview.png)

**Trigger:** Wallet is connected, **SELL TOKEN** tab is active, user has entered a valid amount, then clicks **SELL**.

**Purpose:** Final confirmation screen showing exact amounts before signing a sell order.

### Layout
- **You pay:** `2 realUSDC`
- **You receive:** `3.61078 ADA`
- Directional arrow between fields
- **SELL** CTA button (full-width, blue/purple)
- Fee breakdown banner:

> Attention: Fees — A fee of 2.8 ADA for the batcher and 5 ADA to cover transaction costs will be added (the 5 ADA will be refunded if not needed).

### User Actions
| Action | Result |
|---|---|
| Click **SELL** | Submits order, opens execution/signature screen |
| Edit amounts | Returns to homepage input state |

---

## 4a. Order Execution — Awaiting Signature (Buy)

![Buy Order Execution](public/images/screenshots/buyorder_execution.png)

**Trigger:** User confirms the buy order preview and clicks **BUY**.

**Purpose:** Prompts the user to sign the transaction inside their wallet extension.

### Layout
- Fingerprint / signature icon (animated indicator)
- Status label: **AWAITING SIGNATURE**
- Message: *Please sign the transaction in your wallet to proceed with the token swap.*
- Processing spinner button: **Processing...**

### States
| State | Description |
|---|---|
| Awaiting Signature | Wallet extension popup should appear for signing |
| Processing | Transaction has been signed and is being submitted on-chain |
| Success | Order placed — user is redirected to assets/confirmation screen |
| Error / Rejected | User rejected signature or tx failed — error message displayed |

### User Actions
| Action | Result |
|---|---|
| Sign in wallet extension | Moves to Processing state |
| Reject in wallet extension | Shows error / cancels flow |

---

## 4b. Order Execution — Awaiting Signature (Sell)

![Sell Order Execution](public/images/screenshots/sell_order_execution.png)

**Trigger:** User confirms the sell order preview and clicks **SELL**.

**Purpose:** Prompts the user to sign the transaction inside their wallet extension. The wallet extension (e.g. Eternl) opens alongside the app to collect the signature.

### Layout
- App side (left):
  - Fingerprint / signature icon (animated indicator)
  - Status label: **AWAITING SIGNATURE**
  - Message: *Please sign the transaction in your wallet to proceed with the token swap.*
  - Processing spinner button: **Processing...**
- Wallet extension side (right — Eternl example):
  - Header: *Please review the transaction before confirming*
  - Note: *You have 1 transaction(s) to confirm — Click to expand each transaction to reveal more details*
  - Tabs: **Sent Funds** | **Contract** | **No Time Limit**
  - Signing wallets: **Raul Nami (#0)** — Currently signing
  - Spending password input field

### States
| State | Description |
|---|---|
| Awaiting Signature | Wallet extension is open and waiting for password/approval |
| Currently signing | User entered password, wallet is processing the signature |
| Processing | Transaction signed and being submitted on-chain |
| Success | Order placed — user is redirected to assets/confirmation screen |
| Error / Rejected | User rejected or wrong password — error message displayed |

### User Actions
| Action | Result |
|---|---|
| Enter spending password & confirm in wallet | Moves to Processing state |
| Reject / close wallet extension | Shows error / cancels flow |

---

## 5. Assets Purchased — Completed

![Assets Purchased Completed](public/images/screenshots/assets_purchased_compelted.png)

**Trigger:** Transaction is confirmed on-chain after a successful buy order.

**Purpose:** Shows the user their updated token balances, confirming the purchased CIP-113 asset is now in their wallet.

### Layout
- Section title: **Token Balances**
- Asset card: **Unknown Asset**
  - **Quantity:** `2`
  - **Total Supply:** `2,000,000`
  - **Fingerprint:** `asset100puvd...` (truncated on-chain asset ID)
  - **Mint Count:** `1`
- Footer: Minswap © 2026. All Rights Reserved.

> Note: The asset shows as "Unknown Asset" because CIP-113 tokens may not yet have registered metadata on-chain at the time of purchase.

### User Actions
| Action | Result |
|---|---|
| Navigate to Swap | Return to homepage to place another order |
| Navigate to Dashboard | View pending orders in the pool |

---

## 6. Dashboard — Pending Orders Statistics

![Orders History](public/images/screenshots/orders_history.png)

**URL / Route:** `/dashboard` (Dashboard tab active)

**Purpose:** Real-time overview of all pending orders in the liquidity pool for the connected pair.

### Layout

#### Header
- Title: **Pending Orders Statistics**
- Subtitle: *Complete overview of pending orders in the pool*
- **Refresh** button (top right)

#### Summary Cards
| Card | Value | Description |
|---|---|---|
| Total Orders | 1 | Total orders pending in pool |
| BUY Orders | 1 | ADA → Token direction |
| SELL Orders | 0 | Token → ADA direction |

#### Volume Breakdown
| Section | Metric | Value |
|---|---|---|
| BUY Volume | Total ADA Volume | 12.50 ADA |
| BUY Volume | Orders | 1 |
| BUY Volume | Avg Size | 12.50 ADA |
| SELL Volume | Total Token Volume | 0 tokens |
| SELL Volume | Orders | 0 |
| SELL Volume | Avg Size | 0 |

#### Order Details
- Expandable list showing individual orders
- Each row includes: order number, type badge (BUY / SELL), and order metadata

### User Actions
| Action | Result |
|---|---|
| Click **Refresh** | Fetches latest on-chain pending order state |
| Expand Order Details | Shows individual order rows |
| Click **Swap** in nav | Returns to homepage swap interface |

---

## State Transitions

```
[Homepage]
    │
    ├─ Wallet not connected ──► [Connect Wallet Modal]
    │                               │
    │                               └─ Wallet selected & connected ──► back to Homepage
    │
    ├─ BUY TOKEN tab + amount entered + click BUY
    │       │
    │       ▼
    │  [Order Preview — Buy]
    │       │
    │       ▼
    │  [Execution — Awaiting Signature (Buy)]
    │       │
    │       ├─ Signed  ──► Processing ──► [Assets Purchased — Completed]
    │       └─ Rejected ──► Error state ──► Back to Preview
    │
    ├─ SELL TOKEN tab + amount entered + click SELL
    │       │
    │       ▼
    │  [Order Preview — Sell]
    │       │
    │       ▼
    │  [Execution — Awaiting Signature (Sell) + Wallet Extension]
    │       │
    │       ├─ Signed  ──► Processing ──► Order placed in pool
    │       └─ Rejected ──► Error state ──► Back to Preview
    │
    └─ Navigate to Dashboard
            │
            ▼
       [Pending Orders Dashboard]
```
