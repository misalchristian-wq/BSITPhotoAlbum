"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookLock,
  Eye,
  EyeOff,
  KeyRound,
  LampDesk,
  Loader2,
  ShieldCheck,
  Sparkles,
  Sun,
  Unlock,
} from "lucide-react";

interface PasskeyGateProps {
  eveningMode: boolean;
  notice?: string | null;
  onToggleEvening: () => void;
  onUnlocked: (expiresAtMs: number | null) => Promise<void> | void;
}

export function PasskeyGate({
  eveningMode,
  notice,
  onToggleEvening,
  onUnlocked,
}: PasskeyGateProps) {
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-unlock if classmate arrives via ?invite=CLASS_PASSCODE link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get("invite");
    if (!inviteCode) return;

    setLoading(true);
    fetch("/api/auth/class", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode: inviteCode }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, "", cleanUrl);
          setUnlocking(true);
          await onUnlocked(
            typeof data.expiresAtMs === "number" ? data.expiresAtMs : null
          );
        } else {
          setError(
            data.error ||
              "That invite link passkey is expired or invalid. Enter the current class passkey."
          );
        }
      })
      .catch(() => {
        setError("Network error verifying invite link.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [onUnlocked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || loading) return;
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/class", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Incorrect class passkey. Please try again.");
        setLoading(false);
        return;
      }

      setUnlocking(true);
      await onUnlocked(
        typeof data.expiresAtMs === "number" ? data.expiresAtMs : null
      );
    } catch {
      setError("Network error while checking passkey.");
      setLoading(false);
    }
  };

  return (
    <div
      className={`relative min-h-screen flex flex-col items-center justify-center p-4 transition-all duration-700 overflow-hidden ${
        eveningMode
          ? "desk-wood-evening text-amber-50"
          : "desk-wood-day text-stone-900"
      }`}
    >
      {/* Top-right Lamp Theme Toggle & Admin Link */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleEvening}
          title={
            eveningMode
              ? "Switch to sunlit warm wood desk"
              : "Switch to cozy evening lamp & fairy lights"
          }
          aria-label="Toggle desk lighting"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fffaf2]/90 backdrop-blur-md text-stone-700 hover:bg-white shadow-md border border-amber-950/10 transition-colors"
        >
          {eveningMode ? (
            <Sun className="h-4 w-4" />
          ) : (
            <LampDesk className="h-4 w-4" />
          )}
        </button>

        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/90 backdrop-blur-md hover:bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-md border border-amber-950/10 transition-colors"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
          Admin Verify
        </Link>
      </div>

      {/* Physical Locked Keepsake Photo Album Book Centered on the Cozy Desk */}
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.94 }}
        animate={
          unlocking
            ? { scale: 1.08, y: -12, opacity: 0 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[460px]"
      >
        {/* Deep Desk Cast Shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-3 -bottom-5 top-6 rounded-2xl bg-stone-950/50 blur-xl"
        />

        {/* Back Hardcover Board + Thick Layered Page Block */}
        <div className="relative rounded-l-[10px] rounded-r-[6px] pb-[15px] pr-[11px] bg-[#1a1310] shadow-[0_24px_48px_-12px_rgba(24,13,6,0.65)]">
          {/* Right stacked paper edge */}
          <div
            aria-hidden="true"
            className="album-page-block-right pointer-events-none absolute top-[6px] bottom-[15px] right-[3px] w-[9px] rounded-r-[1px]"
          />
          {/* Bottom stacked paper edge */}
          <div
            aria-hidden="true"
            className="album-page-block-bottom pointer-events-none absolute left-[42px] right-[4px] bottom-[4px] h-[12px] rounded-b-[2px]"
          />
          {/* Curved leather spine foot cap */}
          <div
            aria-hidden="true"
            className="album-spine-leather pointer-events-none absolute left-0 bottom-0 h-[16px] w-[46px] rounded-bl-[10px]"
          />

          {/* Front Hardcover Surface */}
          <div className="relative flex overflow-hidden rounded-l-[9px] rounded-r-[5px] border border-black/30">
            {/* Left Stitched Leather Spine */}
            <div className="album-spine-leather relative w-[34px] sm:w-[48px] shrink-0 flex flex-col items-center justify-between py-8">
              <span className="h-[2px] w-7 rounded-full bg-amber-200/30" />
              <span
                style={{ writingMode: "vertical-rl" }}
                className="rotate-180 font-serif text-[10px] tracking-[0.26em] uppercase text-amber-100/80 font-semibold"
              >
                BSIT FRIENDS · PRIVATE
              </span>
              <span className="h-[2px] w-7 rounded-full bg-amber-200/30" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 right-0 w-[6px] bg-gradient-to-r from-black/55 via-white/15 to-black/35"
              />
            </div>

            {/* Warm Linen Front Cover with Brass Corner Protectors & Bookplate Form */}
            <div className="linen-cover relative flex-1 p-6 sm:p-8">
              {/* Metallic Corner Protectors */}
              <div
                aria-hidden="true"
                className="album-corner-metal pointer-events-none absolute top-0 right-0 h-7 w-7"
                style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%)" }}
              />
              <div
                aria-hidden="true"
                className="album-corner-metal pointer-events-none absolute bottom-0 right-0 h-7 w-7"
                style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
              />

              {/* Cream Embossed Bookplate Card */}
              <div className="paper-cream relative rounded-2xl p-5 sm:p-6 shadow-[0_8px_24px_rgba(40,22,10,0.2)] border border-amber-900/20">
                <div className="text-center space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7c4330] to-[#4d2418] text-amber-100 shadow-md">
                    {unlocking ? (
                      <Unlock className="h-6 w-6" />
                    ) : (
                      <BookLock className="h-6 w-6" />
                    )}
                  </div>

                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-800/85">
                    Private Class Keepsake
                  </p>
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 leading-tight">
                    BSIT Friends
                  </h1>
                  <p className="font-hand text-xl text-stone-600 leading-snug">
                    Enter our class passkey to unlock the Solo &amp; Groufie albums
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
                  {notice && !error && (
                    <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900">
                      {notice}
                    </p>
                  )}
                  <div>
                    <label
                      htmlFor="album-passkey-input"
                      className="block text-xs font-semibold text-stone-700 mb-1.5"
                    >
                      Class Passkey
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                      <input
                        id="album-passkey-input"
                        type={showPasscode ? "text" : "password"}
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        placeholder="Enter BSIT class passkey"
                        autoFocus
                        required
                        className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-10 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((v) => !v)}
                        aria-label={
                          showPasscode ? "Hide passkey" : "Show passkey"
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-stone-400 hover:text-stone-700"
                      >
                        {showPasscode ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading || unlocking}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#df764c] to-[#c65b32] hover:from-[#e68259] hover:to-[#cf6238] disabled:opacity-65 px-4 py-3 text-sm font-bold text-white shadow-[0_4px_0_#7c3116,0_8px_18px_rgba(40,18,8,0.28)] active:translate-y-0.5 transition-all"
                  >
                    {loading || unlocking ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {unlocking
                      ? "Opening BSIT Friends..."
                      : "Unlock Photo Albums"}
                  </button>
                </form>

                <p className="mt-4 text-center text-[11px] text-stone-500">
                  Classmates only · Ask your BSIT admin for the passkey or invite
                  link
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
