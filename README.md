# FARGO — Privacy-Preserving Commerce Infrastructure

> *Verify transactions. Protect business data.*  
> Drop-in zero-knowledge compliance and B2B solvency verification layer built on the **Midnight Network** using **Compact** smart contracts.

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-9e2323.svg)](./LICENSE)
[![Network: Midnight](https://img.shields.io/badge/Network-Midnight-191615.svg)](https://midnight.network/)
[![Language: Compact v0.22](https://img.shields.io/badge/Compact-compactc_0.30.0-1f5138.svg)](https://docs.midnight.network/)
[![Payments: Cardano Preprod](https://img.shields.io/badge/Payments-Cardano_Preprod-0033ad.svg)](#5-cardano-private-commerce-escrow--preprod)
[![Tests: 51 Passing](https://img.shields.io/badge/Tests-51%2F51_Passing-1f5138.svg)](#2-run-simulation-qa--gateway-tests-51-test-cases)

> **Pay with Cardano · Privacy with Midnight · Verifiable commerce with FARGO.**  
> The `feat/cardano-private-commerce` edition adds a demo hardware store whose payments are locked in an **Aiken escrow validator on Cardano Preprod** (Lace / CIP-30, Lucid Evolution, Blockfrost). An optional **Midnight ZK Privacy Shield** seals a Compact commitment into the escrow datum. See [§5](#5-cardano-private-commerce-escrow--preprod).

**Live Interactive Demo:** [https://canmuratt-hub.github.io/fargo-midnight/](https://canmuratt-hub.github.io/fargo-midnight/) · **Privacy & CSP Audit:** [SECURITY.md](./SECURITY.md)

---

## 1. Overview & Problem Statement

Digital commerce and B2B supply chains force businesses and customers into **systematic data over-disclosure**:
- **Retail & Regulated E-Commerce:** Proving statutory age or identity eligibility forces shoppers to hand over raw birthdates and identity documents to merchant databases that become high-risk breach targets.
- **B2B Trade & Net-30 Invoicing:** Qualifying for supplier trade credit requires corporate buyers to expose confidential credit facility limits, bank balances, and negotiated invoice amounts across third-party portals or transparent public blockchains.

**FARGO** is a non-intrusive **privacy and verification layer** that integrates into existing e-commerce and B2B platforms via SDK, webhooks, and REST API. Powered by **Midnight's Dual-Ledger architecture** and **Compact zero-knowledge circuits**, FARGO enables buyers and enterprises to prove full compliance with merchant policies without exposing underlying personal or commercial secrets.

---

## 2. Architecture & Midnight Dual-Ledger Model

```mermaid
flowchart LR
  subgraph Client["Buyer / Enterprise Session (Private State)"]
    W["Local ZK Witnesses<br/>- Secret Key<br/>- Exact Buyer Age<br/>- Hybrid KYC/KYB Tier<br/>- Approved Credit Limit<br/>- Confidential Invoice Total<br/>- Random 32-Byte Salt"]
  end

  subgraph Circuit["Compact Smart Contract (fargo.compact)"]
    C1["register_merchant_policy"]
    C2["verify_commerce_order"]
    C3["settle_verified_order"]
    C4["deactivate_merchant_policy"]
  end

  subgraph Ledger["Midnight Public Ledger (Selective Disclosure)"]
    L1["merchant_policies<br/>Map<Bytes<32>, MerchantPolicy>"]
    L2["order_attestations<br/>Map<Bytes<32>, OrderAttestation>"]
    L3["used_nullifiers<br/>Set<Bytes<32>>"]
  end

  subgraph Merchant["Merchant Storefront / ERP"]
    M1["HMAC-SHA256 Signed Webhook<br/>& REST Gateway (/v1/*)"]
  end

  W -->|"Private Inputs (Never Disclosed)"| C2
  C1 --> L1
  C2 -->|"Commitment + Pseudonym + Nullifier"| L2
  C2 -->|"Anti-Replay Guard"| L3
  C3 -->|"ZK Owner Proof"| L2
  L2 --> M1
```

### Dual-Ledger Separation (Private vs. Public State)

| Attribute | Storage Layer | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `local_secret_key` | Local Witness | **Private** | Derives merchant owner PK, buyer pseudonyms, and nullifiers in ZK |
| `private_buyer_age` | Local Witness | **Private** | Proves `age >= policy.min_age` without revealing DOB or exact age |
| `private_kyc_tier` | Local Witness | **Private** | Hybrid Identity check (`tier >= policy.required_kyc_tier`) |
| `private_credit_limit` | Local Witness | **Private** | Proves corporate credit line meets floor & covers order total |
| `private_order_amount` | Local Witness | **Private** | Keeps B2B invoice value confidential from competitors on-chain |
| `buyer_pseudonym` | Midnight Ledger | **Public (Unlinkable)** | `persistentHash("fargo:buyer:v1", sk, merchant_id)` — distinct per merchant |
| `commitment` | Midnight Ledger | **Public** | Salted cryptographic commitment binding order ID, amount, and tier |
| `nullifier` | Midnight Ledger | **Public** | Prevents order replay and double-attestation |

---

## 3. Repository Structure

```text
fargo-midnight/
├── docker/
│   └── compactc.Dockerfile            # Reproducible Linux container pinning compactc 0.30.0
├── docs/
│   ├── pitch-deck.html                # Printable 16:9 8-slide Pitch Deck presentation
│   └── SUBMISSION_GUIDE_TR.md         # Submission & demo walkthrough guide
├── packages/
│   ├── contract/                      # @fargo/contract — Compact smart contract & 17 QA specs
│   │   └── src/
│   │       ├── fargo.compact          # Core Midnight Compact contract (4 exported ZK circuits)
│   │       ├── witnesses.ts           # Private state & local witness implementations
│   │       ├── managed/fargo/         # Compiled ZKIR, prover/verifier keys & TypeScript bindings
│   │       └── test/                  # Unit, boundary, privacy-audit & 15-order stress tests
│   ├── cardano/                       # @fargo/cardano — Aiken escrow + Lucid/Lace off-chain (NEW)
│   │   ├── aiken/
│   │   │   ├── aiken.toml             # Aiken v1.1.24 · Plutus V3 · stdlib v2.2.0
│   │   │   └── validators/
│   │   │       ├── escrow.ak          # EscrowDatum · ReleaseByBuyer | RefundAfterDeadline (12 tests)
│   │   │       └── tusdrf.ak          # tUSDrf Testnet Demo Token faucet policy (5 tests)
│   │   ├── scripts/aiken.mjs          # aiken check / build → copies plutus.json into src/
│   │   └── src/
│   │       ├── plutus.json            # CIP-57 blueprint compiled with Aiken v1.1.24 (`npm run aiken:build`)
│   │       ├── core.ts                # Datum types, bech32, units & a TS mirror of escrow.ak
│   │       ├── wallet.ts              # CIP-30: Lace → Eternl → Nami, mainnet guard
│   │       ├── lucid-backend.ts       # Lucid Evolution + Blockfrost Preprod (lazy-loaded)
│   │       ├── emulator.ts            # Local Testnet Emulator / Dry-Run Fallback
│   │       ├── index.ts               # connectLaceWallet · mintTestUsdrf · lock/release/refundOrderPayment
│   │       └── test/                  # 20 specs: TS mirror, addresses, datum, dry-run + compiled-script emulator
│   └── sdk/                           # @fargo/sdk — Commerce Plugin, Webhooks & HTTP Gateway
│       └── src/
│           ├── index.ts               # FargoCommerceClient & multi-platform snippet generator
│           ├── webhooks.ts            # Web Crypto HMAC-SHA256 signed webhook envelopes (+ fargo.escrow.*)
│           ├── gateway.ts             # Standalone Node HTTP REST Gateway (/v1/* + /v1/store/*)
│           ├── store.ts               # Escrow order state machine (draft → locked → shipped → released/refunded)
│           ├── chain.ts               # Blockfrost lock / settlement verifier for the gateway
│           ├── store-file.ts          # Atomic JSON persistence (.fargo-data/store-orders.json)
│           └── test/                  # 12 SDK, HTTP REST, escrow store & webhook security specs
└── apps/
    └── web/                           # @fargo/web — Demo Store · Orders & Escrow · Midnight ZK Lab
        └── src/
            ├── App.tsx                # Shell: wallet bar, network banner, 3 tabs
            ├── MidnightLab.tsx        # Original FARGO dual-ledger audit screen (tab 3)
            └── commerce/              # Storefront, checkout drawer, escrow stepper, wallet bar
```

---

## 4. Quick Start (Judge Evaluation Guide)

### Prerequisites
- **Node.js** `>= 20` and **npm** `>= 10`
- *(Optional, only if recompiling `.compact` from source)* **Docker** or **Midnight `compactc 0.30.0`**

> Pre-compiled contract artifacts (`packages/contract/src/managed/fargo`) are included so judges can build, run all 22 tests, and launch the live UI or REST Gateway immediately on macOS, Linux, or Windows with zero external setup.

### 1. Install & Build All Workspaces
```bash
npm install
npm run build
```

### 2. Run Simulation, QA & Gateway Tests (51 Test Cases)
```bash
npm test          # also: npm run typecheck
```
The 25 original Midnight tests below are unchanged. The Cardano edition adds **20 `@fargo/cardano` tests**. Fourteen cover a TypeScript mirror of every `escrow.ak` case, bech32/CIP-19 addresses checked against Lucid, a datum CBOR round-trip, and the dry-run lock → release / 90 s refund / double-spend flows. Six run the **compiled** `plutus.json` scripts in Lucid's ledger Emulator with real UPLC evaluation: faucet mint and cap, release, partial or wrong-address payment, missing buyer signature, refund before and after 90 s, and double satisfaction and **6 more `@fargo/sdk` tests** (escrow order state machine, JSON persistence, `/v1/store/*` lifecycle with HMAC verification, and a mocked Blockfrost verifier). The 17 Aiken validator tests run with `npm run aiken:check`, which needs the Aiken CLI.

- **19 Compact contract tests** (`@fargo/contract`): trusted Bank/KYC authority registration, cryptographic credential seal issuance, anti-tamper fraud rejection (`Tampered or unverified bank/KYC credential seal`), policy registration, ZK owner authentication, B2B credit solvency verification, unlinkable per-merchant pseudonyms, exact/off-by-one boundary checks, zero-leakage privacy audit, and a 15-order multi-merchant stress test.
- **6 SDK, Certificate, Webhook & HTTP Gateway tests** (`@fargo/sdk`): full commerce lifecycle, buyer input tampering detection, GDPR/KVKK compliance certificate generation, HMAC-SHA256 webhook signing, and live HTTP REST endpoint tests (`GET /v1/health`, `POST /v1/policies`, `POST /v1/orders/verify`, `POST /v1/orders/settle`, `GET /v1/ledger`).

### 3. Launch the Interactive Web Application
```bash
npm run dev
```
Open `http://localhost:5173`. The app has three tabs: **[1] Demo Store** and **[2] Orders & Escrow** (Cardano, see [§5](#5-cardano-private-commerce-escrow--preprod)), and **[3] Midnight ZK Privacy Lab**, the original FARGO screen with these tools:
1. **Checkout & Ledger Audit:** Test 1-click scenarios (*B2B Net-30*, *Regulated Retail 21+*, *Over Credit Limit Decline*), inspect HMAC-signed merchant webhooks, verify masked private witnesses against disclosed Midnight ledger records, and settle orders via ZK owner authentication.
2. **Merchant Policy Rules:** Register or update on-chain policies directly in `ledger.merchant_policies`.
3. **Plugin & REST Gateway:** Switch between drop-in snippets for **Shopify**, **WooCommerce**, and **B2B ERP `curl` REST calls**.

### 4. (Optional) Run the Standalone HTTP REST Gateway
```bash
npm run start:gateway
```
Starts the standalone gateway on `http://localhost:8787/v1/health` (port `FARGO_GATEWAY_PORT`). It serves the Midnight verification routes and the escrow store routes in §5. When the gateway is down, the web app falls back to an in-browser order registry.

### 5. Recompiling `fargo.compact` from Source (Docker)
```bash
npm run docker:compactc
npm run compact:docker
```

---

## 5. Cardano Private Commerce (Escrow · Preprod)

```mermaid
sequenceDiagram
  participant B as Buyer (Lace)
  participant M as Midnight ZK (fargo.compact)
  participant E as escrow.ak (Cardano Preprod)
  participant G as FARGO Gateway (/v1/store)
  participant S as Seller
  B->>M: optional ZK Privacy Shield (age · KYC · credit stay private)
  M-->>B: 32-byte commitment
  B->>G: POST /v1/store/orders (draft)
  B->>E: lock 100 tUSDrf + inline EscrowDatum (zk_commitment, CIP-20 label 674)
  B->>G: POST /:id/lock (txHash) → Blockfrost re-verifies → fargo.escrow.locked
  S->>G: verify lock on-chain → POST /:id/ship → fargo.escrow.shipped
  alt delivery confirmed
    B->>E: ReleaseByBuyer → seller paid ≥ amount
    B->>G: POST /:id/release → fargo.escrow.released
  else no confirmation after deadline (90 s jury mode or 24 h)
    B->>E: RefundAfterDeadline (validity range after deadline)
    B->>G: POST /:id/refund → fargo.escrow.refunded
  end
```

**The validator (`packages/cardano/aiken/validators/escrow.ak`).** `EscrowDatum` holds `buyer_pkh`, `seller_pkh`, `policy_id`, `asset_name`, `amount`, `order_id`, `deadline_posix` and `zk_commitment`. Every spend needs the buyer's signature and **exactly one escrow input**, which guards against double satisfaction. The redeemer then picks one of two paths:
- `ReleaseByBuyer` needs an output to `seller_pkh` holding at least `amount` of the token.
- `RefundAfterDeadline` needs a validity range that lies entirely after `deadline_posix`.

**Golden rule.** The Midnight shield is optional. If proving fails, the checkout offers "continue without shield" and the escrow uses an all-zero commitment. ZK never blocks payment.

**tUSDrf** is a clearly-labelled *Testnet Demo Token* with no monetary value. It comes from an open faucet policy (`tusdrf.ak`, at most 10,000 per transaction), and the wallet bar's **+500 Test USDrf** button mints it.

### Network modes
| Mode | When | What happens |
| :--- | :--- | :--- |
| **Cardano Preprod · Live** | `VITE_BLOCKFROST_PREPROD_KEY` set **and** `plutus.json` compiled | Real Lace-signed transactions with Cardanoscan links (`https://preprod.cardanoscan.io/transaction/<txHash>`). The gateway re-verifies locks and settlements on Blockfrost. |
| **Local Testnet Emulator / Dry-Run Fallback** | No key, uncompiled blueprint, or chosen manually | A browser-local ledger simulates the same rules, using the TS mirror of `escrow.ak`. A permanent banner says nothing is on-chain, and transactions are marked `dry-run`. |

### Preprod setup
1. **Compile the validators.** Install [Aiken v1.1.24](https://aiken-lang.org/installation-instructions), then run:
   ```bash
   npm run aiken:check     # 17 on-chain tests
   npm run aiken:build     # writes packages/cardano/src/plutus.json and prints script hashes
   ```
   You can set `AIKEN_BIN=/path/to/aiken` if the binary is not on your `PATH`.
   The committed blueprint, built with Aiken v1.1.24+bacbeb3 and Plutus V3, gives:

   | Script | Hash | Preprod |
   | :--- | :--- | :--- |
   | `escrow.escrow.spend` | `1fe5e975d8978a715e6a5203c0aae89cafdc126463320306e6cd0386` | [`addr_test1wq07t6t4mztc5u27dffq8s92azw2lhqjv33nyqcxumxs8pskvv2j6`](https://preprod.cardanoscan.io/address/addr_test1wq07t6t4mztc5u27dffq8s92azw2lhqjv33nyqcxumxs8pskvv2j6) |
   | `tusdrf.tusdrf_faucet.mint` | `625df1c2e679d41aea540817e0aaea7493e340239bc3d8c8d0cea9f3` | policy id, asset name `tUSDrf` (`745553447266`) |

   Any change to a validator changes these values. Run `npm run aiken:build` again after editing.
2. **Configure.** `cp .env.example .env`, then set `VITE_BLOCKFROST_PREPROD_KEY` (a free *Preprod* project at blockfrost.io) and `VITE_SELLER_ADDRESS` (a second Preprod wallet, `addr_test1…`).
3. **Fund the wallet.** Install [Lace](https://www.lace.io/) and switch it to **Preprod** (FARGO refuses mainnet). Get tADA from the [Cardano testnet faucet](https://docs.cardano.org/cardano-testnets/tools/faucet). Eternl and Nami are used as fallbacks.
4. **Run.**
   ```bash
   npm run build
   npm run start:gateway   # terminal 1 → http://localhost:8787
   npm run dev             # terminal 2 → http://localhost:5173
   ```

### Jury test script (100 USDrf · 90 s)
1. **Demo Store:** connect Lace and press **+500 Test USDrf**.
2. On *FARGO Hardware Security Key — Enterprise Edition* (exactly **100 tUSDrf**), press **Run the 100 USDrf jury scenario**.
3. In the drawer, keep **Jury quick-refund test (90 seconds)**. Optionally enable the **Midnight ZK Privacy Shield**, then press **Sign with Lace & lock 100 tUSDrf**.
4. **Orders & Escrow:** the stepper shows *Draft → Locked in contract* with a Cardanoscan link and the inline datum.
5. Switch the role to **Seller**, press **Verify payment on-chain**, then **Ship order**.
6. Switch back to **Buyer** and either press **Received it — release payment** (the seller gets 100 tUSDrf), *or* wait for the 90 s countdown and press **Request refund** (the 100 tUSDrf come back).

### Store API (`/v1/store/*`)
| Method & path | Purpose |
| :--- | :--- |
| `GET /v1/store/config` | Network, script address, tUSDrf unit, whether chain verification is on |
| `GET` / `POST /v1/store/orders` | List orders, or create a draft (`items`, `buyerAddress`, `sellerAddress`, `deadlineMode`, optional `zk`) |
| `GET /v1/store/orders/:id` | One order with its event history |
| `POST /v1/store/orders/:id/lock` | Record the lock (`txHash`, `outputIndex`, `deadlinePosix`). Verified on Blockfrost when configured. |
| `POST /v1/store/orders/:id/ship` | Seller ships. Needs an on-chain verified lock in Preprod. |
| `POST /v1/store/orders/:id/release` · `/refund` | Record settlement. A refund is accepted only after the deadline. |

Each response carries a signed webhook (`fargo.escrow.created | locked | shipped | released | refunded`) with `x-fargo-signature: sha256=<HMAC-SHA256>` using `FARGO_WEBHOOK_SECRET`. If `FARGO_MERCHANT_WEBHOOK_URL` is set, the webhook is also POSTed there. Orders persist to `.fargo-data/store-orders.json`.

---

## 6. Ecosystem Attribution & License

Built for the **Midnight Network** ecosystem using [Midnight Compact](https://docs.midnight.network/) (`compactc 0.30.0`) and `@midnight-ntwrk/compact-runtime` (`0.15.0`).

Licensed under the **Apache License, Version 2.0** — see [LICENSE](./LICENSE) for details.
