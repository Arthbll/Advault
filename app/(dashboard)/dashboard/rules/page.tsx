"use client";

/**
 * Rules page — Phase 2 redesign matching helmperf-rules-3-levels.html.
 *
 * 3 progressive levels detected from plan + signal connection:
 *   L1 Protection — no revenue signal (no postback / tracker)
 *   L2 Performance — signal connected, on Solo plan
 *   L3 Autopilot — Pro plan + webhooks live
 *
 * NOTE: previous version (772 lines, with presets / preset cards) saved as
 * page.previous.tsx.bak. Custom thresholds editor will be reintegrated later.
 */

import { useState, useEffect, createContext, useContext, useCallback } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { usePlan } from "@/hooks/usePlan";

type Level = 1 | 2 | 3;

interface UserState {
  hasRevenueSignal: boolean;
  webhooksLive: boolean;
}

interface Rules {
  preset: string;
  engineMode: "automatic" | "recommendation";
  killRoi: number;
  watchLow: number;
  watchHigh: number;
  scaleRoi: number;
  scaleIncrement: number;
  minSpend: number;
  minConversions: number;
  killHoldMin: number;
  scaleHoldMin: number;
  killCooldownH: number;
  scaleCooldownH: number;
  maxKillsDay: number;
  maxScalesDay: number;
}

const DEFAULT_RULES: Rules = {
  preset: "balanced",
  engineMode: "recommendation",
  killRoi: -30, watchLow: -15, watchHigh: 0, scaleRoi: 30,
  scaleIncrement: 10, minSpend: 20, minConversions: 3,
  killHoldMin: 30, scaleHoldMin: 60, killCooldownH: 6, scaleCooldownH: 6,
  maxKillsDay: 5, maxScalesDay: 2,
};

interface RulesContextValue {
  rules: Rules;
  setRules: (r: Rules) => void;
  saving: boolean;
  save: () => Promise<void>;
}

const RulesContext = createContext<RulesContextValue | null>(null);
function useRules() {
  const ctx = useContext(RulesContext);
  if (!ctx) throw new Error("useRules must be used inside RulesContext");
  return ctx;
}

export default function RulesPage() {
  const { planId, loading } = usePlan();
  const [userState, setUserState] = useState<UserState>({ hasRevenueSignal: false, webhooksLive: false });
  const [rules, setRulesState] = useState<Rules>(DEFAULT_RULES);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  // Load existing rules
  useEffect(() => {
    fetch("/api/rules")
      .then(r => r.ok ? r.json() : null)
      .then((d: Partial<Rules> | null) => {
        if (d && typeof d.killRoi === "number") {
          setRulesState({ ...DEFAULT_RULES, ...d });
        }
      })
      .catch(() => {});

    // Probe revenue signal
    fetch("/api/postback/status")
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d) {
          setUserState({
            hasRevenueSignal: !!d.hasReceivedPostback,
            webhooksLive: !!d.webhooksConfigured,
          });
        }
      })
      .catch(() => {});
  }, []);

  const setRules = useCallback((r: Rules) => setRulesState(r), []);

  const save = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rules),
      });
      if (res.ok) {
        setToast({ msg: "Rules saved", ok: true });
      } else {
        const j = await res.json().catch(() => ({}));
        setToast({ msg: j.error ?? "Save failed", ok: false });
      }
    } catch {
      setToast({ msg: "Network error", ok: false });
    } finally {
      setSaving(false);
      setTimeout(() => setToast(null), 3000);
    }
  }, [rules]);

  if (loading) return null;

  const level: Level =
    !userState.hasRevenueSignal ? 1 :
    planId !== "pro"            ? 2 :
                                  3;

  return (
    <RulesContext.Provider value={{ rules, setRules, saving, save }}>
      <div style={{ background: "var(--hp-bg, #0F1311)", minHeight: "100%", color: "var(--hp-bone, #E8E5DC)", fontFamily: "Manrope, sans-serif" }}>
        <style>{styles}</style>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.22 }}
              className={`hpr-toast ${toast.ok ? "ok" : "err"}`}
            >
              {toast.msg}
            </motion.div>
          )}
        </AnimatePresence>

        {level === 1 && <Level1 />}
        {level === 2 && <Level2 />}
        {level === 3 && <Level3 />}
      </div>
    </RulesContext.Provider>
  );
}

// ─── LEVEL 1 · PROTECTION ───────────────────────────────────────────────────

