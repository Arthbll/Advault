"use client";

/**
 * HelmperfPerformance — Phase 2 redesign of the dashboard home (Performance view).
 *
 * Implements the editorial Forest Sage identity from helmperf-internal-refonte-5pages.html
 * (page 1: Performance). Replaces BentoDashboard.
 *
 * Reuses the same Props as BentoDashboard so app/(dashboard)/dashboard/page.tsx
 * stays untouched data-flow wise — only the import switches.
 */

import type { ChartPoint } from "./ProfitChart";
import type { CampaignRow } from "./CampaignsPnL";

interface Totals {
  totalSpend: number; totalRevenue: number; totalProfit: number; roi: number;
  totalImps: number; totalClicks: number; totalConvs: number; ctr: number;
  ctrNoPop?: number;
  clickImps?: number; clickClicks?: number; clickCtr?: number;
  popImps?: number; popConvs?: number; popConvRate?: number;
}

interface NetworkRow {
  network: string; spend: number; revenue: number;
  profit: number; roi: number; campaigns: number; impressions?: number;
}

interface Props {
  totals: Totals;
  chartData: ChartPoint[];
  networkBreakdown: NetworkRow[];
  activeCampaigns: number;
  profitLabel: string; roiLabel: string; spendLabel: string;
  convLabel: string; spendSub: string; convSub: string;
  alerts?: unknown[];
  topCampaigns?: CampaignRow[];
  trend?: number | null;
  needsSync?: boolean;
}

