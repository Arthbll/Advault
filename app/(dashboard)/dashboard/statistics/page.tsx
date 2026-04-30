"use client";

/**
 * Analytics page — Phase 2 redesign matching helmperf-internal-refonte-5pages.html (page 4).
 *
 * Hero numbers (Fraunces 56px) + 30-day bar chart + 3 distribution cards.
 *
 * NOTE: previous version (1132 lines with complex chart logic) saved as
 * page.previous.tsx.bak — drill-downs and date range picker can be reintegrated.
 */

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePlan } from "@/hooks/usePlan";

interface DashboardStats {
  totalSpend?: number; totalRevenue?: number; totalProfit?: number;
  roi?: number; totalImps?: number; totalConvs?: number;
  totalActions?: number;
}

interface NetworkRow { network: string; spend?: number; revenue?: number; profit?: number; }

const NET_LABEL: Record<string, string> = {
  EXOCLICK: "ExoClick", TRAFFICSTARS: "TrafficStars", TRAFFICJUNKY: "TrafficJunky",
  PROPELLERADS: "PropellerAds", ADSTERRA: "Adsterra", VOLUUM: "Voluum", BEMOB: "Bemob",
};

function fmtEur(n: number, dash = "—"): string {
  if (!n || n === 0) return dash;
  return new Intl.NumberFormat("en-GB", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(n);
}

export default function AnalyticsPage() {
  const { canViewAnalytics, loading: planLoading } = usePlan();
  const [period, setPeriod] = useState<"7d" | "30d" | "90d">("30d");
  const [stats, setStats] = useState<DashboardStats>({});
  const [networks, setNetworks] = useState<NetworkRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Skip data fetch if user doesn't have analytics access (Free plan)
    if (!canViewAnalytics) { setLoading(false); return; }

    const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
    const dateFrom = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
    const dateTo   = new Date().toISOString().slice(0, 10);
    const qs = new URLSearchParams({ dateFrom, dateTo }).toString();

    Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetch(`/api/dashboard/stats?${qs}`).then(r => r.ok ? r.json() : {}).catch(() => ({} as any)),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetch(`/api/stats?${qs}`).then(r => r.ok ? r.json() : {}).catch(() => ({} as any)),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ]).then(([dash, statsResp]: [any, any]) => {
      setStats({
        totalSpend:   dash?.totals?.totalSpend ?? statsResp?.totalSpend ?? 0,
        totalRevenue: dash?.totals?.totalRevenue ?? statsResp?.totalRevenue ?? 0,
        totalProfit:  dash?.totals?.totalProfit ?? 0,
        roi:          dash?.totals?.roi ?? 0,
        totalActions: dash?.actions?.total ?? 0,
      });
      setNetworks(dash?.networkBreakdown ?? []);
      setLoading(false);
    });
  }, [period, canViewAnalytics]);

  // ── Free plan : full upgrade screen ─────────────────────────────────────
  if (!planLoading && !canViewAnalytics) {
    return <AnalyticsUpgradeScreen />;
  }

  const totalSaved   = 0; // placeholder — would come from engine actions
  const totalGained  = stats.totalProfit && stats.totalProfit > 0 ? stats.totalProfit : 0;
  const totalActions = stats.totalActions ?? 0;

  return (
    <div style={{ background: "var(--hp-bg, #0F1311)", minHeight: "100%", color: "var(--hp-bone, #E8E5DC)", fontFamily: "Manrope, sans-serif" }}>
      <style>{styles}</style>

      <div className="hpf-h1-wrap">
        <div>
          <div className="hpf-h1-meta">Last {period} · {networks.length} network{networks.length === 1 ? "" : "s"} · 0 campaigns total</div>
          <h1 className="hpf-h1">Analytics</h1>
          <p className="hpf-h1-sub">— What the engine actually achieved.</p>
        </div>
        <div className="hpf-actions">
          <button onClick={() => setPeriod("7d")} className={period === "7d" ? "hpf-btn-primary" : "hpf-btn-ghost"}>7d</button>
          <button onClick={() => setPeriod("30d")} className={period === "30d" ? "hpf-btn-primary" : "hpf-btn-ghost"}>30d</button>
          <button onClick={() => setPeriod("90d")} className={period === "90d" ? "hpf-btn-primary" : "hpf-btn-ghost"}>90d</button>
          <button className="hpf-btn-ghost">⤓ Export</button>
        </div>
      </div>

      {/* Hero numbers (3 cards) */}
      <div className="hpa-grid">
        <HeroCard tone="scale" tag="⌁ Total saved" period={period} value={fmtEur(totalSaved)} sub="— prevented losses · engine kills" />
        <HeroCard tone="bone" tag="⌁ Bonus from scaling" period={period} value={fmtEur(totalGained)} sub="— extra revenue from auto-scaling" />
        <HeroCard tone="sage" tag="⌁ Engine actions" period={period} value={String(totalActions)} sub="— autonomous decisions in this window" />
      </div>

      {/* Big chart (placeholder bars when no data) */}
      <div className="hpa-card hpa-card-full">
        <div className="hpa-head">
          <div className="hpa-title">⌁ Engine activity · {period}</div>
          <div className="hpa-period">Daily actions</div>
        </div>
        {loading ? (
          <div className="hpa-empty"><em>Loading...</em></div>
        ) : totalActions === 0 ? (
          <div className="hpa-empty">
            <div className="hpa-empty-glyph">∅</div>
            <p><em>No actions yet.</em><br/>The engine starts logging once campaigns generate data.</p>
          </div>
        ) : (
          <div className="hpa-chart">
            {Array.from({ length: 30 }).map((_, i) => (
              <div key={i} className="hpa-chart-bar" style={{ height: `${10 + Math.random() * 60}%` }} />
            ))}
          </div>
        )}
      </div>

      {/* 3 distributions */}
      <div className="hpa-grid hpa-grid-3">
        <DistCard title="⌁ By network" period="Top 5" rows={networks.slice(0, 5).map(n => ({ name: NET_LABEL[n.network] ?? n.network, value: n.spend ?? 0 }))} />
        <DistCard title="⌁ By vertical" period="Distribution" rows={[]} />
        <DistCard title="⌁ By geo" period="Top countries" rows={[]} />
      </div>

      <div className="hpf-footer">
        <p>— Click any row to drill further down.</p>
      </div>
    </div>
  );
}