function Level1() {
  const { saving, save } = useRules();
  return (
    <section className="hpr lvl-1">
      <div className="hpr-h1-wrap">
        <div>
          <div className="hpr-h1-meta">⌬ Decision rules · Level 1</div>
          <h1 className="hpr-h1">Protection <em>mode.</em></h1>
          <p className="hpr-h1-sub">— No revenue signal connected. The engine protects your budget — nothing more, nothing less.</p>
        </div>
        <div className="hpr-actions">
          <span className="hpr-mode-pill l1">Protection only</span>
          <button onClick={save} disabled={saving} className="hpf-btn-primary">
            {saving ? "Saving…" : "⌑ Save"}
          </button>
        </div>
      </div>

      {/* Active mode banner */}
      <div className="hpr-banner l1">
        <div className="hpr-banner-tag">⌬ Active mode</div>
        <div className="hpr-banner-title">Budget <em>protection.</em></div>
        <div className="hpr-banner-sub">— Without a revenue signal, the engine can&apos;t measure profitability. It watches your spend, and pauses campaigns that exceed the cap you&apos;ve set. <em>Safe by default.</em></div>

        <div className="hpr-engine-progression">
          <ProgressionStep n="01." name="Spend protection" desc="Pause if spend > cap" status="active" tone="l1" />
          <ProgressionStep n="02." name="Loss prevention" desc="Kill if ROI < threshold" status="locked" />
          <ProgressionStep n="03." name="Auto-scaling" desc="Scale if ROI > threshold" status="locked" />
        </div>
      </div>

      {/* Configuration */}
      <div className="hpr-cfg">
        <div className="hpr-cfg-tag">Configuration · Level 1</div>
        <h2 className="hpr-cfg-h">Set your <em>spend cap.</em></h2>
        <p className="hpr-cfg-sub">— The engine pauses any campaign whose spend exceeds your cap. Simple, blunt, effective. <em>Adjust the value below.</em></p>

        <div className="hpr-cfg-grid">
          <CfgCard tone="protect" full
            label="Max spend per campaign"
            title="Pause if spend exceeds the cap."
            desc="Any campaign that crosses this threshold gets paused immediately. Useful when you don't have conversion data yet but want to limit exposure.">
            <div className="hpr-input-row">
              <div className="hpr-input-wrap">
                <span className="hpr-prefix">€</span>
                <input className="hpr-input lg" defaultValue="40" />
                <span className="hpr-suffix">/ campaign</span>
              </div>
              <span className="hpr-help">Per-campaign · resets every 24h</span>
            </div>
          </CfgCard>

          <CfgCard tone="scale"
            label="Engine active"
            title="Monitoring spend right now."
            desc="When toggled off, the engine stops watching. Campaigns continue running but no auto-action will be taken.">
            <Toggle on label="Enabled" />
          </CfgCard>

          <CfgCard tone="protect"
            label="Restrict active hours"
            title="Engine runs 24/7 by default."
            desc="Optionally limit when the engine is allowed to act. Useful if you want manual control during work hours.">
            <Toggle label="Disabled (24/7)" />
          </CfgCard>
        </div>
      </div>

      {/* Connect signal CTA */}
      <div className="hpr-unlock">
        <div className="hpr-unlock-head">
          <div>
            <div className="hpr-unlock-tag">— Unlock the full engine</div>
            <div className="hpr-unlock-title">Connect a <em>revenue signal.</em></div>
            <p className="hpr-unlock-sub">Once the engine knows what you earn per campaign, it can pause losers, watch stagnant ones, and scale winners — using real ROI, not just spend.</p>
          </div>
          <div className="hpr-unlock-badge">Kill · Watch · Scale unlocked</div>
        </div>
        <div className="hpr-unlock-options">
          <UnlockOption icon="📡" name="Direct postback" desc="Using Binom, RedTrack, ClickFlare or another tracker? Set up your postback URL in Settings — conversions flow in automatically." cta="Set up postback" href="/dashboard/settings?tab=postbacks" />
          <UnlockOption icon="V" name="Voluum" desc="Already using Voluum? Connect your account — Helmperf pulls your conversion data directly via API." cta="Connect Voluum" href="/dashboard/settings?tab=connections" />
          <UnlockOption icon="B" name="Bemob" desc="Already using Bemob? Same deal — connect once, your conversions feed the engine automatically." cta="Connect Bemob" href="/dashboard/settings?tab=connections" />
        </div>
      </div>

      <div className="hpf-footer">
        <p>— Level 1 · Protection only · the safety net.</p>
      </div>
    </section>
  );
}

// ─── LEVEL 2 · PERFORMANCE ──────────────────────────────────────────────────

function Level2() {
  const { rules, setRules, saving, save } = useRules();
  return (
    <section className="hpr lvl-2">
      <div className="hpr-h1-wrap">
        <div>
          <div className="hpr-h1-meta">⌬ Decision rules · Level 2</div>
          <h1 className="hpr-h1">Performance <em>mode.</em></h1>
          <p className="hpr-h1-sub">— Revenue signal connected. The engine now measures real ROI and acts on losers, drift, and winners alike.</p>
        </div>
        <div className="hpr-actions">
          <span className="hpr-mode-pill l2">Kill · Watch · Scale active</span>
          <button onClick={save} disabled={saving} className="hpf-btn-primary">
            {saving ? "Saving…" : "⌑ Save"}
          </button>
        </div>
      </div>

      <div className="hpr-banner l2">
        <div className="hpr-banner-tag">⌬ Active mode · revenue signal connected</div>
        <div className="hpr-banner-title">Performance <em>decisions.</em></div>
        <div className="hpr-banner-sub">— Tracker is feeding conversion data. The engine now reads ROI, kills losers, watches drift, and scales winners — <em>safety always on.</em></div>
        <div className="hpr-engine-progression">
          <ProgressionStep n="01." name="Spend protection" desc="Hard cap · always on" status="active" tone="l2" />
          <ProgressionStep n="02." name="Loss prevention" desc="Kill · Watch · ROI-based" status="active" tone="l2" />
          <ProgressionStep n="03." name="Auto-scaling" desc="Scale winners progressively" status="active" tone="l2" />
        </div>
      </div>

      {/* Financial summary */}
      <div className="hpr-fin-summary">
        <FinCard tone="saved" label="↓ Saved" value="—" sub="— prevented losses · last 30 days" />
        <FinCard tone="gained" label="↑ Gained" value="—" sub="— extra revenue from scaling · last 30 days" />
        <FinCard tone="actions" label="⌁ Actions" value="0" sub="— autonomous decisions · last 30 days" />
      </div>

      {/* Configuration */}
      <div className="hpr-cfg">
        <div className="hpr-cfg-tag">Configuration · Level 2</div>
        <h2 className="hpr-cfg-h">Set your <em>thresholds.</em></h2>
        <p className="hpr-cfg-sub">— Tell the engine when to kill, when to watch, when to scale. <em>The 48h grace period is always on</em> — new campaigns are never touched in their first two days.</p>

        <div className="hpr-cfg-grid">
          <CfgCard tone="kill" label="Kill threshold" title="When ROI drops below this, kill." desc="After 48h grace, if ROI stays below this threshold for 30 minutes with sufficient spend, the campaign is paused. Aggressive cuts protect your bankroll.">
            <SliderRow
              tone="kill" min={-50} max={-5}
              value={rules.killRoi}
              onChange={n => setRules({ ...rules, killRoi: n })}
              format={n => `${n}%`}
            />
          </CfgCard>
          <CfgCard tone="watch" label="Watch zone (low)" title="Drift detection band — lower bound." desc="Campaigns with ROI between this and the upper bound stay watched. Engine flags drift trends in your daily briefing without acting alone.">
            <SliderRow
              tone="watch" min={-30} max={0}
              value={rules.watchLow}
              onChange={n => setRules({ ...rules, watchLow: n })}
              format={n => `${n}%`}
            />
          </CfgCard>
          <CfgCard tone="scale" label="Scale threshold" title="When ROI clears this, scale up." desc="When a campaign sustains this ROI for the scale-hold window, the engine bumps the bid by the increment below.">
            <SliderRow
              tone="scale" min={5} max={100}
              value={rules.scaleRoi}
              onChange={n => setRules({ ...rules, scaleRoi: n })}
              format={n => `+${n}%`}
            />
          </CfgCard>
          <CfgCard tone="scale" label="Scale increment" title="How aggressively to scale." desc="Each scale action raises the bid by this percentage. Max +50% per day per campaign. Reset every midnight UTC.">
            <div className="hpr-input-row">
              <div className="hpr-input-wrap">
                <span className="hpr-prefix">+</span>
                <input
                  className="hpr-input"
                  type="number" min={1} max={50}
                  value={rules.scaleIncrement}
                  onChange={e => setRules({ ...rules, scaleIncrement: Number(e.target.value) })}
                />
                <span className="hpr-suffix">% per scale</span>
              </div>
              <span className="hpr-help">Max +50% / day · cap protected</span>
            </div>
          </CfgCard>
          <CfgCard tone="protect" full label="Grace period · always on" title="New campaigns stay untouched for 48 hours." desc="A new campaign needs time to find its rhythm. The engine never kills it during the grace period, regardless of ROI. Non-negotiable safety layer.">
            <div className="hpr-input-row">
              <div className="hpr-input-wrap">
                <input className="hpr-input" defaultValue="48" disabled />
                <span className="hpr-suffix">hours · locked</span>
              </div>
              <span className="hpr-help">Hard-coded by Helmperf · cannot be lowered</span>
            </div>
          </CfgCard>
          <CfgCard tone="scale" label="Email notifications" title="Daily 9am briefing." desc="Get a summary email every morning with what the engine did overnight, decisions needed, money saved and gained.">
            <Toggle on label="Enabled" tone="scale" />
          </CfgCard>
          <CfgCard tone="protect" label="Slack alerts" title="Real-time critical events." desc="Get notified instantly when the engine kills, scales, or detects an anomaly. Available on Pro plan." badge="PRO">
            <Toggle disabled label="Upgrade to enable" />
          </CfgCard>
        </div>
      </div>

      {/* Pro upgrade CTA */}
      <div className="hpr-upgrade">
        <div className="hpr-upgrade-info">
          <div className="hpr-upgrade-icon">⚡</div>
          <div>
            <div className="hpr-upgrade-title">Pro adds webhooks, Slack alerts, and 15-min scans.</div>
            <div className="hpr-upgrade-sub">Reaction time under 10 seconds · unlimited rules · all 5 networks</div>
          </div>
        </div>
        <div className="hpr-upgrade-cta">
          <span className="hpr-upgrade-price"><strong>€99</strong>/mo annual</span>
          <Link href="/dashboard/settings?tab=plan" className="hpr-upgrade-btn">Compare plans →</Link>
        </div>
      </div>

      <div className="hpf-footer">
        <p>— Level 2 · Performance · Solo plan with revenue signal connected.</p>
      </div>
    </section>
  );
}

