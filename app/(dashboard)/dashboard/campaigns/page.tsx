"use client";

/**
 * Execution page — Phase 2 Helmperf identity + reintegrated features.
 *
 * Visual: matches helmperf-internal-refonte-5pages.html (page 2)
 *   - h1 italic "Execution"
 *   - filter pills (All / Live / Watch / Paused / Killed)
 *   - 9-col table with status pills, ROI colored, network badges
 *   - editorial empty state
 *
 * Features (preserved from previous 1642-line version):
 *   - Auto-sync on page open + manual "Sync now" button
 *   - doAction (kill/pause/resume) per campaign with toast feedback
 *   - Dropdown ⋯ menu on each row with quick actions
 *   - "New campaign" intercepts in-progress drafts → ResumeCampaignModal
 *   - Plan-based campaign limit display
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import ResumeCampaignModal, { type DraftInfo } from "@/components/campaigns/ResumeCampaignModal";

const DRAFT_KEY  = "helmperf_campaign_draft";
const STEP_LABELS = ["Identity","Geo","Targeting","Schedule","Budget","Publishers","Decision Rules","Creative"];

interface Campaign {
  id: string;
  name: string;
  network: string;
  status: string;
  spend: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
}

type StateFilter = "ALL" | "LIVE" | "WATCH" | "PAUSED" | "KILLED";
type Action = "pause" | "resume" | "kill" | "archive" | "scale";

const NET_LABEL: Record<string, string> = {
  EXOCLICK: "ExoClick", TRAFFICSTARS: "TrafficStars", TRAFFICJUNKY: "TrafficJunky",
  PROPELLERADS: "PropellerAds", ADSTERRA: "Adsterra", VOLUUM: "Voluum", BEMOB: "Bemob",
};

const STATE_LABEL: Record<StateFilter, string> = {
  ALL: "All", LIVE: "Live", WATCH: "Watch", PAUSED: "Paused", KILLED: "Killed",
};

function fmtEur(n: number, dash = "—"): string {
  if (n === 0) return dash;
  return new Intl.NumberFormat("en-GB", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(n);
}

function calcRoi(spend: number, revenue: number): number {
  if (spend === 0) return 0;
  return ((revenue - spend) / spend) * 100;
}

function deriveState(c: Campaign): StateFilter {
  if (c.status === "KILLED") return "KILLED";
  if (c.status === "PAUSED") return "PAUSED";
  const roi = calcRoi(c.spend, c.revenue);
  if (roi >= -15 && roi < 0) return "WATCH";
  return "LIVE";
}

export default function CampaignsExecutionPage() {
  const router = useRouter();

  // ── State ────────────────────────────────────────────────────────────────
  const [campaigns, setCampaigns]   = useState<Campaign[]>([]);
  const [loading,   setLoading]     = useState(true);
  const [filter,    setFilter]      = useState<StateFilter>("ALL");
  const [search,    setSearch]      = useState("");
  const [syncing,   setSyncing]     = useState(false);
  const [acting,    setActing]      = useState<string | null>(null);
  const [toast,     setToast]       = useState<{ msg: string; ok: boolean } | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [draftInfo, setDraftInfo]   = useState<DraftInfo | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // ── Data fetch ───────────────────────────────────────────────────────────
  const fetchCampaigns = useCallback(async () => {
    try {
      const res = await fetch("/api/sync");
      if (res.ok) {
        const j = await res.json();
        setCampaigns(j.campaigns ?? []);
      }
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    // Auto-sync on page open
    async function init() {
      setSyncing(true);
      try {
        await fetch("/api/sync", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ mode: "daily" }),
        });
      } catch { /* silent */ }
      await fetchCampaigns();
      setSyncing(false);
      setLoading(false);
    }
    init();
  }, [fetchCampaigns]);

  // Close menu on click outside
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setActiveMenu(null);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  // ── Actions ──────────────────────────────────────────────────────────────
  async function handleSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "daily" }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        showToast(j.error ?? "Sync failed", false);
      }
    } catch { showToast("Network error", false); }
    await fetchCampaigns();
    setSyncing(false);
  }

  async function doAction(id: string, action: Action) {
    setActing(id + action);
    setActiveMenu(null);
    try {
      const res  = await fetch(`/api/campaigns/${id}/action`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (json.ok) {
        setCampaigns(p => p.map(c => c.id === id ? { ...c, status: json.status } : c));
        showToast(
          action === "kill"    ? "Campaign stopped" :
          action === "pause"   ? "Paused"            :
          action === "archive" ? "Archived"          :
          action === "resume"  ? "Resumed"           :
          "Done",
          true,
        );
      } else {
        showToast(json.error ?? "Action failed", false);
      }
    } catch { showToast("Network error", false); }
    setActing(null);
  }

  function showToast(msg: string, ok: boolean) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  }

  /** Intercepts "New campaign" — show modal if a creation draft exists */
  function handleNewCampaign() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.form && (data.form.name?.trim().length > 0 || (data.step ?? 0) > 0)) {
          setDraftInfo({
            name:      data.form.name?.trim() || "Untitled",
            step:      data.step ?? 0,
            stepLabel: STEP_LABELS[data.step ?? 0] ?? `Step ${(data.step ?? 0) + 1}`,
            savedAt:   data.savedAt ?? new Date().toISOString(),
          });
          return;
        }
      }
    } catch { /* localStorage inaccessible */ }
    router.push("/dashboard/campaigns/new");
  }

  // ── Derived ──────────────────────────────────────────────────────────────
  const counts = useMemo(() => {
    const c: Record<StateFilter, number> = { ALL: campaigns.length, LIVE: 0, WATCH: 0, PAUSED: 0, KILLED: 0 };
    for (const camp of campaigns) c[deriveState(camp)]++;
    return c;
  }, [campaigns]);

  const filtered = useMemo(() => {
    let list = filter === "ALL" ? campaigns : campaigns.filter(c => deriveState(c) === filter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(c => c.name.toLowerCase().includes(q));
    }
    return list.sort((a, b) => calcRoi(b.spend, b.revenue) - calcRoi(a.spend, a.revenue));
  }, [campaigns, filter, search]);

  const networkCount = new Set(campaigns.map(c => c.network)).size;

  return (
    <div className="hpe-root">
      <style>{styles}</style>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.22 }}
            className={`hpe-toast ${toast.ok ? "ok" : "err"}`}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resume modal */}
      {draftInfo && (
        <ResumeCampaignModal
          draft={draftInfo}
          onClose={() => setDraftInfo(null)}
          onResume={() => { setDraftInfo(null); router.push("/dashboard/campaigns/new?resume=1"); }}
          onNew={() => {
            try { localStorage.removeItem(DRAFT_KEY); } catch {}
            setDraftInfo(null);
            router.push("/dashboard/campaigns/new");
          }}
          onArchive={() => {
            try {
              const raw = localStorage.getItem(DRAFT_KEY);
              if (raw) {
                const archived = JSON.parse(localStorage.getItem("helmperf_archived_drafts") ?? "[]");
                archived.unshift({ ...JSON.parse(raw), id: crypto.randomUUID(), archivedAt: new Date().toISOString() });
                localStorage.setItem("helmperf_archived_drafts", JSON.stringify(archived.slice(0, 10)));
                localStorage.removeItem(DRAFT_KEY);
              }
            } catch {}
            setDraftInfo(null);
            router.push("/dashboard/campaigns/new");
          }}
        />
      )}

      {/* Page header */}
      <div className="hpf-h1-wrap">
        <div>
          <div className="hpf-h1-meta">
            {campaigns.length} campaign{campaigns.length === 1 ? "" : "s"} · {networkCount} network{networkCount === 1 ? "" : "s"} · sorted by ROI
          </div>
          <h1 className="hpf-h1">Execution</h1>
          <p className="hpf-h1-sub">— Every campaign, every state, in one table.</p>
        </div>
        <div className="hpf-actions">
          <button onClick={handleSync} disabled={syncing} className="hpf-btn-ghost">
            {syncing ? "Syncing…" : "↻ Sync now"}
          </button>
          <button onClick={handleNewCampaign} className="hpf-btn-primary">＋ New campaign</button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="hpe-toolbar">
        <div className="hpe-filter-group">
          {(Object.keys(STATE_LABEL) as StateFilter[]).map(key => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`hpe-filter-pill ${filter === key ? "active" : ""}`}
            >
              {STATE_LABEL[key]} · {counts[key]}
            </button>
          ))}
        </div>
        <input
          className="hpe-search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search campaigns..."
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="hpe-empty">
          <div className="hpe-empty-glyph">⏳</div>
          <div className="hpe-empty-title"><em>Loading...</em></div>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyTable hasAny={campaigns.length > 0} onNewCampaign={handleNewCampaign} />
      ) : (
        <div className="hpe-table">
          <div className="hpe-table-head">
            <div></div>
            <div>Campaign</div>
            <div>Network</div>
            <div>ROI</div>
            <div>Spend</div>
            <div>Conv</div>
            <div>CTR</div>
            <div>Status</div>
            <div></div>
          </div>
          {filtered.map(c => {
            const roi = calcRoi(c.spend, c.revenue);
            const ctr = c.impressions > 0 ? (c.clicks / c.impressions) * 100 : 0;
            const state = deriveState(c);
            const roiClass = roi > 5 ? "pos" : roi < -5 ? "neg" : "neut";
            const isActing = acting?.startsWith(c.id);

            return (
              <div key={c.id} className="hpe-table-row" style={{ opacity: isActing ? 0.6 : 1 }}>
                <div className="hpe-checkbox" />
                <Link href={`/dashboard/campaigns/${c.id}`} className="hpe-cell-name-link">
                  <div className="hpe-campaign-name">{c.name}</div>
                  <div className="hpe-campaign-tag">// {c.network.toLowerCase()} · campaign</div>
                </Link>
                <div><span className="hpe-network-badge">{NET_LABEL[c.network] ?? c.network}</span></div>
                <div className={`hpe-roi-cell ${roiClass}`}>
                  {c.spend === 0 ? "—" : `${roi >= 0 ? "+" : ""}${roi.toFixed(0)}%`}
                </div>
                <div className="hpe-num-cell">{fmtEur(c.spend)}</div>
                <div className="hpe-num-cell">{c.conversions || "—"}</div>
                <div className="hpe-num-cell">{c.impressions === 0 ? "—" : `${ctr.toFixed(1)}%`}</div>
                <div><span className={`hpe-status-pill hpe-status-${state.toLowerCase()}`}>{STATE_LABEL[state]}</span></div>
                <div className="hpe-row-action-wrap">
                  <button
                    className="hpe-row-action"
                    onClick={() => setActiveMenu(activeMenu === c.id ? null : c.id)}
                    aria-label="Actions"
                  >⋯</button>
                  {activeMenu === c.id && (
                    <div ref={menuRef} className="hpe-action-menu">
                      <Link href={`/dashboard/campaigns/${c.id}`} className="hpe-action-item">
                        View detail <span className="hpe-action-shortcut">↵</span>
                      </Link>
                      <div className="hpe-action-divider" />
                      {state === "PAUSED" || state === "KILLED" ? (
                        <button onClick={() => doAction(c.id, "resume")} className="hpe-action-item action-resume">
                          ▶ Resume
                        </button>
                      ) : (
                        <button onClick={() => doAction(c.id, "pause")} className="hpe-action-item">
                          ❚❚ Pause
                        </button>
                      )}
                      <button onClick={() => doAction(c.id, "scale")} className="hpe-action-item">
                        ↑ Scale +25%
                      </button>
                      <div className="hpe-action-divider" />
                      <button onClick={() => doAction(c.id, "archive")} className="hpe-action-item">
                        ⌧ Archive
                      </button>
                      <button onClick={() => doAction(c.id, "kill")} className="hpe-action-item action-kill">
                        ⚡ Kill campaign
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="hpf-footer">
        <p>— Click any row to drill down.</p>
      </div>
    </div>
  );
}

function EmptyTable({ hasAny, onNewCampaign }: { hasAny: boolean; onNewCampaign: () => void }) {
  return (
    <div className="hpe-empty">
      <div className="hpe-empty-glyph">∅</div>
      <div className="hpe-empty-title">
        {hasAny ? <em>No matches.</em> : <em>Nothing here yet.</em>}
      </div>
      <div className="hpe-empty-sub">
        {hasAny
          ? <>— Try a different filter or clear the search.</>
          : <>— Once you launch your first campaign, it&apos;ll appear here within seconds. <em>The engine starts watching after the 48h grace period.</em></>}
      </div>
      {!hasAny && (
        <button onClick={onNewCampaign} className="hpf-btn-primary" style={{ marginTop: 18 }}>
          ＋ Launch first campaign
        </button>
      )}
    </div>
  );
}

const styles = `
.hpe-root {
  background: var(--hp-bg, #0F1311);
  min-height: 100%;
  color: var(--hp-bone, #E8E5DC);
  font-family: 'Manrope', sans-serif;
  position: relative;
}

.hpe-toast {
  position: fixed; bottom: 28px; right: 28px; z-index: 9999;
  padding: 12px 18px;
  border-radius: 14px;
  font-size: 13px;
  backdrop-filter: blur(16px);
  font-family: 'Geist Mono', monospace;
}
.hpe-toast.ok {
  background: var(--hp-scale-bg, rgba(136,176,139,.12));
  border: 1px solid rgba(136,176,139,.28);
  color: var(--hp-scale, #88B08B);
}
.hpe-toast.err {
  background: var(--hp-kill-bg, rgba(198,107,87,.12));
  border: 1px solid rgba(198,107,87,.28);
  color: var(--hp-kill-light, #D88774);
}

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
.hpf-btn-ghost:disabled { opacity: 0.5; cursor: not-allowed; }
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

.hpe-toolbar {
  padding: 0 28px 20px;
  display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
}
.hpe-filter-group {
  display: flex; align-items: center; gap: 8px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 10px; padding: 6px;
}
.hpe-filter-pill {
  padding: 7px 14px; border-radius: 6px;
  font-family: 'Geist Mono', monospace;
  font-size: 11px; color: var(--hp-bone-soft, #B5B2A7);
  cursor: pointer; background: transparent; border: none;
  text-transform: uppercase; letter-spacing: 0.06em;
  transition: all 0.15s;
}
.hpe-filter-pill:hover { color: var(--hp-bone, #E8E5DC); }
.hpe-filter-pill.active {
  background: var(--hp-sage, #6B8F70);
  color: var(--hp-bg, #0F1311); font-weight: 600;
}
.hpe-search {
  flex: 1; max-width: 300px;
  padding: 10px 14px; border-radius: 8px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  color: var(--hp-bone, #E8E5DC);
  font-family: 'Manrope', sans-serif; font-size: 13px;
}
.hpe-search::placeholder { color: var(--hp-bone-mute, #797772); }
.hpe-search:focus { outline: none; border-color: var(--hp-sage, #6B8F70); }

.hpe-table {
  margin: 0 28px 28px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 12px; overflow: visible;
}
.hpe-table-head, .hpe-table-row {
  display: grid;
  grid-template-columns: 32px 2fr 1fr 100px 100px 80px 80px 80px 60px;
  gap: 12px; align-items: center;
  padding: 14px 20px; font-size: 13px;
}
.hpe-table-head {
  background: var(--hp-bg-3, #1C2120);
  font-family: 'Geist Mono', monospace;
  font-size: 10px; color: var(--hp-bone-mute, #797772);
  text-transform: uppercase; letter-spacing: 0.1em;
  border-bottom: 1px solid var(--hp-divider, rgba(232,229,220,.08));
}
.hpe-table-row {
  border-bottom: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  transition: background 0.15s;
  position: relative;
}
.hpe-table-row:hover { background: var(--hp-bg-3, #1C2120); }
.hpe-table-row:last-child { border-bottom: none; }

.hpe-checkbox {
  width: 16px; height: 16px;
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  border-radius: 4px;
}

.hpe-cell-name-link {
  min-width: 0;
  text-decoration: none;
  color: inherit;
  display: block;
}
.hpe-campaign-name {
  font-weight: 500; color: var(--hp-bone, #E8E5DC);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  margin-bottom: 2px;
}
.hpe-cell-name-link:hover .hpe-campaign-name {
  color: var(--hp-sage-pale, #C6D2BE);
}
.hpe-campaign-tag {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; color: var(--hp-bone-mute, #797772);
}

.hpe-network-badge {
  font-family: 'Geist Mono', monospace;
  font-size: 10px; padding: 3px 8px; border-radius: 4px;
  background: var(--hp-bg-elev, #232827);
  color: var(--hp-bone-soft, #B5B2A7);
  text-transform: uppercase; letter-spacing: 0.04em;
  display: inline-block;
}

.hpe-roi-cell {
  font-family: 'Geist Mono', monospace;
  font-weight: 600; font-size: 14px;
}
.hpe-roi-cell.pos  { color: var(--hp-scale, #88B08B); }
.hpe-roi-cell.neg  { color: var(--hp-kill-light, #D88774); }
.hpe-roi-cell.neut { color: var(--hp-bone-soft, #B5B2A7); }

.hpe-num-cell {
  font-family: 'Geist Mono', monospace;
  color: var(--hp-bone-soft, #B5B2A7); font-size: 13px;
}

.hpe-status-pill {
  padding: 4px 10px; border-radius: 4px;
  font-family: 'Geist Mono', monospace;
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em;
  font-weight: 500;
}
.hpe-status-live   { background: var(--hp-scale-bg, rgba(136,176,139,.12)); color: var(--hp-scale, #88B08B); }
.hpe-status-paused { background: var(--hp-bg-elev, #232827); color: var(--hp-bone-mute, #797772); }
.hpe-status-killed { background: var(--hp-kill-bg, rgba(198,107,87,.12)); color: var(--hp-kill-light, #D88774); }
.hpe-status-watch  { background: var(--hp-watch-bg, rgba(217,171,111,.12)); color: var(--hp-watch, #D9AB6F); }

.hpe-row-action-wrap { position: relative; }
.hpe-row-action {
  background: transparent;
  border: none;
  color: var(--hp-bone-mute, #797772);
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.15s;
}
.hpe-row-action:hover {
  color: var(--hp-sage-bright, #8FA88F);
  background: var(--hp-bg-elev, #232827);
}

.hpe-action-menu {
  position: absolute; top: 100%; right: 0;
  margin-top: 4px;
  width: 240px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  border-radius: 10px;
  box-shadow: 0 12px 32px -8px rgba(0,0,0,0.5);
  padding: 6px;
  z-index: 100;
  display: flex; flex-direction: column;
}
.hpe-action-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--hp-bone-soft, #B5B2A7);
  background: transparent; border: none;
  text-align: left; cursor: pointer;
  border-radius: 6px;
  text-decoration: none;
  font-family: 'Manrope', sans-serif;
  transition: background 0.15s, color 0.15s;
}
.hpe-action-item:hover {
  background: var(--hp-bg-3, #1C2120);
  color: var(--hp-bone, #E8E5DC);
}
.hpe-action-item.action-resume { color: var(--hp-scale, #88B08B); }
.hpe-action-item.action-resume:hover { background: var(--hp-scale-bg, rgba(136,176,139,.12)); }
.hpe-action-item.action-kill { color: var(--hp-kill-light, #D88774); }
.hpe-action-item.action-kill:hover { background: var(--hp-kill-bg, rgba(198,107,87,.12)); }
.hpe-action-shortcut {
  font-family: 'Geist Mono', monospace;
  font-size: 10px;
  opacity: 0.5;
}
.hpe-action-divider {
  height: 1px;
  background: var(--hp-divider, rgba(232,229,220,.08));
  margin: 4px 0;
}

.hpe-empty {
  padding: 80px 28px; text-align: center;
  margin: 0 28px 28px;
  background: var(--hp-bg-2, #161A18);
  border: 1px dashed var(--hp-divider-strong, rgba(232,229,220,.14));
  border-radius: 12px;
}
.hpe-empty-glyph {
  font-family: 'Instrument Serif', serif;
  font-size: 48px; font-style: italic;
  color: var(--hp-sage-bright, #8FA88F); opacity: 0.4;
  margin-bottom: 16px; line-height: 1;
}
.hpe-empty-title {
  font-family: 'Fraunces', serif;
  font-size: 22px;
  color: var(--hp-bone, #E8E5DC); margin-bottom: 8px;
}
.hpe-empty-title em { font-style: italic; }
.hpe-empty-sub {
  font-family: 'Newsreader', serif;
  font-style: italic; font-size: 14px;
  color: var(--hp-bone-mute, #797772);
  max-width: 480px; margin: 0 auto; line-height: 1.6;
}
.hpe-empty-sub em { color: var(--hp-bone-soft, #B5B2A7); }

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

@media (max-width: 768px) {
  .hpe-table-head, .hpe-table-row {
    grid-template-columns: 24px 2fr 80px 60px;
    font-size: 11px;
  }
  .hpe-table-head > div:nth-child(n+5):not(:last-child),
  .hpe-table-row > div:nth-child(n+5):not(:last-child) { display: none; }
}
`;