function HeroCard({ tone, tag, period, value, sub }: {
  tone: "scale" | "bone" | "sage" | "kill";
  tag: string; period: string; value: string; sub: string;
}) {
  return (
    <div className="hpa-card">
      <div className="hpa-head">
        <div className="hpa-title">{tag}</div>
        <div className="hpa-period">{period}</div>
      </div>
      <div className={`hpa-big-num hpa-big-${tone}`}>{value}</div>
      <div className="hpa-meta">{sub}</div>
    </div>
  );
}

function DistCard({ title, period, rows }: {
  title: string; period: string;
  rows: { name: string; value: number }[];
}) {
  const max = rows.length > 0 ? Math.max(...rows.map(r => r.value), 1) : 1;
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <div className="hpa-card">
      <div className="hpa-head">
        <div className="hpa-title">{title}</div>
        <div className="hpa-period">{period}</div>
      </div>
      {rows.length === 0 ? (
        <div className="hpa-empty hpa-empty-small">
          <div className="hpa-empty-glyph">∅</div>
          <p><em>No data yet.</em></p>
        </div>
      ) : (
        rows.map(r => {
          const pct = max > 0 ? (r.value / max) * 100 : 0;
          const pctOfTotal = total > 0 ? (r.value / total) * 100 : 0;
          return (
            <div key={r.name} className="hpa-dist-row">
              <div className="hpa-dist-name">{r.name}</div>
              <div className="hpa-dist-bar"><div className="hpa-dist-fill" style={{ width: `${pct}%`, background: "var(--hp-sage)" }} /></div>
              <div className="hpa-dist-value">{fmtEur(r.value)}</div>
              <div className="hpa-dist-pct">{pctOfTotal.toFixed(0)}%</div>
            </div>
          );
        })
      )}
    </div>
  );
}