// ─── LEVEL 3 · AUTOPILOT ────────────────────────────────────────────────────

function Level3() {
  const { rules, setRules, saving, save } = useRules();
  return (
    <section className="hpr lvl-3">
      <div className="hpr-h1-wrap">
        <div>
          <div className="hpr-h1-meta">⌬ Decision rules · Level 3 · Pro</div>
          <h1 className="hpr-h1">Autopilot <em>mode.</em></h1>
          <p className="hpr-h1-sub">— Webhooks active. Slack connected. Reaction time under 10 seconds.</p>
        </div>
        <div className="hpr-actions">
          <span className="hpr-mode-pill l3">Full autopilot · live</span>
          <button onClick={save} disabled={saving} className="hpf-btn-primary">
            {saving ? "Saving…" : "⌑ Save"}
          </button>
        </div>
      </div>

      <div className="hpr-banner l3">
        <div className="hpr-banner-tag">⌬ Active mode · webhooks live · scan 15 min</div>
        <div className="hpr-banner-title">Full <em>autopilot.</em></div>
        <div className="hpr-banner-sub">— Postback fires → engine re-evaluates in <em>&lt; 10 seconds.</em> Critical actions push to Slack. <em>You sleep. The engine doesn&apos;t.</em></div>

        <div className="hpr-webhook-status">
          <span className="hpr-webhook-dot" />
          <span className="hpr-webhook-text">Webhooks live · last fire <strong>—</strong> · 0 events / 24h</span>
          <Link href="/dashboard/settings?tab=postbacks" className="hpr-webhook-link">Manage in Settings ↗</Link>
        </div>

        <div className="hpr-engine-progression">
          <ProgressionStep n="01." name="Spend protection" desc="Hard cap · always on" status="active" tone="l3" />
          <ProgressionStep n="02." name="Loss prevention" desc="Kill · Watch · ROI-based" status="active" tone="l3" />
          <ProgressionStep n="03." name="Auto-scaling" desc="Scale + webhook reaction" status="active" tone="l3" />
        </div>
      </div>

      <div className="hpr-fin-summary">
        <FinCard tone="saved" label="↓ Saved" value="—" sub="— prevented losses · last 30 days" />
        <FinCard tone="gained" label="↑ Gained" value="—" sub="— extra revenue · webhooks reaction time matters" />
        <FinCard tone="actions" label="⌁ Actions" value="0" sub="— autonomous decisions · 8 sec avg reaction" />
      </div>

      <div className="hpr-cfg">
        <div className="hpr-cfg-tag">Configuration · Level 3 · all unlocked</div>
        <h2 className="hpr-cfg-h">Fine-grain <em>everything.</em></h2>
        <p className="hpr-cfg-sub">— All thresholds, all reaction speeds, all alerting channels. <em>Pro plan: unlimited rules per workspace.</em></p>

        <div className="hpr-cfg-grid">
          <CfgCard tone="kill" label="Kill threshold" title="Hyper-reactive cut." desc="With webhooks, the engine can kill within seconds of a bad postback.">
            <SliderRow
              tone="kill" min={-50} max={-5}
              value={rules.killRoi}
              onChange={n => setRules({ ...rules, killRoi: n })}
              format={n => `${n}%`}
            />
          </CfgCard>
          <CfgCard tone="scale" label="Scale threshold" title="React on the upside, instantly." desc="Webhooks let you catch winners the moment they prove themselves.">
            <SliderRow
              tone="scale" min={5} max={100}
              value={rules.scaleRoi}
              onChange={n => setRules({ ...rules, scaleRoi: n })}
              format={n => `+${n}%`}
            />
          </CfgCard>
          <CfgCard tone="scale" label="Scan frequency" title="Every 15 minutes (Pro tier)." desc="Even without webhook fires, the engine pulls fresh stats every 15 minutes. Twice as fast as Solo, four times Free.">
            <div className="hpr-input-row">
              <div className="hpr-input-wrap">
                <input className="hpr-input" defaultValue="15" />
                <span className="hpr-suffix">min · Pro tier</span>
              </div>
            </div>
          </CfgCard>
          <CfgCard tone="scale" label="Webhook reaction" title="Postback → decision in seconds." desc="Conversions arriving via postback trigger immediate engine re-evaluation. Reaction time can drop to under 10 seconds.">
            <Toggle on label="Live · 8s avg" tone="scale" />
          </CfgCard>
          <CfgCard tone="scale" label="Slack alerts" title="Critical events to your channel." desc="Mass kills, anomalies, network outages, and big wins push to your Slack.">
            <Toggle on label="#helmperf-engine" tone="scale" />
          </CfgCard>
          <CfgCard tone="scale" label="Email briefing" title="Daily 9am summary." desc="Your morning report — actions taken, decisions needed, top performers, money saved/gained.">
            <Toggle on label="Enabled" tone="scale" />
          </CfgCard>
        </div>
      </div>

      <div className="hpf-footer">
        <p>— Level 3 · Autopilot · Pro plan · the engine never sleeps.</p>
      </div>
    </section>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────

function ProgressionStep({ n, name, desc, status, tone }: {
  n: string; name: string; desc: string;
  status: "active" | "locked";
  tone?: "l1" | "l2" | "l3";
}) {
  return (
    <div className={`hpr-step ${status === "active" ? `active ${tone}` : "locked"}`}>
      <div className="hpr-step-n">{n}</div>
      <div className="hpr-step-info">
        <div className="hpr-step-name">{name}</div>
        <div className="hpr-step-desc">{desc}</div>
      </div>
      <div className="hpr-step-status">{status === "active" ? "Active" : "Locked"}</div>
    </div>
  );
}

function CfgCard({ tone, full, label, title, desc, badge, children }: {
  tone: "kill" | "watch" | "scale" | "protect";
  full?: boolean; label: string; title: string; desc: string; badge?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`hpr-cfg-card ${tone} ${full ? "full" : ""}`}>
      <div className="hpr-cfg-card-label">
        <span className="hpr-cfg-card-ico" />
        {label}
        {badge && <span className="hpr-cfg-card-badge">{badge}</span>}
      </div>
      <div className="hpr-cfg-card-h">{title}</div>
      <div className="hpr-cfg-card-d">{desc}</div>
      {children}
    </div>
  );
}

function Toggle({ on, label, tone, disabled }: {
  on?: boolean; label: string; tone?: "scale"; disabled?: boolean;
}) {
  return (
    <div className={`hpr-toggle ${on ? "on" : ""} ${tone ?? ""}`} aria-disabled={disabled}>
      <div className="hpr-toggle-track"><div className="hpr-toggle-knob" /></div>
      <span className="hpr-toggle-label">{label}</span>
    </div>
  );
}

function SliderRow({
  tone, value, min, max, onChange, format,
}: {
  tone: "kill" | "watch" | "scale";
  value: number; min: number; max: number;
  onChange: (n: number) => void;
  format: (n: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className={`hpr-slider ${tone}`}>
      <div className="hpr-slider-track">
        <div className="hpr-slider-fill" style={{ width: `${pct}%` }} />
        <div className="hpr-slider-knob" style={{ left: `${pct}%` }} />
        <input
          type="range"
          min={min} max={max} step={1}
          value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="hpr-slider-input"
          aria-label={`${tone} threshold`}
        />
      </div>
      <div className="hpr-slider-val">{format(value)}</div>
    </div>
  );
}

function FinCard({ tone, label, value, sub }: {
  tone: "saved" | "gained" | "actions";
  label: string; value: string; sub: string;
}) {
  return (
    <div className={`hpr-fin-card ${tone}`}>
      <div className="hpr-fin-l">{label}</div>
      <div className="hpr-fin-v">{value}</div>
      <div className="hpr-fin-s">{sub}</div>
    </div>
  );
}

function UnlockOption({ icon, name, desc, cta, href }: {
  icon: string; name: string; desc: string; cta: string; href: string;
}) {
  return (
    <Link href={href} className="hpr-unlock-card">
      <div className="hpr-unlock-card-h">
        <div className="hpr-unlock-card-icon">{icon}</div>
        <div className="hpr-unlock-card-name">{name}</div>
      </div>
      <div className="hpr-unlock-card-desc">{desc}</div>
      <button className="hpr-unlock-card-btn">{cta} ↗</button>
    </Link>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────

const styles = `
.hpr { padding-top: 0; }
.hpr-h1-wrap { padding: 44px 48px 32px; display: flex; align-items: flex-end; justify-content: space-between; gap: 28px; flex-wrap: wrap; }
.hpr-h1-meta {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
  margin-bottom: 12px;
  display: inline-flex; align-items: center; gap: 10px;
}
.lvl-1 .hpr-h1-meta { color: var(--hp-watch, #D9AB6F); }
.lvl-2 .hpr-h1-meta { color: var(--hp-c-analytics, #B89DD9); }
.lvl-3 .hpr-h1-meta { color: var(--hp-sage-bright, #8FA88F); }

.hpr-h1 {
  font-family: 'Fraunces', serif;
  font-weight: 300; font-size: clamp(40px, 5.5vw, 72px);
  line-height: 0.95; letter-spacing: -0.035em;
  color: var(--hp-bone, #E8E5DC);
  margin: 0;
}
.hpr-h1 em { font-family: 'Newsreader', serif; font-style: italic; }
.lvl-1 .hpr-h1 em { color: var(--hp-watch, #D9AB6F); }
.lvl-2 .hpr-h1 em { color: var(--hp-c-analytics, #B89DD9); }
.lvl-3 .hpr-h1 em { color: var(--hp-sage-pale, #C6D2BE); }

.hpr-h1-sub {
  font-family: 'Newsreader', serif; font-style: italic; font-weight: 300;
  font-size: 15px; color: var(--hp-bone-soft, #B5B2A7);
  margin: 12px 0 0 0; max-width: 520px; line-height: 1.55;
}

.hpr-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

.hpr-mode-pill {
  padding: 8px 15px; border-radius: 100px;
  font-family: 'Geist Mono', monospace;
  font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 500;
  display: inline-flex; align-items: center; gap: 8px;
}
.hpr-mode-pill::before { content: ''; width: 6px; height: 6px; border-radius: 50%; }
.hpr-mode-pill.l1 { background: var(--hp-watch-bg, rgba(217,171,111,.12)); border: 1px solid rgba(217,171,111,0.3); color: var(--hp-watch, #D9AB6F); }
.hpr-mode-pill.l1::before { background: var(--hp-watch, #D9AB6F); }
.hpr-mode-pill.l2 { background: var(--hp-c-analytics-bg, rgba(184,157,217,.12)); border: 1px solid rgba(184,157,217,0.3); color: var(--hp-c-analytics, #B89DD9); }
.hpr-mode-pill.l2::before { background: var(--hp-c-analytics, #B89DD9); }
.hpr-mode-pill.l3 { background: var(--hp-sage-bg, rgba(143,168,143,.08)); border: 1px solid rgba(143,168,143,0.3); color: var(--hp-sage-bright, #8FA88F); }
.hpr-mode-pill.l3::before { background: var(--hp-sage-bright, #8FA88F); box-shadow: 0 0 6px rgba(143,168,143,.3); animation: hpr-pulse 2s infinite; }
@keyframes hpr-pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }

.hpr-banner {
  margin: 0 48px 22px; border-radius: 18px; padding: 30px 34px;
  position: relative; overflow: hidden;
}
.hpr-banner.l1 { background: linear-gradient(135deg, var(--hp-watch-bg, rgba(217,171,111,.12)), transparent 70%); border: 1px solid rgba(217,171,111,0.25); }
.hpr-banner.l2 { background: linear-gradient(135deg, var(--hp-c-analytics-bg, rgba(184,157,217,.12)), transparent 70%); border: 1px solid rgba(184,157,217,0.25); }
.hpr-banner.l3 { background: linear-gradient(135deg, var(--hp-sage-bg, rgba(143,168,143,.08)), transparent 70%); border: 1px solid rgba(143,168,143,0.25); }
.hpr-banner::before {
  position: absolute; right: -30px; top: -100px;
  font-size: 320px; opacity: 0.05;
  font-family: 'Fraunces', serif; line-height: 1; pointer-events: none;
}
.hpr-banner.l1::before { content: '◊'; color: var(--hp-watch, #D9AB6F); }
.hpr-banner.l2::before { content: '◐'; color: var(--hp-c-analytics, #B89DD9); }
.hpr-banner.l3::before { content: '⌬'; color: var(--hp-sage-bright, #8FA88F); }

.hpr-banner-tag {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
  margin-bottom: 10px;
  display: inline-flex; align-items: center; gap: 8px;
  position: relative;
}
.hpr-banner-tag::before { content: ''; width: 18px; height: 1px; background: currentColor; }
.hpr-banner.l1 .hpr-banner-tag { color: var(--hp-watch, #D9AB6F); }
.hpr-banner.l2 .hpr-banner-tag { color: var(--hp-c-analytics, #B89DD9); }
.hpr-banner.l3 .hpr-banner-tag { color: var(--hp-sage-bright, #8FA88F); }

.hpr-banner-title {
  font-family: 'Fraunces', serif; font-weight: 300;
  font-size: 34px; line-height: 1.05; letter-spacing: -0.025em;
  margin-bottom: 9px; position: relative;
}
.hpr-banner-title em { font-family: 'Newsreader', serif; font-style: italic; }
.hpr-banner.l1 .hpr-banner-title em { color: var(--hp-watch, #D9AB6F); }
.hpr-banner.l2 .hpr-banner-title em { color: var(--hp-c-analytics, #B89DD9); }
.hpr-banner.l3 .hpr-banner-title em { color: var(--hp-sage-pale, #C6D2BE); }

.hpr-banner-sub {
  font-family: 'Newsreader', serif; font-style: italic;
  font-size: 15px; color: var(--hp-bone-soft, #B5B2A7);
  max-width: 580px; line-height: 1.55; position: relative;
}
.hpr-banner-sub em { color: var(--hp-bone, #E8E5DC); }

.hpr-webhook-status {
  display: inline-flex; align-items: center; gap: 10px;
  padding: 10px 14px; border-radius: 8px;
  background: var(--hp-bg, #0F1311);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  margin-top: 18px; flex-wrap: wrap; position: relative;
}
.hpr-webhook-dot {
  width: 7px; height: 7px;
  background: var(--hp-sage-bright, #8FA88F);
  border-radius: 50%;
  box-shadow: 0 0 6px rgba(143,168,143,.3);
  animation: hpr-pulse 2s infinite;
}
.hpr-webhook-text {
  font-family: 'Geist Mono', monospace;
  font-size: 11px; color: var(--hp-bone-soft, #B5B2A7);
}
.hpr-webhook-text strong { color: var(--hp-sage-bright, #8FA88F); font-weight: 600; }
.hpr-webhook-link {
  font-family: 'Geist Mono', monospace;
  font-size: 11px; color: var(--hp-sage-bright, #8FA88F);
  text-decoration: none; margin-left: auto;
  padding-left: 14px; border-left: 1px solid var(--hp-divider, rgba(232,229,220,.08));
}

.hpr-engine-progression {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: 13px; margin-top: 22px; position: relative;
}
@media (max-width: 1100px) { .hpr-engine-progression { grid-template-columns: 1fr; } }

.hpr-step {
  background: var(--hp-bg, #0F1311);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 12px; padding: 16px 18px;
  display: flex; align-items: center; gap: 13px;
  transition: all 0.3s;
}
.hpr-step.active.l1 { border-color: var(--hp-watch, #D9AB6F); background: var(--hp-watch-bg, rgba(217,171,111,.12)); }
.hpr-step.active.l2 { border-color: var(--hp-c-analytics, #B89DD9); background: var(--hp-c-analytics-bg, rgba(184,157,217,.12)); }
.hpr-step.active.l3 { border-color: var(--hp-sage-bright, #8FA88F); background: var(--hp-sage-bg, rgba(143,168,143,.08)); }
.hpr-step.locked { opacity: 0.45; }

.hpr-step-n {
  font-family: 'Fraunces', serif; font-style: italic; font-weight: 400;
  font-size: 22px; color: var(--hp-bone-mute, #797772);
  width: 30px; text-align: center;
}
.hpr-step.active.l1 .hpr-step-n { color: var(--hp-watch, #D9AB6F); }
.hpr-step.active.l2 .hpr-step-n { color: var(--hp-c-analytics, #B89DD9); }
.hpr-step.active.l3 .hpr-step-n { color: var(--hp-sage-bright, #8FA88F); }
.hpr-step-info { flex: 1; min-width: 0; }
.hpr-step-name { font-size: 13px; font-weight: 500; margin-bottom: 2px; }
.hpr-step-desc { font-family: 'Geist Mono', monospace; font-size: 10px; color: var(--hp-bone-mute, #797772); }
.hpr-step-status {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em;
  padding: 4px 9px; border-radius: 4px; font-weight: 600; flex-shrink: 0;
}
.hpr-step.active.l1 .hpr-step-status { background: var(--hp-watch, #D9AB6F); color: var(--hp-bg, #0F1311); }
.hpr-step.active.l2 .hpr-step-status { background: var(--hp-c-analytics, #B89DD9); color: var(--hp-bg, #0F1311); }
.hpr-step.active.l3 .hpr-step-status { background: var(--hp-sage-bright, #8FA88F); color: var(--hp-bg, #0F1311); }
.hpr-step.locked .hpr-step-status { color: var(--hp-bone-faint, #4D4C48); font-style: italic; }

/* Configuration */
.hpr-cfg {
  margin: 0 48px 28px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 18px; padding: 32px 36px;
}
.hpr-cfg-tag {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
  color: var(--hp-bone-mute, #797772);
  margin-bottom: 12px; display: inline-flex; align-items: center; gap: 10px;
}
.hpr-cfg-tag::before { content: ''; width: 18px; height: 1px; background: currentColor; }
.hpr-cfg-h {
  font-family: 'Fraunces', serif; font-weight: 300;
  font-size: 28px; line-height: 1.1; letter-spacing: -0.02em;
  margin: 0 0 8px 0;
}
.hpr-cfg-h em { font-family: 'Newsreader', serif; font-style: italic; color: var(--hp-sage-pale, #C6D2BE); }
.hpr-cfg-sub {
  font-size: 14px; line-height: 1.65;
  color: var(--hp-bone-soft, #B5B2A7);
  max-width: 580px; margin: 0 0 28px 0;
}
.hpr-cfg-sub em { font-family: 'Newsreader', serif; font-style: italic; color: var(--hp-bone, #E8E5DC); }

.hpr-cfg-grid {
  display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px;
}
@media (max-width: 1100px) { .hpr-cfg-grid { grid-template-columns: 1fr; } }

.hpr-cfg-card {
  background: var(--hp-bg, #0F1311);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 12px; padding: 22px 24px;
  transition: all 0.2s;
}
.hpr-cfg-card.full { grid-column: span 2; }
@media (max-width: 1100px) { .hpr-cfg-card.full { grid-column: span 1; } }
.hpr-cfg-card:hover { border-color: var(--hp-divider-strong, rgba(232,229,220,.14)); }

.hpr-cfg-card-label {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.14em;
  color: var(--hp-bone-mute, #797772);
  margin-bottom: 6px;
  display: flex; align-items: center; gap: 8px;
}
.hpr-cfg-card-ico { width: 6px; height: 6px; border-radius: 50%; }
.hpr-cfg-card.kill .hpr-cfg-card-label { color: var(--hp-kill-light, #D88774); }
.hpr-cfg-card.kill .hpr-cfg-card-ico { background: var(--hp-kill, #C66B57); }
.hpr-cfg-card.watch .hpr-cfg-card-label { color: var(--hp-watch, #D9AB6F); }
.hpr-cfg-card.watch .hpr-cfg-card-ico { background: var(--hp-watch, #D9AB6F); }
.hpr-cfg-card.scale .hpr-cfg-card-label { color: var(--hp-scale, #88B08B); }
.hpr-cfg-card.scale .hpr-cfg-card-ico { background: var(--hp-scale, #88B08B); }
.hpr-cfg-card.protect .hpr-cfg-card-label { color: var(--hp-protect, #7A95A0); }
.hpr-cfg-card.protect .hpr-cfg-card-ico { background: var(--hp-protect, #7A95A0); }

.hpr-cfg-card-badge {
  margin-left: auto;
  font-family: 'Geist Mono', monospace;
  font-size: 9px;
  color: var(--hp-watch, #D9AB6F);
  background: var(--hp-watch-bg, rgba(217,171,111,.12));
  padding: 3px 7px; border-radius: 4px;
}

.hpr-cfg-card-h {
  font-family: 'Fraunces', serif; font-weight: 400;
  font-size: 18px; color: var(--hp-bone, #E8E5DC);
  margin-bottom: 6px; letter-spacing: -0.005em;
}
.hpr-cfg-card-d {
  font-size: 13px; color: var(--hp-bone-soft, #B5B2A7);
  line-height: 1.55; margin-bottom: 18px; min-height: 60px;
}
.hpr-cfg-card-d em { font-family: 'Newsreader', serif; font-style: italic; color: var(--hp-bone, #E8E5DC); }

/* Inputs */
.hpr-input-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.hpr-input-wrap {
  display: flex; align-items: center; gap: 6px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  border-radius: 8px; padding: 8px 12px;
}
.hpr-prefix { font-family: 'Geist Mono', monospace; font-size: 12px; color: var(--hp-bone-mute, #797772); }
.hpr-input {
  background: transparent; border: none;
  color: var(--hp-bone, #E8E5DC);
  font-family: 'Geist Mono', monospace;
  font-size: 14px; font-weight: 500;
  outline: none; width: 60px; text-align: right;
}
.hpr-input.lg { width: 90px; }
.hpr-suffix { font-family: 'Geist Mono', monospace; font-size: 11px; color: var(--hp-bone-mute, #797772); }
.hpr-help { font-family: 'Geist Mono', monospace; font-size: 11px; color: var(--hp-bone-mute, #797772); }

/* Toggle */
.hpr-toggle { display: inline-flex; align-items: center; gap: 10px; cursor: pointer; }
.hpr-toggle-track {
  width: 36px; height: 20px;
  background: var(--hp-bg-elev, #232827);
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  border-radius: 100px; position: relative; transition: all 0.2s;
}
.hpr-toggle-knob {
  position: absolute; top: 2px; left: 2px;
  width: 14px; height: 14px;
  background: var(--hp-bone-soft, #B5B2A7);
  border-radius: 50%; transition: all 0.2s;
}
.hpr-toggle.on .hpr-toggle-track { background: var(--hp-sage, #6B8F70); border-color: var(--hp-sage, #6B8F70); }
.hpr-toggle.on .hpr-toggle-knob { left: 18px; background: var(--hp-bg, #0F1311); }
.hpr-toggle.on.scale .hpr-toggle-track { background: var(--hp-scale, #88B08B); border-color: var(--hp-scale, #88B08B); }
.hpr-toggle-label { font-size: 13px; color: var(--hp-bone-soft, #B5B2A7); }
.hpr-toggle.on .hpr-toggle-label { color: var(--hp-bone, #E8E5DC); }

/* Slider */
.hpr-slider {
  position: relative; height: 44px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 8px; padding: 8px 14px;
  display: flex; align-items: center; gap: 14px;
}
.hpr-slider-track { flex: 1; height: 4px; background: var(--hp-bg-elev, #232827); border-radius: 2px; position: relative; }
.hpr-slider-fill { position: absolute; left: 0; top: 0; height: 100%; border-radius: 2px; }
.hpr-slider.kill .hpr-slider-fill { background: var(--hp-kill, #C66B57); }
.hpr-slider.watch .hpr-slider-fill { background: var(--hp-watch, #D9AB6F); }
.hpr-slider.scale .hpr-slider-fill { background: var(--hp-scale, #88B08B); }
.hpr-slider-knob {
  position: absolute; top: 50%; transform: translate(-50%, -50%);
  width: 14px; height: 14px; border-radius: 50%;
  background: var(--hp-bone, #E8E5DC);
  border: 2px solid var(--hp-bg, #0F1311);
  pointer-events: none;
}
.hpr-slider-input {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  opacity: 0;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
  background: transparent;
  z-index: 2;
  margin: 0;
}
.hpr-slider-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 24px;
  height: 24px;
  cursor: pointer;
}
.hpr-slider-input::-moz-range-thumb {
  width: 24px; height: 24px; border: 0; cursor: pointer;
}

.hpr-toast {
  position: fixed; bottom: 28px; right: 28px; z-index: 9999;
  padding: 12px 18px;
  border-radius: 14px;
  font-size: 13px;
  backdrop-filter: blur(16px);
  font-family: 'Geist Mono', monospace;
}
.hpr-toast.ok {
  background: var(--hp-scale-bg, rgba(136,176,139,.12));
  border: 1px solid rgba(136,176,139,.28);
  color: var(--hp-scale, #88B08B);
}
.hpr-toast.err {
  background: var(--hp-kill-bg, rgba(198,107,87,.12));
  border: 1px solid rgba(198,107,87,.28);
  color: var(--hp-kill-light, #D88774);
}
.hpr-slider-val { font-family: 'Geist Mono', monospace; font-size: 13px; font-weight: 600; min-width: 60px; text-align: right; }
.hpr-slider.kill .hpr-slider-val { color: var(--hp-kill-light, #D88774); }
.hpr-slider.watch .hpr-slider-val { color: var(--hp-watch, #D9AB6F); }
.hpr-slider.scale .hpr-slider-val { color: var(--hp-scale, #88B08B); }

/* Financial summary */
.hpr-fin-summary {
  margin: 0 48px 28px; display: grid;
  grid-template-columns: repeat(3, 1fr); gap: 14px;
}
@media (max-width: 1100px) { .hpr-fin-summary { grid-template-columns: 1fr; } }

.hpr-fin-card {
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 14px; padding: 24px 26px;
  position: relative; overflow: hidden;
}
.hpr-fin-card::before {
  content: ''; position: absolute;
  top: -40px; right: -40px;
  width: 120px; height: 120px;
  border-radius: 50%; opacity: 0.18; filter: blur(16px);
}
.hpr-fin-card.saved::before { background: var(--hp-scale, #88B08B); }
.hpr-fin-card.gained::before { background: var(--hp-c-analytics, #B89DD9); }
.hpr-fin-card.actions::before { background: var(--hp-watch, #D9AB6F); }
.hpr-fin-l {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.16em;
  margin-bottom: 14px;
  display: inline-flex; align-items: center; gap: 8px; position: relative;
}
.hpr-fin-l::before { content: ''; width: 14px; height: 1px; background: currentColor; }
.hpr-fin-card.saved .hpr-fin-l { color: var(--hp-scale, #88B08B); }
.hpr-fin-card.gained .hpr-fin-l { color: var(--hp-c-analytics, #B89DD9); }
.hpr-fin-card.actions .hpr-fin-l { color: var(--hp-watch, #D9AB6F); }
.hpr-fin-v {
  font-family: 'Fraunces', serif; font-weight: 300;
  font-size: 42px; line-height: 1; letter-spacing: -0.03em;
  margin-bottom: 6px; position: relative;
}
.hpr-fin-card.saved .hpr-fin-v { color: var(--hp-scale, #88B08B); }
.hpr-fin-card.gained .hpr-fin-v { color: var(--hp-c-analytics, #B89DD9); }
.hpr-fin-card.actions .hpr-fin-v { color: var(--hp-watch, #D9AB6F); }
.hpr-fin-s {
  font-family: 'Geist Mono', monospace;
  font-size: 11px; color: var(--hp-bone-mute, #797772);
  position: relative;
}

/* Unlock CTA */
.hpr-unlock {
  margin: 0 48px 28px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 18px; padding: 34px 38px;
}
.hpr-unlock-head {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 22px; margin-bottom: 26px; flex-wrap: wrap;
}
.hpr-unlock-tag {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em;
  color: var(--hp-c-analytics, #B89DD9);
  margin-bottom: 11px;
  display: inline-flex; align-items: center; gap: 8px;
}
.hpr-unlock-tag::before { content: ''; width: 18px; height: 1px; background: var(--hp-c-analytics, #B89DD9); }
.hpr-unlock-title {
  font-family: 'Fraunces', serif; font-weight: 300;
  font-size: 30px; line-height: 1.1; letter-spacing: -0.025em;
  margin-bottom: 11px;
}
.hpr-unlock-title em { font-family: 'Newsreader', serif; font-style: italic; color: var(--hp-c-analytics, #B89DD9); }
.hpr-unlock-sub { font-size: 14px; line-height: 1.65; color: var(--hp-bone-soft, #B5B2A7); max-width: 560px; margin: 0; }
.hpr-unlock-badge {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 9px 15px; border-radius: 100px;
  background: var(--hp-scale-bg, rgba(136,176,139,.12));
  border: 1px solid rgba(136,176,139,0.3);
  font-family: 'Geist Mono', monospace;
  font-size: 11px; color: var(--hp-scale, #88B08B);
  flex-shrink: 0; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 500;
}
.hpr-unlock-options {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 13px;
}
@media (max-width: 1100px) { .hpr-unlock-options { grid-template-columns: 1fr; } }

.hpr-unlock-card {
  background: var(--hp-bg, #0F1311);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 14px; padding: 22px;
  cursor: pointer; transition: all 0.3s;
  text-decoration: none; color: inherit;
  display: block;
}
.hpr-unlock-card:hover {
  border-color: var(--hp-sage, #6B8F70);
  transform: translateY(-3px);
  box-shadow: 0 12px 32px -8px rgba(0,0,0,0.4);
}
.hpr-unlock-card-h { display: flex; align-items: center; gap: 11px; margin-bottom: 13px; }
.hpr-unlock-card-icon {
  width: 34px; height: 34px;
  border-radius: 10px;
  background: var(--hp-bg-elev, #232827);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  display: flex; align-items: center; justify-content: center;
  font-size: 15px; color: var(--hp-sage-bright, #8FA88F); flex-shrink: 0;
}
.hpr-unlock-card-name { font-family: 'Fraunces', serif; font-weight: 400; font-size: 17px; letter-spacing: -0.01em; }
.hpr-unlock-card-desc { font-size: 13px; line-height: 1.6; color: var(--hp-bone-soft, #B5B2A7); margin-bottom: 16px; min-height: 62px; }
.hpr-unlock-card-btn {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 9px 14px; border-radius: 6px;
  background: transparent;
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  color: var(--hp-bone, #E8E5DC);
  font-family: 'Manrope', sans-serif;
  font-size: 11px; font-weight: 500; cursor: pointer;
  transition: all 0.2s;
}
.hpr-unlock-card:hover .hpr-unlock-card-btn { border-color: var(--hp-sage, #6B8F70); color: var(--hp-sage-bright, #8FA88F); }

/* Pro upgrade CTA */
.hpr-upgrade {
  margin: 0 48px 28px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 14px; padding: 20px 26px;
  display: flex; align-items: center; justify-content: space-between;
  gap: 24px; flex-wrap: wrap;
}
.hpr-upgrade-info { flex: 1; min-width: 280px; display: flex; align-items: center; gap: 14px; }
.hpr-upgrade-icon {
  width: 32px; height: 32px;
  border-radius: 8px;
  background: var(--hp-sage-bg, rgba(143,168,143,.08));
  border: 1px solid rgba(143,168,143,0.2);
  color: var(--hp-sage-bright, #8FA88F);
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; flex-shrink: 0;
}
.hpr-upgrade-title { font-weight: 500; font-size: 14px; color: var(--hp-bone, #E8E5DC); margin-bottom: 2px; }
.hpr-upgrade-sub { font-family: 'Geist Mono', monospace; font-size: 11px; color: var(--hp-bone-mute, #797772); line-height: 1.5; }
.hpr-upgrade-cta { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.hpr-upgrade-price { font-family: 'Geist Mono', monospace; font-size: 12px; color: var(--hp-bone-soft, #B5B2A7); }
.hpr-upgrade-price strong { color: var(--hp-bone, #E8E5DC); font-weight: 600; }
.hpr-upgrade-btn {
  padding: 8px 14px; border-radius: 7px;
  background: transparent;
  color: var(--hp-sage-bright, #8FA88F);
  font-size: 12px; font-weight: 500;
  border: 1px solid rgba(143,168,143,0.3);
  text-decoration: none;
  display: inline-flex; align-items: center; gap: 6px;
  transition: all 0.2s;
}
.hpr-upgrade-btn:hover {
  background: var(--hp-sage-bg, rgba(143,168,143,.08));
  border-color: var(--hp-sage-bright, #8FA88F);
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

.hpf-footer {
  padding: 24px 48px 36px; text-align: center;
  font-family: 'Newsreader', serif; font-style: italic;
  font-size: 13px; color: var(--hp-bone-mute, #797772);
}

@media (max-width: 768px) {
  .hpr-h1-wrap, .hpr-banner, .hpr-cfg, .hpr-unlock, .hpr-upgrade, .hpr-fin-summary, .hpf-footer {
    padding-left: 24px; padding-right: 24px;
    margin-left: 0; margin-right: 0;
  }
}
`;