// Format helpers
function fmtEur(n: number, dash = "—"): string {
  if (n === 0) return dash;
  return new Intl.NumberFormat("en-GB", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(n);
}
function fmtPct(n: number, dash = "—"): string {
  if (n === 0) return dash;
  return `${n >= 0 ? "+" : ""}${n.toFixed(0)}%`;
}

const NETWORK_LABEL: Record<string, string> = {
  EXOCLICK: "ExoClick", TRAFFICSTARS: "TrafficStars", TRAFFICJUNKY: "TrafficJunky",
  PROPELLERADS: "PropellerAds", ADSTERRA: "Adsterra", VOLUUM: "Voluum", BEMOB: "Bemob",
};

export default function HelmperfPerformance(props: Props) {
  const { totals, networkBreakdown, activeCampaigns, topCampaigns = [] } = props;

  // ── Derive engine state stats from real data ───────────────────────────────
  // We map from current data to the mockup's 4 buckets:
  //   - Killed today  = campaigns with bad ROI that the engine would have killed
  //   - Watching      = campaigns in drift/watch state (none yet → 0)
  //   - Scaling       = profitable campaigns above scale threshold
  //   - Protected     = campaigns in 48h grace period (none tracked yet → 0)
  const losers   = topCampaigns.filter(c => c.roi < -10);
  const winners  = topCampaigns.filter(c => c.roi > 30);
  const stats = {
    killed:    losers.length,
    watching:  0,
    scaling:   winners.length,
    protected: 0,
  };

  // Best/worst campaign for the highlight cards
  const sorted = [...topCampaigns].sort((a, b) => b.roi - a.roi);
  const best   = sorted[0];
  const worst  = sorted[sorted.length - 1];

  // Today's date label
  const today = new Date().toLocaleDateString("en-GB", {
    month: "long", day: "numeric", year: "numeric",
  });

  return (
    <div style={{ background: "var(--hp-bg, #0F1311)", minHeight: "100%", color: "var(--hp-bone, #E8E5DC)", fontFamily: "Manrope, sans-serif" }}>
      <style>{styles}</style>

      {/* ── Page H1 area ─────────────────────────────────────────────── */}
      <div className="hpf-h1-wrap">
        <div>
          <div className="hpf-h1-meta">
            {activeCampaigns} active campaign{activeCampaigns === 1 ? "" : "s"} · {today}
          </div>
          <h1 className="hpf-h1">Performance</h1>
          <p className="hpf-h1-sub">— Your engine, observed in real time.</p>
        </div>
        <div className="hpf-actions">
          <button className="hpf-btn-ghost">⤓ Export</button>
          <a href="/dashboard/campaigns/new" className="hpf-btn-primary">＋ Add campaign</a>
        </div>
      </div>

      {/* ── 4 stat cards ─────────────────────────────────────────────── */}
      <div className="hpf-stats-grid">
        <StatCard tone="kill"    label="Killed today" value={stats.killed}    sub={stats.killed === 0 ? "— no kills yet" : `${losers.length} losers caught`} />
        <StatCard tone="watch"   label="Watching"     value={stats.watching}  sub="— no drift detected" />
        <StatCard tone="scale"   label="Scaling"      value={stats.scaling}   sub={stats.scaling === 0 ? "— no winners yet" : `${winners.length} above scale ROI`} />
        <StatCard tone="protect" label="Protected"    value={stats.protected} sub="— in 48h grace" />
      </div>

      {/* ── Bento: robot feed (left) + highlights (right) ────────────── */}
      <div className="hpf-bento-grid">

        {/* ROBOT FEED */}
        <div className="hpf-bento-card">
          <div className="hpf-bento-head">
            <div className="hpf-bento-title"><span className="hpf-accent-dot" />What the robot did</div>
            <a href="/dashboard/campaigns" className="hpf-bento-action">View all →</a>
          </div>
          {topCampaigns.length === 0 ? (
            <EmptyFeed />
          ) : (
            <div className="hpf-robot-feed">
              {topCampaigns.slice(0, 4).map(c => {
                const tone: "kill" | "scale" | "watch" =
                  c.roi < -10 ? "kill" :
                  c.roi > 30  ? "scale" :
                                "watch";
                const action = tone === "kill" ? "Kill" : tone === "scale" ? "Scale" : "Watch";
                const meta = `ROI ${fmtPct(c.roi, "—")} · spend ${fmtEur(c.spend, "—")}`;
                return (
                  <div key={c.id} className="hpf-robot-row">
                    <span className={`hpf-action-pill hpf-pill-${tone}`}>{action}</span>
                    <div className="hpf-robot-content">
                      <div className="hpf-robot-name">{c.name}</div>
                      <div className="hpf-robot-meta">{meta}</div>
                    </div>
                    <a href={`/dashboard/campaigns/${c.id}`} className="hpf-robot-action-btn">Open</a>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* HIGHLIGHTS STACK */}
        <div className="hpf-highlights-stack">
          <HighlightCard tone="best"  campaign={best}  />
          <HighlightCard tone="worst" campaign={worst} />
        </div>
      </div>

      {/* ── Network breakdown (only if data) ─────────────────────────── */}
      {networkBreakdown.length > 0 && (
        <div className="hpf-bento-card hpf-network-section">
          <div className="hpf-bento-head">
            <div className="hpf-bento-title"><span className="hpf-accent-dot" />By network</div>
          </div>
          <div className="hpf-network-list">
            {networkBreakdown.slice(0, 5).map(n => {
              const max = Math.max(...networkBreakdown.map(x => x.spend));
              const pct = max > 0 ? (n.spend / max) * 100 : 0;
              const pctOfTotal = totals.totalSpend > 0 ? (n.spend / totals.totalSpend) * 100 : 0;
              return (
                <div key={n.network} className="hpf-dist-row">
                  <div className="hpf-dist-name">{NETWORK_LABEL[n.network] ?? n.network}</div>
                  <div className="hpf-dist-bar">
                    <div className="hpf-dist-bar-fill" style={{ width: `${pct}%`, background: "var(--hp-sage)" }} />
                  </div>
                  <div className="hpf-dist-value">{fmtEur(n.spend)}</div>
                  <div className="hpf-dist-pct">{pctOfTotal.toFixed(0)}%</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="hpf-footer">
        <p>— You sleep, the engine doesn&apos;t.</p>
      </div>
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────────────────────

function StatCard({ tone, label, value, sub }: {
  tone: "kill" | "watch" | "scale" | "protect";
  label: string; value: number; sub: string;
}) {
  return (
    <div className={`hpf-stat-card hpf-stat-${tone}`}>
      <div className="hpf-stat-label"><span className="hpf-stat-indicator" />{label}</div>
      <div className="hpf-stat-value">{value}</div>
      <div className="hpf-stat-meta">{sub}</div>
    </div>
  );
}

function HighlightCard({ tone, campaign }: {
  tone: "best" | "worst"; campaign?: CampaignRow;
}) {
  if (!campaign) {
    return (
      <div className={`hpf-highlight-card hpf-highlight-${tone} hpf-highlight-empty`}>
        <div className="hpf-highlight-label">{tone === "best" ? "Best · last 24h" : "Worst · last 24h"}</div>
        <div className="hpf-highlight-empty-glyph">—</div>
        <div className="hpf-highlight-empty-text">
          <em>No data yet.</em><br />Connect a tracker to see {tone} performers here.
        </div>
      </div>
    );
  }
  return (
    <div className={`hpf-highlight-card hpf-highlight-${tone}`}>
      <div className="hpf-network-tag">{NETWORK_LABEL[campaign.network] ?? campaign.network}</div>
      <div className="hpf-highlight-label">{tone === "best" ? "Best · last 24h" : "Worst · last 24h"}</div>
      <div className="hpf-highlight-name">{campaign.name}</div>
      <div className="hpf-highlight-stats">
        <div className="hpf-highlight-stat">
          <span className="hpf-highlight-stat-value">{fmtPct(campaign.roi)}</span>
          <span className="hpf-highlight-stat-label">ROI</span>
        </div>
        <div className="hpf-highlight-stat">
          <span className="hpf-highlight-stat-value">{fmtEur(campaign.spend)}</span>
          <span className="hpf-highlight-stat-label">Spend</span>
        </div>
        <div className="hpf-highlight-stat">
          <span className="hpf-highlight-stat-value">{fmtEur(campaign.revenue)}</span>
          <span className="hpf-highlight-stat-label">Revenue</span>
        </div>
      </div>
    </div>
  );
}

function EmptyFeed() {
  return (
    <div className="hpf-empty-feed">
      <div className="hpf-empty-glyph">∅</div>
      <div className="hpf-empty-title"><em>Nothing yet.</em></div>
      <div className="hpf-empty-sub">— The engine starts logging once your first campaign runs.</div>
    </div>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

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
.hpf-actions { display: flex; align-items: center; gap: 10px; }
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
  transition: all 0.2s;
  text-decoration: none;
  display: inline-flex; align-items: center; gap: 6px;
}
.hpf-btn-primary:hover { background: var(--hp-sage-bright, #8FA88F); }

.hpf-stats-grid {
  display: grid; grid-template-columns: repeat(4, 1fr);
  gap: 14px; padding: 0 28px 24px;
}
@media (max-width: 1100px) { .hpf-stats-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 640px)  { .hpf-stats-grid { grid-template-columns: 1fr; } }

.hpf-stat-card {
  padding: 22px 22px 20px; border-radius: 12px;
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  background: var(--hp-bg-2, #161A18);
  position: relative;
}
.hpf-stat-label {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.16em;
  color: var(--hp-bone-mute, #797772);
  margin-bottom: 12px;
  display: flex; align-items: center; gap: 8px;
}
.hpf-stat-indicator {
  width: 6px; height: 6px; border-radius: 50%;
}
.hpf-stat-kill .hpf-stat-indicator    { background: var(--hp-kill, #C66B57); }
.hpf-stat-watch .hpf-stat-indicator   { background: var(--hp-watch, #D9AB6F); }
.hpf-stat-scale .hpf-stat-indicator   { background: var(--hp-scale, #88B08B); }
.hpf-stat-protect .hpf-stat-indicator { background: var(--hp-protect, #7A95A0); }

.hpf-stat-value {
  font-family: 'Fraunces', serif;
  font-weight: 300; font-size: 44px;
  line-height: 1; letter-spacing: -0.04em;
  margin-bottom: 6px;
}
.hpf-stat-kill .hpf-stat-value    { color: var(--hp-kill-light, #D88774); }
.hpf-stat-watch .hpf-stat-value   { color: var(--hp-watch, #D9AB6F); }
.hpf-stat-scale .hpf-stat-value   { color: var(--hp-scale, #88B08B); }
.hpf-stat-protect .hpf-stat-value { color: var(--hp-protect, #7A95A0); }

.hpf-stat-meta {
  font-size: 11px;
  color: var(--hp-bone-mute, #797772);
  font-family: 'Geist Mono', monospace;
  letter-spacing: 0.04em;
}

.hpf-bento-grid {
  display: grid; grid-template-columns: 1.4fr 1fr;
  gap: 14px; padding: 0 28px 24px;
}
@media (max-width: 1100px) { .hpf-bento-grid { grid-template-columns: 1fr; } }

.hpf-bento-card {
  border-radius: 12px;
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  background: var(--hp-bg-2, #161A18);
  overflow: hidden;
}
.hpf-network-section { margin: 0 28px 24px; }

.hpf-bento-head {
  padding: 18px 22px 14px;
  display: flex; align-items: center; justify-content: space-between;
  border-bottom: 1px solid var(--hp-divider, rgba(232,229,220,.08));
}
.hpf-bento-title {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
  color: var(--hp-bone-soft, #B5B2A7);
  display: flex; align-items: center; gap: 10px;
}
.hpf-accent-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: var(--hp-sage-bright, #8FA88F);
}
.hpf-bento-action {
  font-size: 11px;
  color: var(--hp-sage-bright, #8FA88F);
  cursor: pointer; font-weight: 500;
  text-decoration: none;
}

.hpf-robot-feed { padding: 6px 0; }
.hpf-robot-row {
  display: flex; align-items: center; gap: 14px;
  padding: 12px 22px;
  border-bottom: 1px solid rgba(232, 229, 220, 0.04);
  transition: background 0.15s;
}
.hpf-robot-row:hover { background: var(--hp-bg-3, #1C2120); }
.hpf-robot-row:last-child { border-bottom: none; }

.hpf-action-pill {
  padding: 4px 10px; border-radius: 4px;
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em;
  font-weight: 500; flex-shrink: 0; min-width: 56px; text-align: center;
}
.hpf-pill-kill  { background: var(--hp-kill-bg, rgba(198,107,87,.12));  color: var(--hp-kill-light, #D88774); }
.hpf-pill-scale { background: var(--hp-scale-bg, rgba(136,176,139,.12)); color: var(--hp-scale, #88B08B); }
.hpf-pill-watch { background: var(--hp-watch-bg, rgba(217,171,111,.12)); color: var(--hp-watch, #D9AB6F); }

.hpf-robot-content { flex: 1; min-width: 0; }
.hpf-robot-name {
  font-size: 13px; font-weight: 500;
  margin-bottom: 2px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  color: var(--hp-bone, #E8E5DC);
}
.hpf-robot-meta {
  font-size: 11px;
  color: var(--hp-bone-mute, #797772);
  font-family: 'Geist Mono', monospace;
}
.hpf-robot-action-btn {
  padding: 5px 11px; border-radius: 6px;
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  color: var(--hp-bone-soft, #B5B2A7);
  font-size: 11px; font-weight: 500;
  background: transparent; cursor: pointer; flex-shrink: 0;
  transition: all 0.2s;
  text-decoration: none;
}
.hpf-robot-action-btn:hover {
  border-color: var(--hp-sage-bright, #8FA88F);
  color: var(--hp-sage-pale, #C6D2BE);
}

.hpf-empty-feed {
  padding: 48px 28px;
  text-align: center;
}
.hpf-empty-glyph {
  font-family: 'Instrument Serif', serif;
  font-size: 38px; font-style: italic;
  color: var(--hp-sage-bright, #8FA88F); opacity: 0.4;
  margin-bottom: 10px; line-height: 1;
}
.hpf-empty-title {
  font-family: 'Fraunces', serif;
  font-size: 16px; color: var(--hp-bone-soft, #B5B2A7);
  margin-bottom: 6px;
}
.hpf-empty-title em { font-style: italic; }
.hpf-empty-sub {
  font-family: 'Newsreader', serif;
  font-style: italic; font-size: 13px;
  color: var(--hp-bone-mute, #797772);
}

.hpf-highlights-stack { display: flex; flex-direction: column; gap: 14px; }
.hpf-highlight-card {
  padding: 18px 22px 20px; border-radius: 12px;
  border: 1px solid;
  position: relative; overflow: hidden;
}
.hpf-highlight-best {
  background: linear-gradient(135deg, rgba(136,176,139,.16) 0%, rgba(136,176,139,.04) 100%);
  border-color: rgba(136,176,139,0.2);
}
.hpf-highlight-worst {
  background: linear-gradient(135deg, rgba(198,107,87,.16) 0%, rgba(198,107,87,.04) 100%);
  border-color: rgba(198,107,87,0.2);
}
.hpf-highlight-empty {
  background: var(--hp-bg-2, #161A18);
  border: 1px dashed var(--hp-divider-strong, rgba(232,229,220,.14));
  text-align: center;
  padding: 32px 22px;
}
.hpf-highlight-empty-glyph {
  font-family: 'Instrument Serif', serif;
  font-size: 28px; font-style: italic;
  color: var(--hp-bone-faint, #4D4C48); opacity: 0.6;
  margin: 8px 0;
}
.hpf-highlight-empty-text {
  font-family: 'Newsreader', serif;
  font-style: italic; font-size: 12px;
  color: var(--hp-bone-mute, #797772); line-height: 1.6;
}

.hpf-highlight-label {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
  margin-bottom: 8px;
}
.hpf-highlight-best .hpf-highlight-label  { color: var(--hp-scale, #88B08B); }
.hpf-highlight-worst .hpf-highlight-label { color: var(--hp-kill-light, #D88774); }
.hpf-highlight-empty .hpf-highlight-label { color: var(--hp-bone-mute, #797772); }

.hpf-highlight-name {
  font-family: 'Fraunces', serif;
  font-weight: 400; font-size: 18px;
  margin-bottom: 4px; line-height: 1.2;
  color: var(--hp-bone, #E8E5DC);
}
.hpf-highlight-stats {
  display: flex; align-items: baseline;
  gap: 14px; margin-top: 12px;
}
.hpf-highlight-stat { display: flex; flex-direction: column; }
.hpf-highlight-stat-value {
  font-family: 'Fraunces', serif;
  font-weight: 300; font-size: 22px;
  letter-spacing: -0.02em; line-height: 1;
}
.hpf-highlight-best .hpf-highlight-stat-value  { color: var(--hp-scale, #88B08B); }
.hpf-highlight-worst .hpf-highlight-stat-value { color: var(--hp-kill-light, #D88774); }
.hpf-highlight-stat-label {
  font-family: 'Geist Mono', monospace;
  font-size: 9px; text-transform: uppercase; letter-spacing: 0.14em;
  color: var(--hp-bone-mute, #797772);
  margin-top: 4px;
}
.hpf-network-tag {
  position: absolute; top: 18px; right: 22px;
  font-family: 'Geist Mono', monospace;
  font-size: 9px; text-transform: uppercase; letter-spacing: 0.16em;
  padding: 4px 8px; border-radius: 4px;
  background: rgba(232,229,220,0.06);
  color: var(--hp-bone-soft, #B5B2A7);
}

.hpf-network-list { padding: 8px 22px 18px; }
.hpf-dist-row {
  display: grid;
  grid-template-columns: 110px 1fr 90px 50px;
  align-items: center; gap: 12px;
  padding: 11px 0;
  border-bottom: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  font-size: 13px;
}
.hpf-dist-row:last-child { border-bottom: none; }
.hpf-dist-name { font-weight: 500; color: var(--hp-bone, #E8E5DC); }
.hpf-dist-bar {
  height: 6px; background: var(--hp-bg-elev, #232827);
  border-radius: 3px; overflow: hidden;
}
.hpf-dist-bar-fill { height: 100%; border-radius: 3px; }
.hpf-dist-value {
  font-family: 'Geist Mono', monospace;
  font-weight: 500; text-align: right;
  color: var(--hp-bone-soft, #B5B2A7);
}
.hpf-dist-pct {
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