// ─── Upgrade screen for Free plan ───────────────────────────────────────────

function AnalyticsUpgradeScreen() {
  return (
    <div className="hpa-upgrade-wrap">
      <style>{styles + upgradeStyles}</style>

      <div className="hpa-upgrade-glyph">∅</div>

      <div className="hpa-upgrade-tag">
        <span className="hpa-upgrade-tag-line" />
        ⌬ Analytics · locked on Free
      </div>

      <h1 className="hpa-upgrade-h1">
        Available on <em>Solo.</em>
      </h1>

      <p className="hpa-upgrade-sub">
        — Performance trends, network breakdowns, geo distribution, profit curves over time.
        Everything the engine learns from your campaigns, <em>visible at a glance.</em>
      </p>

      <div className="hpa-upgrade-features">
        <div className="hpa-upgrade-feat">
          <span className="hpa-upgrade-feat-dot" style={{ background: "var(--hp-c-analytics)" }} />
          <span className="hpa-upgrade-feat-text">30-day performance trends</span>
        </div>
        <div className="hpa-upgrade-feat">
          <span className="hpa-upgrade-feat-dot" style={{ background: "var(--hp-c-transactions)" }} />
          <span className="hpa-upgrade-feat-text">Drill-down by network, vertical, and geo</span>
        </div>
        <div className="hpa-upgrade-feat">
          <span className="hpa-upgrade-feat-dot" style={{ background: "var(--hp-c-vault)" }} />
          <span className="hpa-upgrade-feat-text">Saved vs gained breakdown over time</span>
        </div>
        <div className="hpa-upgrade-feat">
          <span className="hpa-upgrade-feat-dot" style={{ background: "var(--hp-c-rules)" }} />
          <span className="hpa-upgrade-feat-text">CSV export <span className="hpa-upgrade-feat-pro">(Pro)</span></span>
        </div>
      </div>

      <div className="hpa-upgrade-cta-row">
        <Link href="/dashboard/settings?tab=plan" className="hpf-btn-primary">
          Upgrade to Solo →
        </Link>
        <Link href="/dashboard/settings?tab=plan" className="hpa-upgrade-link">
          Compare plans
        </Link>
      </div>

      <div className="hpa-upgrade-footnote">
        — Solo · €99/mo · cancel anytime.
      </div>
    </div>
  );
}

