"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Camera,
  ClipboardCheck,
  LampDesk,
  Library,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { CircleTagDTO, PhotoDTO, PhotoType } from "@/lib/types";
import { AlbumIndex } from "./AlbumIndex";
import { FlipBookAlbum } from "./FlipBookAlbum";
import { PasskeyGate } from "./PasskeyGate";
import { PolaroidDesk } from "./PolaroidDesk";
import { PolaroidLightbox } from "./PolaroidLightbox";
import { UploadModal } from "./UploadModal";
import { SubmissionStatusDrawer } from "./SubmissionStatusDrawer";
import { playPageFlipSound } from "@/lib/sound";

type ActiveView = "index" | "solo" | "groufie" | "desk";

const SOLO_TOKENS_STORAGE_KEY = "bsit_friends_solo_tokens";

interface AlbumShellProps {
  initialPhotos: PhotoDTO[];
  initialTags: CircleTagDTO[];
  initialClassAuthenticated: boolean;
  initialSessionExpiresAtMs: number | null;
}

export function AlbumShell({
  initialPhotos,
  initialTags,
  initialClassAuthenticated,
  initialSessionExpiresAtMs,
}: AlbumShellProps) {
  const [photos, setPhotos] = useState<PhotoDTO[]>(initialPhotos);
  const [tags, setTags] = useState<CircleTagDTO[]>(initialTags);
  const [classAuthenticated, setClassAuthenticated] = useState(
    initialClassAuthenticated
  );
  const [sessionExpiresAtMs, setSessionExpiresAtMs] = useState<number | null>(
    initialSessionExpiresAtMs
  );
  const [gateNotice, setGateNotice] = useState<string | null>(null);

  // Start on the PvZ-inspired 2-Album Index screen!
  const [activeView, setActiveView] = useState<ActiveView>("index");
  const [prevView, setPrevView] = useState<ActiveView>("index");
  const [selectedCircleSlug, setSelectedCircleSlug] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [eveningMode, setEveningMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [lightboxPhotos, setLightboxPhotos] = useState<PhotoDTO[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadDefaultType, setUploadDefaultType] =
    useState<PhotoType>("GROUFIE");
  const [newlyUploadedId, setNewlyUploadedId] = useState<string | null>(null);

  const [soloTokens, setSoloTokens] = useState<string[]>([]);
  const [statusDrawerOpen, setStatusDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const switchView = useCallback(
    (next: ActiveView) => {
      if (next !== activeView && soundEnabled && next === "desk") {
        playPageFlipSound();
      }
      setPrevView(activeView);
      setActiveView(next);
    },
    [activeView, soundEnabled]
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SOLO_TOKENS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setSoloTokens(parsed);
      }
    } catch {
      // ignore
    }

    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get("invite");
    if (inviteCode && !classAuthenticated) {
      fetch("/api/auth/class", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: inviteCode }),
      })
        .then((res) => {
          if (res.ok) {
            setClassAuthenticated(true);
            showToast(
              "Class invite unlocked! You can upload Solo & Groufie photos now."
            );
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, "", cleanUrl);
          }
        })
        .catch(() => {});
    }
  }, [classAuthenticated, showToast]);

  const handleSessionExpired = useCallback((reason?: string) => {
    setClassAuthenticated(false);
    setSessionExpiresAtMs(null);
    setPhotos([]);
    setTags([]);
    setUploadOpen(false);
    setLightboxPhotos([]);
    setActiveView("index");
    setGateNotice(
      reason || "Your session expired. Please enter the current class passkey."
    );
  }, []);

  // Automatically lock the screen when the session expires OR admin rotates the session key
  useEffect(() => {
    if (!classAuthenticated) return;

    let cancelled = false;

    const verifyLiveSession = async () => {
      if (cancelled) return;
      if (sessionExpiresAtMs && Date.now() >= sessionExpiresAtMs) {
        handleSessionExpired(
          "Your session timed out for privacy. Enter the class passkey to continue."
        );
        return;
      }

      try {
        const res = await fetch("/api/auth/status", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          classAuthenticated?: boolean;
          classExpiresAtMs?: number | null;
        };
        if (!data.classAuthenticated) {
          handleSessionExpired(
            "Your session expired or was locked by admin. Enter the current passkey."
          );
        } else if (
          typeof data.classExpiresAtMs === "number" &&
          data.classExpiresAtMs !== sessionExpiresAtMs
        ) {
          setSessionExpiresAtMs(data.classExpiresAtMs);
        }
      } catch {
        // Ignore transient offline hiccups
      }
    };

    // Exact timer for local expiry
    let exactTimer: ReturnType<typeof setTimeout> | null = null;
    if (sessionExpiresAtMs) {
      const msLeft = sessionExpiresAtMs - Date.now();
      if (msLeft <= 0) {
        handleSessionExpired();
        return;
      }
      exactTimer = setTimeout(() => {
        handleSessionExpired(
          "Your session timed out for privacy. Enter the class passkey to continue."
        );
      }, Math.min(msLeft, 2147483647));
    }

    // Background heartbeat every 10s (only while tab is visible) to catch admin kick/expiry immediately
    const heartbeat = setInterval(() => {
      if (document.visibilityState === "visible") {
        verifyLiveSession();
      }
    }, 10_000);

    // Also verify immediately whenever user switches back to the tab or wakes their phone
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        verifyLiveSession();
      }
    };
    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    return () => {
      cancelled = true;
      if (exactTimer) clearTimeout(exactTimer);
      clearInterval(heartbeat);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
    };
  }, [classAuthenticated, sessionExpiresAtMs, handleSessionExpired]);

  const refreshData = useCallback(async () => {
    try {
      const [photosRes, tagsRes] = await Promise.all([
        fetch("/api/photos", { cache: "no-store" }),
        fetch("/api/tags", { cache: "no-store" }),
      ]);
      if (photosRes.status === 401 || tagsRes.status === 401) {
        handleSessionExpired(
          "Session expired or rotated by admin — please enter the latest passkey."
        );
        return;
      }
      if (photosRes.ok) {
        const pData = await photosRes.json();
        setPhotos(pData.photos || []);
      }
      if (tagsRes.ok) {
        const tData = await tagsRes.json();
        setTags(tData.tags || []);
      }
    } catch {
      // ignore transient network errors
    }
  }, [handleSessionExpired]);

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return photos.filter((photo) => {
      if (
        selectedCircleSlug !== "all" &&
        !photo.tags.some((t) => t.slug === selectedCircleSlug)
      ) {
        return false;
      }
      if (q) {
        const cleanQ = q.replace(/^#+/, "");
        const inName = photo.personName.toLowerCase().includes(q);
        const inCaption = photo.caption.toLowerCase().includes(q);
        const inTags = photo.tags.some(
          (t) => t.slug.includes(cleanQ) || t.label.toLowerCase().includes(q)
        );
        if (!inName && !inCaption && !inTags) return false;
      }
      return true;
    });
  }, [photos, selectedCircleSlug, searchQuery]);

  const soloPhotos = useMemo(
    () => filteredPhotos.filter((p) => p.type === "SOLO"),
    [filteredPhotos]
  );

  const existingSoloNames = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of photos) {
      if (p.type === "SOLO") {
        const key = p.personName.trim().toLowerCase();
        if (!seen.has(key)) seen.set(key, p.personName.trim());
      }
    }
    return Array.from(seen.values());
  }, [photos]);

  const groufiePhotos = useMemo(
    () => filteredPhotos.filter((p) => p.type === "GROUFIE"),
    [filteredPhotos]
  );

  const activeCircleTag = useMemo(
    () => tags.find((t) => t.slug === selectedCircleSlug) || null,
    [tags, selectedCircleSlug]
  );

  const visibleFilterTags = useMemo(() => {
    const curated = tags.filter((t) => t.isCurated);
    const popularCustom = tags
      .filter((t) => !t.isCurated && t.photoCount > 0)
      .slice(0, 8);
    return [...curated, ...popularCustom];
  }, [tags]);

  const handleOpenUpload = (type: PhotoType = "GROUFIE") => {
    setUploadDefaultType(type);
    setUploadOpen(true);
  };

  const handleUploaded = async (result: {
    photos: PhotoDTO[];
    submissionTokens: string[];
    message: string;
  }) => {
    if (result.submissionTokens.length > 0) {
      setSoloTokens((prev) => {
        const merged = [
          ...result.submissionTokens,
          ...prev.filter((t) => !result.submissionTokens.includes(t)),
        ].slice(0, 25);
        try {
          localStorage.setItem(SOLO_TOKENS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
    } else if (result.photos.length > 0) {
      setNewlyUploadedId(result.photos[result.photos.length - 1].id);
      if (activeView === "index" || activeView === "solo") {
        setActiveView("groufie");
      }
      setTimeout(() => setNewlyUploadedId(null), 3000);
    }

    await refreshData();
    showToast(result.message);
  };

  const handleTagClick = (slug: string) => {
    setSelectedCircleSlug((prev) => (prev === slug ? "all" : slug));
  };

  const handleLockAlbum = useCallback(async () => {
    await fetch("/api/auth/class", { method: "DELETE" });
    setClassAuthenticated(false);
    setSessionExpiresAtMs(null);
    setPhotos([]);
    setTags([]);
    setUploadOpen(false);
    setLightboxPhotos([]);
    setActiveView("index");
    setGateNotice(null);
  }, []);

  const handleGateUnlocked = useCallback(
    async (expiresAtMs: number | null) => {
      setGateNotice(null);
      setSessionExpiresAtMs(expiresAtMs);
      await refreshData();
      setClassAuthenticated(true);
      showToast("Welcome to BSIT Friends! Choose an album to open.");
    },
    [refreshData, showToast]
  );

  if (!classAuthenticated) {
    return (
      <PasskeyGate
        eveningMode={eveningMode}
        notice={gateNotice}
        onToggleEvening={() => setEveningMode((v) => !v)}
        onUnlocked={handleGateUnlocked}
      />
    );
  }

  return (
    <div
      className={`relative min-h-screen flex flex-col transition-all duration-700 overflow-x-hidden ${
        eveningMode
          ? "desk-wood-evening text-amber-50"
          : "desk-wood-day text-stone-900"
      }`}
    >
      {/* Main Content Container (extra bottom padding on mobile for floating app tab bar) */}
      <div className="relative z-10 mx-auto flex flex-1 w-full max-w-7xl flex-col px-3 sm:px-6 pt-3 sm:pt-4 pb-24 md:pb-10">
        {/* Top Translucent Navigation Bar */}
        <header className="sticky top-2.5 sm:top-3 z-30 mx-auto w-full rounded-2xl bg-[#fffaf2]/92 backdrop-blur-md px-3 sm:px-3.5 py-2 sm:py-2.5 shadow-[0_12px_32px_-10px_rgba(38,22,10,0.28)] border border-amber-950/10">
          <div className="flex items-center justify-between gap-2">
            {/* Brand -> returns to 2-Album Index */}
            <button
              type="button"
              onClick={() => {
                setActiveView("index");
                setSelectedCircleSlug("all");
                setSearchQuery("");
                setMobileSearchOpen(false);
              }}
              className="flex items-center gap-2 sm:gap-2.5 text-left group min-w-0"
            >
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-amber-900/10 text-amber-900 group-hover:bg-amber-900/15 transition-colors">
                <Camera className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-serif text-base sm:text-xl font-bold leading-none text-stone-900 truncate">
                  BSIT Friends
                </h1>
                <p className="text-[10px] font-medium text-stone-500 mt-0.5 hidden sm:block">
                  Class Digital Albums
                </p>
              </div>
            </button>

            {/* Desktop Primary Navigation: Album Index | Solo Album | Groufie Album */}
            <nav
              aria-label="Album selector"
              className="hidden md:flex items-center justify-center rounded-xl bg-stone-200/75 p-1"
            >
              <button
                type="button"
                onClick={() => switchView("index")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all ${
                  activeView === "index"
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Library className="h-3.5 w-3.5" />
                Album Index
              </button>
              <button
                type="button"
                onClick={() => switchView("solo")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all ${
                  activeView === "solo"
                    ? "bg-white text-emerald-900 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Solo Album
              </button>
              <button
                type="button"
                onClick={() => switchView("groufie")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all ${
                  activeView === "groufie" || activeView === "desk"
                    ? "bg-white text-[#9c4221] shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {activeView === "desk" ? (
                  <Sparkles className="h-3.5 w-3.5" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
                Groufie Album
              </button>
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Desktop Search */}
              <div className="relative hidden lg:block w-44 xl:w-52">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search friend or #tag..."
                  className="w-full rounded-full border border-stone-200 bg-white/90 py-1.5 pl-8 pr-7 text-xs text-stone-800 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {/* Mobile/Tablet Search Toggle */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label="Search friends or hashtags"
                className={`flex lg:hidden h-8 w-8 items-center justify-center rounded-full transition-colors ${
                  mobileSearchOpen || searchQuery
                    ? "bg-amber-700 text-white"
                    : "bg-stone-200/75 text-stone-700 hover:bg-amber-100"
                }`}
              >
                <Search className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setEveningMode((v) => !v)}
                title={
                  eveningMode
                    ? "Switch to sunlit warm wood desk"
                    : "Switch to cozy evening lamp & fairy lights"
                }
                aria-label="Toggle cozy evening desk lighting"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-200/75 text-stone-700 hover:bg-amber-100 hover:text-amber-900 transition-colors"
              >
                {eveningMode ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <LampDesk className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                title={soundEnabled ? "Mute album SFX" : "Enable paper-flip SFX"}
                aria-label="Toggle page flip sound effects"
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-stone-200/75 text-stone-700 hover:bg-amber-100 hover:text-amber-900 transition-colors"
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>

              {soloTokens.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStatusDrawerOpen(true)}
                  title="Check status of your submitted Solo photos"
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-100 hover:bg-emerald-200 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">My Solos</span>
                  <span className="rounded-full bg-emerald-700 px-1.5 text-[10px] text-white">
                    {soloTokens.length}
                  </span>
                </button>
              )}

              <Link
                href="/admin"
                title="Admin Solo Verification Studio"
                className="inline-flex items-center gap-1 rounded-full bg-stone-200/75 hover:bg-stone-300/80 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition-colors"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                <span className="hidden xl:inline">Verify</span>
              </Link>

              <button
                type="button"
                onClick={handleLockAlbum}
                title="Lock BSIT Friends (return to passkey screen)"
                aria-label="Lock album"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-200/75 text-stone-700 hover:bg-rose-100 hover:text-rose-700 transition-colors"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>

              {/* Desktop Upload CTA (Mobile uses floating bottom app bar Upload CTA) */}
              <button
                type="button"
                onClick={() =>
                  handleOpenUpload(activeView === "solo" ? "SOLO" : "GROUFIE")
                }
                className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#d96d43] hover:bg-[#c55d34] px-3.5 py-2 text-sm font-semibold text-white shadow-md transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Upload Photo</span>
              </button>
            </div>
          </div>

          {/* Expandable Mobile/Tablet Search Input */}
          <AnimatePresence>
            {mobileSearchOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden lg:hidden"
              >
                <div className="relative mt-2.5 pt-2 border-t border-stone-200/80">
                  <Search className="pointer-events-none absolute left-3 top-[60%] h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (activeView === "index" && e.target.value.trim()) {
                        setActiveView("solo");
                      }
                    }}
                    placeholder="Search classmate name, caption, or #circle..."
                    autoFocus
                    className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-9 pr-9 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-[60%] -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* Circle of Friends Hybrid Hashtag Filter Bar (shown inside albums, hidden on landing page) */}
        {activeView !== "index" && (
          <section
            aria-label="Filter by Circle of Friends"
            className="mt-4 mb-6 flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar py-1 px-1"
          >
            <button
              type="button"
              onClick={() => setSelectedCircleSlug("all")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all shadow-xs ${
                selectedCircleSlug === "all"
                  ? "bg-[#b96635] text-white shadow-md"
                  : "bg-[#fffaf2]/88 text-stone-800 hover:bg-white border border-amber-950/10"
              }`}
            >
              #All (
              {activeView === "solo"
                ? photos.filter((p) => p.type === "SOLO").length
                : photos.filter((p) => p.type === "GROUFIE").length}
              )
            </button>

            {visibleFilterTags.map((tag) => {
              const active = selectedCircleSlug === tag.slug;
              const scopedCount = photos.filter(
                (p) =>
                  (activeView === "solo"
                    ? p.type === "SOLO"
                    : p.type === "GROUFIE") &&
                  p.tags.some((t) => t.slug === tag.slug)
              ).length;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => handleTagClick(tag.slug)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-all shadow-xs ${
                    active
                      ? "bg-[#b96635] text-white font-semibold shadow-md"
                      : "bg-[#fffaf2]/88 text-stone-800 hover:bg-white border border-amber-950/10"
                  }`}
                >
                  {tag.label}
                  {scopedCount > 0 && (
                    <span
                      className={`ml-1.5 text-[11px] ${
                        active ? "text-amber-100" : "text-stone-400"
                      }`}
                    >
                      {scopedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </section>
        )}

        {/* Active Search / Filter Notice */}
        {activeView !== "index" &&
          (selectedCircleSlug !== "all" || searchQuery.trim()) && (
            <div className="mb-4 flex items-center justify-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-stone-950/45 backdrop-blur-sm px-3.5 py-1 text-xs font-medium text-amber-50 border border-white/15">
                Showing{" "}
                {activeView === "solo"
                  ? soloPhotos.length
                  : groufiePhotos.length}{" "}
                {(activeView === "solo"
                  ? soloPhotos.length
                  : groufiePhotos.length) === 1
                  ? "memory"
                  : "memories"}
                {activeCircleTag ? ` in ${activeCircleTag.label}` : ""}
                {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ""}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCircleSlug("all");
                    setSearchQuery("");
                  }}
                  className="ml-1 underline hover:text-amber-200"
                >
                  Reset
                </button>
              </span>
            </div>
          )}

        {/* Main Workspace Stage — vertically centered on the cozy desk */}
        <main
          className={`flex-1 flex flex-col ${
            activeView === "desk" ? "pt-2" : "justify-center py-4"
          }`}
        >
          <AnimatePresence mode="wait">
            {activeView === "index" && (
              <motion.div
                key="index"
                initial={{ scale: 0.92, y: 18 }}
                animate={{ scale: 1, y: 0 }}
                exit={{}}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              >
                <AlbumIndex
                  solos={soloPhotos}
                  groufies={groufiePhotos}
                  activeCircleLabel={activeCircleTag?.label || null}
                  onOpenSoloAlbum={() => switchView("solo")}
                  onOpenGroufieAlbum={() => switchView("groufie")}
                  onOpenGroufieDesk={() => switchView("desk")}
                  onOpenUpload={handleOpenUpload}
                />
              </motion.div>
            )}

            {activeView === "solo" && (
              <motion.div
                key="solo"
                initial={
                  prevView === "groufie" || prevView === "desk"
                    ? { x: "-105vw", rotate: -4 }
                    : { x: 0, rotate: 0 }
                }
                animate={{ x: 0, rotate: 0 }}
                exit={{ x: "-105vw", rotate: -4 }}
                transition={{ duration: 0.38, ease: [0.32, 0.0, 0.18, 1.0] }}
              >
                <FlipBookAlbum
                  photos={filteredPhotos}
                  albumKind="solo"
                  activeCircleLabel={activeCircleTag?.label || null}
                  soundEnabled={soundEnabled}
                  newlyUploadedId={newlyUploadedId}
                  animateOpen={
                    typeof window === "undefined" || window.innerWidth >= 768
                  }
                  onSelectPhoto={(photo) => setLightboxPhotos([photo])}
                  onSelectSoloGroup={(group) => setLightboxPhotos(group.photos)}
                  onTagClick={handleTagClick}
                  onOpenUpload={() => handleOpenUpload("SOLO")}
                  onBackToIndex={() => switchView("index")}
                />
              </motion.div>
            )}

            {activeView === "groufie" && (
              <motion.div
                key="groufie"
                initial={
                  prevView === "solo"
                    ? { x: "105vw", rotate: 4 }
                    : { x: 0, rotate: 0 }
                }
                animate={{ x: 0, rotate: 0 }}
                exit={{ x: "105vw", rotate: 4 }}
                transition={{ duration: 0.38, ease: [0.32, 0.0, 0.18, 1.0] }}
              >
                <FlipBookAlbum
                  photos={filteredPhotos}
                  albumKind="groufie"
                  activeCircleLabel={activeCircleTag?.label || null}
                  soundEnabled={soundEnabled}
                  newlyUploadedId={newlyUploadedId}
                  animateOpen={
                    typeof window === "undefined" || window.innerWidth >= 768
                  }
                  onSelectPhoto={(photo) => setLightboxPhotos([photo])}
                  onTagClick={handleTagClick}
                  onOpenUpload={() => handleOpenUpload("GROUFIE")}
                  onBackToIndex={() => switchView("index")}
                  onSwitchToDesk={() => switchView("desk")}
                />
              </motion.div>
            )}

            {activeView === "desk" && (
              <motion.div
                key="desk"
                initial={{ y: 24, scale: 0.96 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ x: "105vw", rotate: 4 }}
                transition={{ duration: 0.34, ease: [0.32, 0.0, 0.18, 1.0] }}
              >
                <PolaroidDesk
                  photos={groufiePhotos}
                  activeCircleLabel={activeCircleTag?.label || null}
                  newlyUploadedId={newlyUploadedId}
                  onSelectPhoto={(photo) => setLightboxPhotos([photo])}
                  onTagClick={handleTagClick}
                  onOpenUpload={() => handleOpenUpload("GROUFIE")}
                  onBackToIndex={() => switchView("index")}
                  onSwitchToBook={() => switchView("groufie")}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Modals & Drawers */}
      <PolaroidLightbox
        photos={lightboxPhotos}
        onClose={() => setLightboxPhotos([])}
        onTagClick={handleTagClick}
      />

      <UploadModal
        open={uploadOpen}
        defaultType={uploadDefaultType}
        classAuthenticated={classAuthenticated}
        tags={tags}
        existingSoloNames={existingSoloNames}
        soundEnabled={soundEnabled}
        onClose={() => setUploadOpen(false)}
        onAuthenticated={() => {
          setClassAuthenticated(true);
          showToast("Class passcode unlocked! You can now upload photos.");
        }}
        onLocked={handleLockAlbum}
        onUploaded={handleUploaded}
      />

      <SubmissionStatusDrawer
        open={statusDrawerOpen}
        tokens={soloTokens}
        onClose={() => setStatusDrawerOpen(false)}
        onApprovedDetected={refreshData}
      />

      {/* Floating Mobile App Bottom Tab Bar (thumb-friendly navigation on phones) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 mx-auto max-w-md rounded-2xl bg-[#fffaf2]/95 backdrop-blur-lg px-2 py-1.5 shadow-[0_12px_34px_-6px_rgba(24,12,4,0.45)] border border-amber-950/15"
      >
        <div className="grid grid-cols-4 items-center gap-1">
          <button
            type="button"
            onClick={() => switchView("index")}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              activeView === "index"
                ? "bg-amber-900/10 text-stone-950"
                : "text-stone-500"
            }`}
          >
            <Library className="h-4 w-4" />
            <span>Index</span>
          </button>

          <button
            type="button"
            onClick={() => switchView("solo")}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              activeView === "solo"
                ? "bg-emerald-100/90 text-emerald-900"
                : "text-stone-500"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Solo</span>
          </button>

          <button
            type="button"
            onClick={() => switchView("groufie")}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
              activeView === "groufie" || activeView === "desk"
                ? "bg-orange-100/90 text-[#9c4221]"
                : "text-stone-500"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Groufie</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleOpenUpload(activeView === "solo" ? "SOLO" : "GROUFIE")
            }
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-[#d96d43] active:scale-95 py-1.5 text-[11px] font-bold text-white shadow-sm transition-transform"
          >
            <Plus className="h-4 w-4" />
            <span>Upload</span>
          </button>
        </div>
      </nav>

      {/* Toast Notification (lifted above bottom tab bar on mobile) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="fixed bottom-20 md:bottom-5 left-1/2 z-50 -translate-x-1/2 w-[92vw] max-w-md rounded-2xl bg-stone-900/95 px-4 py-3 text-center text-xs sm:text-sm font-medium text-amber-50 shadow-2xl border border-amber-200/20"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
