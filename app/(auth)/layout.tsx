"use client";

import { motion } from "framer-motion";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--hp-bg, #0F1311)",
        color: "var(--hp-bone, #E8E5DC)",
        fontFamily: "'Manrope', sans-serif",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* ── Atmospheric Forest Sage halos ─────────────────────────────────── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 20%, var(--hp-sage-bg, rgba(143,168,143,.08)) 0%, transparent 22%), " +
            "radial-gradient(circle at 24% 68%, rgba(122,149,160,0.05) 0%, transparent 16%), " +
            "radial-gradient(circle at 76% 64%, rgba(143,168,143,0.06) 0%, transparent 18%)",
          pointerEvents: "none",
        }}
      />

      {/* ── Signal ring (sage tinted) ─────────────────────────────────────── */}
      <motion.div
        animate={{ opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        style={{
          position: "absolute",
          left: "50%",
          top: "18%",
          transform: "translateX(-50%)",
          width: 560,
          height: 560,
          borderRadius: "50%",
          border: "1px solid rgba(143,168,143,0.10)",
          background:
            "radial-gradient(circle, rgba(143,168,143,0.10) 0%, rgba(143,168,143,0.03) 40%, transparent 72%)",
          pointerEvents: "none",
        }}
      />
      {/* Inner ring */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "18%",
          transform: "translateX(-50%) scale(0.62)",
          width: 560,
          height: 560,
          borderRadius: "50%",
          border: "1px solid rgba(143,168,143,0.06)",
          pointerEvents: "none",
        }}
      />

      {/* ── Brand glyph at top ────────────────────────────────────────────── */}
      <div
        style={{
          position: "absolute",
          top: 32,
          left: "50%",
          transform: "translateX(-50%)",
          fontFamily: "'Fraunces', serif",
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: 22,
          letterSpacing: "-0.01em",
          color: "var(--hp-sage-pale, #C6D2BE)",
          display: "flex",
          alignItems: "center",
          gap: 8,
          zIndex: 2,
        }}
      >
        <span style={{ fontStyle: "normal", fontWeight: 300, fontSize: 18, opacity: 0.65, color: "var(--hp-sage-bright, #8FA88F)" }}>⊹</span>
        Helmperf
      </div>

      {/* ── Scrollable content ────────────────────────────────────────────── */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "100px 24px 100px",
        }}
      >
        {children}
      </div>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <p
        style={{
          position: "absolute",
          bottom: 24,
          fontFamily: "'Newsreader', serif",
          fontStyle: "italic",
          fontSize: 12,
          color: "var(--hp-bone-mute, #797772)",
          letterSpacing: "0.02em",
          textAlign: "center",
          margin: 0,
          pointerEvents: "none",
        }}
      >
        — Traffic · Revenue · Rules · Built for media buyers · Private beta
      </p>
    </div>
  );
}