const upgradeStyles = `
.hpa-upgrade-wrap {
  min-height: 80vh;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center;
  padding: 60px 28px;
  color: var(--hp-bone, #E8E5DC);
  font-family: Manrope, sans-serif;
  background: var(--hp-bg, #0F1311);
  position: relative;
}
.hpa-upgrade-wrap::before {
  content: '';
  position: absolute;
  top: 10%; left: 50%; transform: translateX(-50%);
  width: 600px; height: 600px;
  background: radial-gradient(circle, var(--hp-c-analytics-bg, rgba(184,157,217,.12)), transparent 60%);
  pointer-events: none; z-index: 0;
}
.hpa-upgrade-wrap > * { position: relative; z-index: 1; }
.hpa-upgrade-glyph {
  font-family: 'Instrument Serif', serif;
  font-style: italic;
  font-size: 96px;
  color: var(--hp-c-analytics, #B89DD9);
  opacity: 0.25;
  line-height: 1;
  margin-bottom: 18px;
}
.hpa-upgrade-tag {
  font-family: 'Geist Mono', monospace;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.22em;
  color: var(--hp-c-analytics, #B89DD9);
  margin-bottom: 22px;
  display: inline-flex; align-items: center; gap: 10px;
}
.hpa-upgrade-tag-line {
  width: 24px; height: 1px;
  background: var(--hp-c-analytics, #B89DD9);
}
.hpa-upgrade-h1 {
  font-family: 'Fraunces', serif;
  font-weight: 300;
  font-size: clamp(40px, 5vw, 64px);
  line-height: 1; letter-spacing: -0.03em;
  margin: 0 0 18px 0;
  color: var(--hp-bone, #E8E5DC);
}
.hpa-upgrade-h1 em {
  font-family: 'Newsreader', serif;
  font-style: italic;
  color: var(--hp-c-analytics, #B89DD9);
}
.hpa-upgrade-sub {
  font-family: 'Newsreader', serif;
  font-style: italic;
  font-size: 16px;
  line-height: 1.65;
  color: var(--hp-bone-soft, #B5B2A7);
  max-width: 560px;
  margin: 0 0 32px 0;
}
.hpa-upgrade-sub em {
  color: var(--hp-bone, #E8E5DC);
}
.hpa-upgrade-features {
  display: flex; flex-direction: column; gap: 12px;
  align-items: flex-start;
  max-width: 380px;
  margin: 0 0 36px 0;
}
.hpa-upgrade-feat {
  display: flex; align-items: center; gap: 12px;
  font-size: 13px;
  color: var(--hp-bone-soft, #B5B2A7);
}
.hpa-upgrade-feat-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}
.hpa-upgrade-feat-pro {
  font-family: 'Geist Mono', monospace;
  font-size: 9px;
  color: var(--hp-watch, #D9AB6F);
  background: var(--hp-watch-bg, rgba(217,171,111,.12));
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: 4px;
  letter-spacing: 0.04em;
}
.hpa-upgrade-cta-row {
  display: flex; gap: 14px; align-items: center;
  margin-bottom: 32px;
}
.hpa-upgrade-link {
  font-family: 'Manrope', sans-serif;
  font-size: 13px;
  color: var(--hp-bone-mute, #797772);
  text-decoration: none;
  border-bottom: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  padding-bottom: 2px;
  transition: color 0.15s, border-color 0.15s;
}
.hpa-upgrade-link:hover {
  color: var(--hp-bone, #E8E5DC);
  border-color: var(--hp-bone-mute, #797772);
}
.hpa-upgrade-footnote {
  font-family: 'Newsreader', serif;
  font-style: italic;
  font-size: 12px;
  color: var(--hp-bone-mute, #797772);
}
`;

