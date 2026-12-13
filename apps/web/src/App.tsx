// SPDX-License-Identifier: Apache-2.0
//
// FARGO — Cardano Private Commerce shell:
//   [1] Demo Store  ·  [2] Orders & Escrow  ·  [3] Midnight ZK Privacy Lab (original FARGO screen)
//
// "Bill of Lading" design: paper (day) theme for commerce, night theme inside the Midnight lab.

import { cardanoscanAddressUrl, shortAddress } from "@fargo/cardano";
import type { FargoCommerceClient, StoreOrder } from "@fargo/sdk";
import { ArrowUp, EyeOff, Lock, ShoppingBag, TriangleAlert } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { EscrowPanel } from "./commerce/EscrowPanel";
import { Storefront } from "./commerce/Storefront";
import { WalletBar } from "./commerce/WalletBar";
import { COMMERCE_COPY, type CommerceCopy } from "./commerce/copy";
import { type OrderApi, type SignedEvent, detectOrderApi } from "./commerce/orderApi";
import { useCardano } from "./commerce/useCardano";
import "./commerce/commerce.css";
import type { Locale } from "./i18n";
import { MidnightLab, createSeededClient } from "./MidnightLab";

type Section = "shop" | "escrow" | "lab";

const THEME_COLOR = { day: "#eeebe3", night: "#0b0b10" } as const;

/** Technical identifiers only: they read the same in every locale. */
const MARQUEE = [
  "escrow.ak · Plutus V3",
  "Midnight ZK commitment",
  "tUSDrf · Cardano Preprod",
  "Lace · CIP-30",
  "HMAC-SHA256 merchant webhooks",
  "Strict CSP · zero third-party scripts",
] as const;

/** Shell-only strings (short nav labels, footer). Feature copy stays in commerce/copy.ts. */
const SHELL_TEXT: Record<
  Locale,
  {
    skip: string;
    nav: Record<Section, string>;
    footerTagline: string;
    footerStack: string;
    footerPrivacy: string;
    footerCsp: string;
    footerNetwork: string;
    footerLicense: string;
    footerTop: string;
  }
> = {
  en: {
    skip: "Skip to content",
    nav: { shop: "Store", escrow: "Escrow", lab: "ZK Lab" },
    footerTagline: "Delivery-confirmed stablecoin escrow for private commerce on Cardano.",
    footerStack: "Stack",
    footerPrivacy: "Privacy",
    footerCsp: "Strict CSP · no third-party scripts, fonts or images",
    footerNetwork: "Network",
    footerLicense: "Apache-2.0 · Testnet demo, no monetary value",
    footerTop: "Back to top",
  },
  tr: {
    skip: "İçeriğe geç",
    nav: { shop: "Mağaza", escrow: "Escrow", lab: "ZK Lab" },
    footerTagline: "Cardano üzerinde gizli ticaret için teslimat onaylı stablecoin emanet.",
    footerStack: "Teknoloji",
    footerPrivacy: "Gizlilik",
    footerCsp: "Sıkı CSP · üçüncü taraf script, font veya görsel yok",
    footerNetwork: "Ağ",
    footerLicense: "Apache-2.0 · Testnet demosu, parasal değeri yok",
    footerTop: "Başa dön",
  },
};

const LOANWORDS = /^(stablecoin|escrow|midnight|cardano|lace|commitment|script|aiken|lucid|shield|wallet|compact|webhook)/i;

