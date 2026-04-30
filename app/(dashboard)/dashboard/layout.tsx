"use client";

/**
 * Dashboard layout — Phase 2 Helmperf identity (Forest Sage).
 *
 * Matches helmperf-internal-refonte-5pages.html chrome:
 *   - Topbar with Helmperf brand (Fraunces italic sage-pale)
 *   - Engine status pulse (sage glow with live ping)
 *   - Centered nav-pills with sage active state
 *   - Position dots indicator
 *   - User pill with sage avatar
 *   - Help button (circular ?)
 *
 * PRESERVES all features from previous layout:
 *   - Auto-sync every 15 min (background cron-like)
 *   - /api/me fetch + helmperf:profile-updated listener
 *   - Page direction tracking for transitions
 *   - Mobile bottom tab bar
 *   - PostbackSafetyBanner
 *   - Page transitions (framer-motion)
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  IconGauge, IconTarget, IconActivity, IconWallet, IconVault, IconSliders,
  IconBrain,
} from "@/components/ui/Icons";
import { useIsMobile } from "@/lib/hooks/useIsMobile";
import PostbackSafetyBanner from "@/components/dashboard/PostbackSafetyBanner";

const NAV = [
  { href: "/dashboard",             label: "Performance",  icon: IconGauge    },
  { href: "/dashboard/campaigns",   label: "Execution",    icon: IconTarget   },
  { href: "/dashboard/statistics",  label: "Analytics",    icon: IconActivity },
  { href: "/dashboard/conversions", label: "Transactions", icon: IconWallet   },
  { href: "/dashboard/rules",       label: "Rules",        icon: IconBrain    },
  { href: "/dashboard/vault",       label: "Vault",        icon: IconVault    },
  { href: "/dashboard/settings",    label: "Settings",     icon: IconSliders  },
];

const NAV_HREFS = NAV.map(n => n.href);

const pageVariants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit:    { opacity: 0, y: -4 },
};

interface MeData { name: string; initials: string; plan: string; role: string; }

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [, setDirection] = useState(0);
  const [me, setMe] = useState<MeData>({ name: "", initials: "", plan: "", role: "" });
  const [lastSyncAgo, setLastSyncAgo] = useState<string>("just now");
  const isMobile = useIsMobile();
  const currentIdx = NAV_HREFS.findIndex(
    href => pathname === href || (href !== "/dashboard" && pathname.startsWith(href))
  );

  useEffect(() => {
    function fetchMe() {
      fetch("/api/me")
        .then(r => r.ok ? r.json() : null)
        .then((d: MeData | null) => { if (d) setMe(d); })
        .catch(() => {});
    }

    fetchMe();

    // Auto-sync every 15 min in background — keeps campaign statuses fresh
    let lastSyncTs = Date.now();
    const syncInterval = setInterval(() => {
      fetch("/api/sync", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ mode: "daily" }),
      }).then(() => { lastSyncTs = Date.now(); }).catch(() => {});
    }, 15 * 60 * 1000);

    // Update "last sync" label every minute (so the engine status feels alive)
    const tickInterval = setInterval(() => {
      const minutes = Math.floor((Date.now() - lastSyncTs) / 60_000);
      if (minutes < 1) setLastSyncAgo("just now");
      else if (minutes < 60) setLastSyncAgo(`${minutes}m ago`);
      else setLastSyncAgo(`${Math.floor(minutes / 60)}h ago`);
    }, 60 * 1000);

    function handleProfileUpdated(e: Event) {
      const raw = (e as CustomEvent<{ displayName: string }>).detail?.displayName;
      if (!raw) { fetchMe(); return; }

      const name = raw
        .split(/[\s._-]+/)
        .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      const words = name.split(" ");
      const initials = words.length >= 2
        ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
        : name.slice(0, 2).toUpperCase();

      setMe(prev => ({ ...prev, name, initials }));
    }

    window.addEventListener("helmperf:profile-updated", handleProfileUpdated);

    return () => {
      clearInterval(syncInterval);
      clearInterval(tickInterval);
      window.removeEventListener("helmperf:profile-updated", handleProfileUpdated);
    };
  }, []);

  return (
    <div className="hp-layout-root">
      <style>{layoutStyles}</style>

      {/* ── Top Navigation Bar ─────────────────────────────────────────────── */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
        className="hp-topbar"
      >

        {/* Left: Helmperf brand + engine status */}
        <div className="hp-topbar-left">
          <Link href="/dashboard" className="hp-brand">
            <span className="hp-brand-glyph">⊹</span>
            <span className="hp-brand-name">Helmperf</span>
          </Link>

          {!isMobile && (
            <div className="hp-engine-status">
              <span className="hp-engine-dot" />
              <span>Engine live · last scan {lastSyncAgo}</span>
            </div>
          )}
        </div>

        {/* Center: Nav pills + dots (hidden on mobile) */}
        {!isMobile && (
          <div className="hp-nav-wrap">
            <nav className="hp-nav-pills">
              {NAV.map(({ href, label, icon: Icon }) => {
                const active    = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
                const targetIdx = NAV_HREFS.indexOf(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setDirection(targetIdx > currentIdx ? -1 : 1)}
                    className={`hp-nav-pill ${active ? "active" : ""}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="hp-nav-active-pill"
                        className="hp-nav-pill-bg"
                        transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      />
                    )}
                    <Icon size={13} strokeWidth={active ? 1.8 : 1.3} />
                    <span className="hp-nav-pill-label">{label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="hp-nav-dots">
              {NAV.map((_, i) => (
                <motion.div
                  key={i}
                  className="hp-nav-dot"
                  animate={{
                    width:   i === currentIdx ? 16 : 3,
                    opacity: i === currentIdx ? 0.85 : 0.18,
                  }}
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Right: Help + Account chip */}
        <div className="hp-topbar-right">
          {!isMobile && (
            <a
              href="mailto:hello@helmperf.com?subject=Support request"
              title="Get help"
              className="hp-help-btn"
            >
              ?
            </a>
          )}

          <Link href="/dashboard/profile" className="hp-user-pill">
            {!isMobile && (
              <div className="hp-user-info">
                <div className="hp-user-name">{me.name || "—"}</div>
                <div className="hp-user-meta">
                  {me.role || "Owner"} · {me.plan || "…"}
                </div>
              </div>
            )}
            <div className="hp-user-avatar">{me.initials || "—"}</div>
          </Link>
        </div>
      </motion.header>

      {/* ── Page Content ───────────────────────────────────────────────────── */}
      <main className="hp-main" style={{ paddingBottom: isMobile ? 72 : 0 }}>
        {/* Ambient sage vignette at top */}
        <div className="hp-page-vignette" />

        {/* Postback safety banner */}
        <div className="hp-banner-wrap" style={{ padding: isMobile ? "12px 16px 0" : "16px 28px 0" }}>
          <PostbackSafetyBanner />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            style={{ height: "100%" }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* ── Mobile Bottom Tab Bar ──────────────────────────────────────────── */}
      {isMobile && (
        <nav className="hp-mobile-tabs">
          {[
            { href: "/dashboard", label: "Performance", icon: IconGauge },
            { href: "/dashboard/campaigns", label: "Execution", icon: IconTarget },
            { href: "/dashboard/statistics", label: "Analytics", icon: IconActivity },
            { href: "/dashboard/rules", label: "Rules", icon: IconBrain },
            { href: "/dashboard/settings", label: "Settings", icon: IconSliders },
          ].map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
            return (
              <Link key={href} href={href} className={`hp-mobile-tab ${active ? "active" : ""}`}>
                <Icon size={14} strokeWidth={active ? 1.8 : 1.3} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

const layoutStyles = `
.hp-layout-root {
  height: 100dvh;
  background: var(--hp-bg, #0F1311);
  color: var(--hp-bone, #E8E5DC);
  font-family: 'Manrope', sans-serif;
  display: flex;
  flex-direction: column;
}

/* ── Topbar ─────────────────────────────────────────────────────────── */
.hp-topbar {
  position: sticky; top: 0; z-index: 50;
  background: rgba(15,19,17,0.7);
  backdrop-filter: blur(28px);
  -webkit-backdrop-filter: blur(28px);
  border-bottom: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 14px 28px;
  gap: 16px;
}
@media (max-width: 768px) {
  .hp-topbar { grid-template-columns: 1fr auto; padding: 12px 16px; }
}

.hp-topbar-left {
  display: flex; align-items: center; gap: 18px; min-width: 0;
}

.hp-brand {
  display: flex; align-items: center; gap: 8px;
  text-decoration: none;
  font-family: 'Fraunces', serif;
  font-style: italic;
  font-weight: 500;
  font-size: 22px;
  letter-spacing: -0.01em;
  color: var(--hp-sage-pale, #C6D2BE);
  cursor: pointer;
  transition: color 0.2s;
}
.hp-brand:hover { color: var(--hp-sage-bright, #8FA88F); }
.hp-brand-glyph {
  font-style: normal;
  font-weight: 300;
  font-size: 18px;
  opacity: 0.65;
  color: var(--hp-sage-bright, #8FA88F);
}

.hp-engine-status {
  display: flex; align-items: center; gap: 10px;
  padding: 7px 12px;
  border-radius: 24px;
  font-family: 'Geist Mono', monospace;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  background: var(--hp-sage-bg, rgba(143,168,143,.08));
  color: var(--hp-sage-pale, #C6D2BE);
  white-space: nowrap;
}
.hp-engine-dot {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: var(--hp-sage-bright, #8FA88F);
  box-shadow: 0 0 6px rgba(143,168,143,.5);
  animation: hp-pulse-soft 2.4s ease-in-out infinite;
}
@keyframes hp-pulse-soft {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* ── Center nav ────────────────────────────────────────────────────── */
.hp-nav-wrap {
  display: flex; flex-direction: column; align-items: center; gap: 7px;
}
.hp-nav-pills {
  display: inline-flex; align-items: center;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  border-radius: 9999px;
  padding: 4px 5px;
  gap: 1px;
}
.hp-nav-pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 13px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 400;
  color: var(--hp-bone-soft, #B5B2A7);
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  position: relative;
  z-index: 1;
  transition: color 0.2s;
}
.hp-nav-pill:hover { color: var(--hp-bone, #E8E5DC); }
.hp-nav-pill.active {
  font-weight: 600;
  color: var(--hp-bg, #0F1311);
}
.hp-nav-pill-bg {
  position: absolute; inset: 0;
  border-radius: 9999px;
  background: var(--hp-sage, #6B8F70);
  z-index: -1;
}
.hp-nav-pill-label {}

.hp-nav-dots {
  display: flex; align-items: center; gap: 4px;
}
.hp-nav-dot {
  height: 3px;
  border-radius: 99px;
  background: var(--hp-bone, #E8E5DC);
}

/* ── Right side ────────────────────────────────────────────────────── */
.hp-topbar-right {
  display: flex; align-items: center; gap: 8px;
  justify-content: flex-end;
}

.hp-help-btn {
  width: 32px; height: 32px;
  border-radius: 10px;
  border: 1px solid var(--hp-divider-strong, rgba(232,229,220,.14));
  background: var(--hp-bg-2, #161A18);
  display: flex; align-items: center; justify-content: center;
  color: var(--hp-bone-soft, #B5B2A7);
  font-family: 'Fraunces', serif;
  font-style: italic;
  font-size: 14px;
  text-decoration: none;
  transition: color 0.15s, background 0.15s, border-color 0.15s;
  flex-shrink: 0;
}
.hp-help-btn:hover {
  color: var(--hp-sage-bright, #8FA88F);
  background: var(--hp-sage-bg, rgba(143,168,143,.08));
  border-color: rgba(143,168,143,0.3);
}

.hp-user-pill {
  display: flex; align-items: center; gap: 11px;
  padding: 5px 5px 5px 13px;
  border-radius: 100px;
  background: var(--hp-bg-2, #161A18);
  border: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  cursor: pointer;
  transition: all 0.2s;
  text-decoration: none;
}
.hp-user-pill:hover {
  border-color: var(--hp-sage-bright, #8FA88F);
  background: var(--hp-sage-bg, rgba(143,168,143,.08));
}
@media (max-width: 768px) {
  .hp-user-pill { padding: 5px; }
}

.hp-user-info { white-space: nowrap; }
.hp-user-name {
  font-size: 12px; font-weight: 500;
  color: var(--hp-bone, #E8E5DC);
  line-height: 1.25;
  letter-spacing: -0.01em;
}
.hp-user-meta {
  font-family: 'Geist Mono', monospace;
  font-size: 9px;
  color: var(--hp-sage-bright, #8FA88F);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-top: 2px;
}

.hp-user-avatar {
  width: 26px; height: 26px;
  border-radius: 50%;
  background: var(--hp-sage, #6B8F70);
  color: var(--hp-bg, #0F1311);
  display: flex; align-items: center; justify-content: center;
  font-family: 'Fraunces', serif;
  font-style: italic;
  font-weight: 500;
  font-size: 11px;
  flex-shrink: 0;
}

/* ── Main + ambient ─────────────────────────────────────────────────── */
.hp-main {
  flex: 1;
  overflow: auto;
  position: relative;
  display: flex;
  flex-direction: column;
}

.hp-page-vignette {
  position: absolute; top: 0; left: 0; right: 0; height: 400px;
  pointer-events: none; z-index: 0;
  background: radial-gradient(ellipse at top, var(--hp-sage-bg, rgba(143,168,143,.08)), transparent 60%);
}

.hp-banner-wrap {
  position: relative; z-index: 2;
}

/* ── Mobile bottom tabs ─────────────────────────────────────────────── */
.hp-mobile-tabs {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 100;
  background: rgba(15,19,17,0.95);
  backdrop-filter: blur(28px);
  -webkit-backdrop-filter: blur(28px);
  border-top: 1px solid var(--hp-divider, rgba(232,229,220,.08));
  display: flex;
  align-items: center;
  justify-content: space-around;
  height: 56px;
  padding-bottom: env(safe-area-inset-bottom, 8px);
}
.hp-mobile-tab {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 4px; flex: 1;
  text-decoration: none;
  padding: 8px 0;
  color: var(--hp-bone-mute, #797772);
  transition: color 0.2s;
}
.hp-mobile-tab.active { color: var(--hp-sage-pale, #C6D2BE); }
.hp-mobile-tab span {
  font-size: 9px;
  font-weight: 400;
  white-space: nowrap;
  line-height: 1.1;
}
.hp-mobile-tab.active span { font-weight: 500; }
`;