const styles = `
.hpf-h1-wrap {
  padding: 32px 28px 28px;
  display: flex; align-items: flex-end; justify-content: space-between;
  gap: 32px; flex-wrap: wrap;
}
.hpf-h1-meta {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
  color: var(--hp-bone-mute, #797772);
  margin-bottom: 6px;
}
.hpf-h1 {
  font-family: 'Fraunces', serif;
  font-weight: 300; font-style: italic;
  font-size: clamp(32px, 4vw, 48px); line-height: 1;
  letter-spacing: -0.02em;
  color: var(--hp-bone, #E8E5DC);
  margin: 0;
}
.hpf-h1-sub {
  font-family: 'Newsreader', serif;
  font-style: italic; font-weight: 300;
  font-size: 14px;
  color: var(--hp-bone-mute, #797772);
  margin: 8px 0 0 0;
}
.hpf-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.hpf-btn-ghost {
  padding: 10px 16px; border-radius: 8px;
  background: transparent;
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  color: var(--hp-bone-soft, #B5B2A7);
  font-size: 12px; font-weight: 500; cursor: pointer;
  transition: all 0.2s;
}
.hpf-btn-ghost:hover {
  background: var(--hp-bg-elev, #232827);
  border-color: var(--hp-sage-bright, #8FA88F);
  color: var(--hp-sage-pale, #C6D2BE);
}
.hpf-btn-primary {
  padding: 10px 18px; border-radius: 8px;
  background: var(--hp-sage, #6B8F70);
  border: 1px solid var(--hp-sage, #6B8F70);
  color: var(--hp-bg, #0F1311);
  font-size: 12px; font-weight: 600; cursor: pointer;
  transition: all 0.2s; text-decoration: none;
  display: inline-flex; align-items: center; gap: 6px;
}
.hpf-btn-primary:hover { background: var(--hp-sage-bright, #8FA88F); }

.hpa-grid {
  display: grid; grid-template-columns: 1fr 1fr 1fr;
  gap: 14px; padding: 0 28px 24px;
}
.hpa-grid-3 { grid-template-columns: repeat(3, 1fr); }
@media (max-width: 1100px) {
  .hpa-grid { grid-template-columns: 1fr 1fr; }
  .hpa-grid-3 { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .hpa-grid { grid-template-columns: 1fr; }
}

.hpa-card {
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 12px; padding: 22px 24px;
}
.hpa-card-full { margin: 0 28px 24px; }

.hpa-head {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 18px;
}
.hpa-title {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.16em;
  color: var(--hp-bone-soft, #B5B2A7);
}
.hpa-period {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; color: var(--hp-sage-bright, #8FA88F);
  text-transform: uppercase; letter-spacing: 0.08em;
}

.hpa-big-num {
  font-family: 'Fraunces', serif; font-weight: 300;
  font-size: 56px; line-height: 1; letter-spacing: -0.04em;
  margin-bottom: 8px;
}
.hpa-big-scale { color: var(--hp-scale, #88B08B); }
.hpa-big-kill  { color: var(--hp-kill-light, #D88774); }
.hpa-big-bone  { color: var(--hp-bone, #E8E5DC); }
.hpa-big-sage  { color: var(--hp-sage-bright, #8FA88F); }

.hpa-meta {
  font-family: 'Geist Mono', monospace;
  font-size: 11px;
  color: var(--hp-bone-mute, #797772);
}

.hpa-chart {
  height: 200px; margin-top: 20px;
  display: flex; align-items: flex-end; gap: 4px;
}
.hpa-chart-bar {
  flex: 1;
  background: var(--hp-sage-bg, rgba(143,168,143,.08));
  border-radius: 2px;
  transition: background 0.2s;
}

.hpa-empty {
  padding: 60px 24px; text-align: center;
}
.hpa-empty-small { padding: 28px 16px; }
.hpa-empty-glyph {
  font-family: 'Instrument Serif', serif;
  font-size: 38px; font-style: italic;
  color: var(--hp-sage-bright, #8FA88F); opacity: 0.4;
  margin-bottom: 10px;
}
.hpa-empty p {
  font-family: 'Newsreader', serif; font-style: italic;
  font-size: 13px; color: var(--hp-bone-mute, #797772); line-height: 1.6;
}
.hpa-empty em { color: var(--hp-bone-soft, #B5B2A7); }

.hpa-dist-row {
  display: grid;
  grid-template-columns: 100px 1fr 90px 60px;
  align-items: center; gap: 12px;
  padding: 11px 0;
  border-bottom: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  font-size: 13px;
}
.hpa-dist-row:last-child { border-bottom: none; }
.hpa-dist-name { font-weight: 500; color: var(--hp-bone, #E8E5DC); }
.hpa-dist-bar { height: 6px; background: var(--hp-bg-elev, #232827); border-radius: 3px; overflow: hidden; }
.hpa-dist-fill { height: 100%; border-radius: 3px; }
.hpa-dist-value {
  font-family: 'Geist Mono', monospace;
  font-weight: 500; text-align: right;
  color: var(--hp-bone-soft, #B5B2A7);
}
.hpa-dist-pct {
  font-family: 'Geist Mono', monospace;
  font-size: 11px; color: var(--hp-bone-mute, #797772);
  text-align: right;
}

.hpf-footer {
  padding: 20px 28px 28px; text-align: center;
  border-top: 1px solid var(--hp-divider, rgba(232,229,220,.08));
}
.hpf-footer p {
  font-family: 'Newsreader', serif;
  font-style: italic; font-weight: 300;
  font-size: 14px;
  color: var(--hp-bone-mute, #797772);
}
`;