/** English loanwords keep English casing inside uppercase Turkish labels (MIDNIGHT, not MİDNİGHT). */
function LoanText({ text }: { readonly text: string }) {
  return (
    <span>
      {text.split(/(\s+)/).map((part, i) =>
        LOANWORDS.test(part) ? (
          <span key={i} lang="en">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </span>
  );
}

function BrandMark({ size = 34 }: { readonly size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M4 2 H36 a2 2 0 0 1 2 2 V30 L30 38 H4 a2 2 0 0 1 -2 -2 V4 a2 2 0 0 1 2 -2 Z" className="brand-mark-tag" />
      <path d="M12 10 H28 V15 H17.5 V18.5 H26 V23.5 H17.5 V31 H12 Z" className="brand-mark-f" />
      <path d="M30 38 V32 a2 2 0 0 1 2 -2 H38 Z" className="brand-mark-seal" />
    </svg>
  );
}

function Marquee() {
  const group = (copy: number) => (
    <ul className="marquee-group" key={copy}>
      {MARQUEE.map((item) => (
        <li key={item} className="marquee-item">
          <span lang="en">{item}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {group(0)}
        {group(1)}
      </div>
    </div>
  );
}

export function App() {
  const [locale, setLocale] = useState<Locale>("en");
  const c = COMMERCE_COPY[locale];
  const shell = SHELL_TEXT[locale];
  const [section, setSection] = useState<Section>("shop");
  const [zkClient, setZkClient] = useState<FargoCommerceClient>(() => createSeededClient());
  const cardano = useCardano();
  const [api, setApi] = useState<OrderApi | null>(null);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [webhooks, setWebhooks] = useState<Record<string, SignedEvent>>({});

  useEffect(() => {
    void detectOrderApi().then(setApi);
  }, []);

  // Uppercase labels follow the locale's casing rules (Turkish i → İ).
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Day (paper) for commerce, night inside the Midnight lab.
  useEffect(() => {
    const root = document.documentElement;
    const next = section === "lab" ? "night" : "day";
    if (root.dataset.theme === next) return;
    root.classList.add("theme-shift");
    root.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next]);
    const t = window.setTimeout(() => root.classList.remove("theme-shift"), 800);
    return () => window.clearTimeout(t);
  }, [section]);

  const refreshOrders = useCallback(async () => {
    if (!api) return;
    try {
      setOrders(await api.list());
    } catch {
      // gateway went away: keep the last list
    }
  }, [api]);

  useEffect(() => {
    void refreshOrders();
  }, [refreshOrders, section]);

  function recordMutation(order: StoreOrder, webhook?: SignedEvent) {
    setOrders((prev) => {
      const rest = prev.filter((o) => o.id !== order.id);
      return [order, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
    if (webhook) setWebhooks((prev) => ({ ...prev, [order.id]: webhook }));
  }

  /** Switch section; bring the top of the page back when the user is scrolled deep. */
  function goTo(next: Section) {
    setSection(next);
    if (window.scrollY > 240) window.scrollTo({ top: 0 });
  }

  const backend = cardano.backend;
  const navItems: { key: Section; n: string; label: string; full: string; icon: ReactNode }[] = [
    { key: "shop", n: "01", label: shell.nav.shop, full: c.navShop, icon: <ShoppingBag size={15} /> },
    { key: "escrow", n: "02", label: shell.nav.escrow, full: c.navEscrow, icon: <Lock size={15} /> },
    { key: "lab", n: "03", label: shell.nav.lab, full: c.navLab, icon: <EyeOff size={15} /> },
  ];
  const countBadge = (key: Section) =>
    key === "escrow" && orders.length > 0 ? (
      <span key={orders.length} className="nav-count">
        {orders.length}
      </span>
    ) : null;

  return (
    <>
      <a href="#main" className="skip-link">
        {shell.skip}
      </a>
      <div id="top" />
      <Marquee />

      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand-group" href="#top" aria-label="FARGO">
            <BrandMark size={34} />
            <span className="brand-text">
              <span className="brand-wordmark">FARGO</span>
              <span className="brand-edition-mini">{c.edition}</span>
            </span>
          </a>

          <nav className="main-tabs" aria-label="Sections">
            {navItems.map((item) => {
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`main-tab ${active ? "active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  title={item.full}
                  onClick={() => goTo(item.key)}
                >
                  {active && <span className="main-tab-pill" />}
                  <span className="main-tab-inner">
                    <span className="nav-num mono">{item.n}</span>
                    <span className="main-tab-label">{item.label}</span>
                    {countBadge(item.key)}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="topbar-right">
            <div className="lang-switch" role="group" aria-label="Language Switch">
              {(["en", "tr"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  className={`lang-btn ${locale === l ? "active" : ""}`}
                  aria-pressed={locale === l}
                  onClick={() => setLocale(l)}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            <WalletBar c={c} cardano={cardano} />
          </div>
        </div>
      </header>

      <div id="main" className="app-shell" tabIndex={-1}>
        {backend && (
          <div className={`mode-banner ${backend.mode === "preprod" ? "live" : "dry"}`} role="status">
            <div className="mode-banner-main">
              <span className="mode-icon">
                {backend.mode === "preprod" ? <Lock size={14} /> : <TriangleAlert size={14} />}
              </span>
              <strong>{backend.mode === "preprod" ? c.modeLiveTitle : c.modeDryTitle}</strong>
              {backend.mode === "preprod" ? (
                <span className="mode-body">
                  {c.modeLiveBody}{" "}
                  <a href={cardanoscanAddressUrl(backend.scriptAddress)} target="_blank" rel="noreferrer noopener" className="mono">
                    {shortAddress(backend.scriptAddress, 14, 6)}
                  </a>
                </span>
              ) : (
                <span className="mode-body">
                  {c.modeDryBody}
                  {cardano.fallbackReason ? ` ${c.modeDryReason}: ${localizeReason(cardano.fallbackReason, c)}.` : ""}
                </span>
              )}
            </div>
            <div className="mode-banner-side">
              <span className="api-pill mono">
                {api?.kind === "gateway" ? `${c.apiGateway} ${api.baseUrl?.replace(/^https?:\/\//, "")}` : c.apiLocal}
              </span>
              {cardano.liveAvailable && (
                <button type="button" className="btn-outline" onClick={() => cardano.setPreferDryRun(backend.mode === "preprod")}>
                  {backend.mode === "preprod" ? c.modeUseDry : c.modeUseLive}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="section-stage" key={section}>
          {section === "shop" && (
            <Storefront
              locale={locale}
              c={c}
              cardano={cardano}
              api={api}
              zkClient={zkClient}
              onOrderPlaced={(order, webhook) => {
                recordMutation(order, webhook);
                setSelectedOrderId(order.id);
              }}
              onOrdersChanged={() => void refreshOrders()}
              onTrackOrder={(id) => {
                setSelectedOrderId(id);
                goTo("escrow");
              }}
            />
          )}

          {section === "escrow" && (
            <EscrowPanel
              locale={locale}
              c={c}
              cardano={cardano}
              api={api}
              orders={orders}
              selectedId={selectedOrderId}
              onSelect={setSelectedOrderId}
              onMutated={recordMutation}
              onRefresh={() => void refreshOrders()}
              webhooks={webhooks}
            />
          )}

          {section === "lab" && (
            <MidnightLab
              client={zkClient}
              locale={locale}
              onResetClient={() => {
                const fresh = createSeededClient();
                setZkClient(fresh);
                return fresh;
              }}
            />
          )}
        </div>
      </div>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-grid">
            <div className="footer-col footer-brand">
              <BrandMark size={30} />
              <p className="footer-tagline">{shell.footerTagline}</p>
              <p className="footer-slogan mono">
                <LoanText text={c.slogan} />
              </p>
            </div>
            <div className="footer-col">
              <h3 className="footer-h mono">{shell.footerStack}</h3>
              <p lang="en">Aiken · Lucid Evolution · Midnight Compact · React</p>
            </div>
            <div className="footer-col">
              <h3 className="footer-h mono">{shell.footerPrivacy}</h3>
              <p>{shell.footerCsp}</p>
            </div>
            <div className="footer-col">
              <h3 className="footer-h mono">{shell.footerNetwork}</h3>
              <p lang="en">{c.edition}</p>
            </div>
          </div>
          <div className="footer-bottom mono">
            <span>{shell.footerLicense}</span>
            <a href="#top" className="footer-top">
              {shell.footerTop} <ArrowUp size={12} />
            </a>
          </div>
        </div>
        <div className="footer-wordmark" aria-hidden="true">
          FARGO
        </div>
      </footer>

      <nav className="dock" aria-label="Sections (mobile)">
        {navItems.map((item) => {
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`dock-btn ${active ? "active" : ""}`}
              aria-current={active ? "page" : undefined}
              aria-label={item.full}
              onClick={() => goTo(item.key)}
            >
              {active && <span className="dock-pill" />}
              <span className="dock-inner">
                {item.icon}
                <span className="dock-label">{item.label}</span>
                {countBadge(item.key)}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

function localizeReason(reason: string, c: CommerceCopy): string {
  if (/BLOCKFROST/.test(reason)) return c.reasonNoKey;
  if (/plutus\.json/.test(reason)) return c.reasonNotCompiled;
  if (/selected/.test(reason)) return c.reasonSelected;
  return reason;
}
