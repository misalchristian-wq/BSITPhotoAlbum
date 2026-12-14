"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Camera,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type { PhotoDTO } from "@/lib/types";

interface AlbumIndexProps {
  solos: PhotoDTO[];
  groufies: PhotoDTO[];
  activeCircleLabel: string | null;
  onOpenSoloAlbum: () => void;
  onOpenGroufieAlbum: () => void;
  onOpenGroufieDesk: () => void;
  onOpenUpload: (type: "SOLO" | "GROUFIE") => void;
}

interface PhysicalAlbumBookProps {
  kind: "solo" | "groufie";
  title: string;
  subtitle: string;
  badgeText: string;
  countLabel: string;
  photos: PhotoDTO[];
  restingTilt: number;
  launchState: "idle" | "selected" | "dismissed";
  isDesktop: boolean;
  onOpen: () => void;
  onSecondaryAction: () => void;
  secondaryLabel: string;
  secondaryIcon: React.ReactNode;
}

function PhysicalAlbumBook({
  kind,
  title,
  subtitle,
  badgeText,
  countLabel,
  photos,
  restingTilt,
  launchState,
  isDesktop,
  onOpen,
  onSecondaryAction,
  secondaryLabel,
  secondaryIcon,
}: PhysicalAlbumBookProps) {
  const [hovered, setHovered] = useState(false);
  const [coverIndex, setCoverIndex] = useState(0);
  const isSolo = kind === "solo";

  const isSelected = launchState === "selected";
  const isDismissed = launchState === "dismissed";
  const isLaunching = launchState !== "idle";

  // Keep coverIndex valid whenever filtered photo list changes
  useEffect(() => {
    setCoverIndex((prev) => (photos.length > 0 ? prev % photos.length : 0));
  }, [photos.length]);

  // Randomize album cover photo every 2.4s–3.0s (staggered per album) with smooth cross-fade
  useEffect(() => {
    if (photos.length <= 1 || isLaunching) return;

    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleNext = () => {
      // Solo and Groufie slightly staggered so both books feel naturally alive
      const baseMs = isSolo ? 2400 : 2700;
      const jitterMs = Math.floor(Math.random() * 550);
      timeoutId = setTimeout(() => {
        setCoverIndex((prev) => {
          if (photos.length <= 1) return 0;
          let next = prev;
          while (next === prev) {
            next = Math.floor(Math.random() * photos.length);
          }
          return next;
        });
        scheduleNext();
      }, baseMs + jitterMs);
    };

    scheduleNext();
    return () => clearTimeout(timeoutId);
  }, [photos.length, isLaunching, isSolo]);

  const coverPhoto = photos[coverIndex] || photos[0] || null;
  const secondaryPhotos = photos
    .filter((p) => p.id !== coverPhoto?.id)
    .slice(0, 3);
  const scatteredBehind = photos.slice(0, 4);

  // Swipe the other album cleanly off-screen (left or right),
  // while gliding the clicked album straight to the center of the desk!
  const containerAnimate = isDismissed
    ? {
        x: isSolo ? "-115vw" : "115vw",
        rotate: isSolo ? -14 : 14,
        scale: 0.92,
      }
    : isSelected
    ? {
        x: isDesktop ? (isSolo ? "53%" : "-53%") : 0,
        y: isDesktop ? -6 : 0,
        rotate: 0,
        scale: isDesktop ? 1.18 : 1.06,
      }
    : {
        x: 0,
        y: 0,
        rotate: 0,
        scale: 1,
      };

  return (
    <motion.div
      animate={containerAnimate}
      transition={{
        duration: isDismissed ? 0.44 : 0.42,
        ease: [0.32, 0.0, 0.18, 1.0],
      }}
      className={`relative flex w-full flex-col items-center py-6 px-2 sm:px-6 ${
        isSelected ? "z-30" : "z-10"
      }`}
    >
      {/* Scattered loose printed photos peeking around the album on the wooden desk */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        {scatteredBehind.map((photo, idx) => {
          const layouts = [
            {
              pos: "-top-1 left-2 sm:left-2",
              rot: -12,
              hoverX: -8,
              hoverY: -6,
            },
            {
              pos: "-top-2 right-2 sm:right-4",
              rot: 10,
              hoverX: 8,
              hoverY: -6,
            },
            {
              pos: "bottom-10 left-1 sm:left-1",
              rot: 8,
              hoverX: -10,
              hoverY: 6,
            },
            {
              pos: "bottom-8 right-1 sm:right-2",
              rot: -10,
              hoverX: 10,
              hoverY: 6,
            },
          ];
          const cfg = layouts[idx % layouts.length];
          return (
            <motion.div
              key={photo.id}
              animate={
                isSelected
                  ? {
                      rotate: 0,
                      x: 0,
                      y: 0,
                      scale: 0.65,
                    }
                  : {
                      rotate: cfg.rot,
                      x: hovered && !isLaunching ? cfg.hoverX : 0,
                      y: hovered && !isLaunching ? cfg.hoverY : 0,
                      scale: 1,
                    }
              }
              transition={{ type: "spring", stiffness: 220, damping: 22 }}
              className={`absolute ${cfg.pos} w-24 sm:w-28 rounded-[2px] bg-[#fffefb] p-1 pb-3 shadow-[0_8px_20px_rgba(28,16,8,0.34)] border border-stone-200/90`}
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-stone-200">
                <img
                  src={photo.imageUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Physical 3D Closed Hardcover Photo Album */}
      <motion.div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!isLaunching) onOpen();
        }}
        onKeyDown={(e) => {
          if (!isLaunching && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onOpen();
          }
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        animate={{
          rotate: isSelected ? 0 : hovered && !isLaunching ? 0 : restingTilt,
          y: isSelected ? 0 : hovered && !isLaunching ? -8 : 0,
          scale: isSelected ? 1 : hovered && !isLaunching ? 1.02 : 1,
        }}
        transition={{ type: "spring", stiffness: 250, damping: 22 }}
        className="group relative z-10 w-full max-w-[300px] sm:max-w-[400px] cursor-pointer select-none focus:outline-none"
      >
        {/* Deep Desk Cast Shadow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-x-2 -bottom-4 top-5 rounded-xl bg-stone-950/45 blur-xl transition-all duration-300 ${
            hovered || isSelected
              ? "opacity-75 translate-y-2 scale-[1.03]"
              : "opacity-55"
          }`}
        />

        {/* Silk Bookmark Ribbon sticking out the bottom */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-7 right-14 z-0 h-11 w-5 shadow-md transition-transform duration-300 ${
            hovered ? "translate-y-1.5 rotate-2" : ""
          } ${isSolo ? "bg-[#3f7a5e]" : "bg-[#c9562e]"}`}
          style={{
            clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)",
          }}
        />

        {/* Back Hardcover Board + Thick Layered Page Block */}
        <div className="relative rounded-l-[7px] rounded-r-[4px] pb-[15px] pr-[11px] bg-[#1a1310] shadow-[0_18px_34px_-8px_rgba(24,13,6,0.55)]">
          {/* Right stacked paper edge */}
          <div
            aria-hidden="true"
            className="album-page-block-right pointer-events-none absolute top-[5px] bottom-[15px] right-[3px] w-[9px] rounded-r-[1px]"
          />

          {/* Bottom stacked paper edge */}
          <div
            aria-hidden="true"
            className="album-page-block-bottom pointer-events-none absolute left-[38px] right-[4px] bottom-[4px] h-[12px] rounded-bl-[2px] rounded-br-[2px]"
          />

          {/* Curved dark leather spine foot cap */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-0 bottom-0 h-[16px] w-[42px] rounded-bl-[7px] ${
              isSolo ? "album-spine-emerald" : "album-spine-leather"
            }`}
          />

          {/* Inner first cream page (peeks out when front cover cracks open on hover!) */}
          <div className="paper-cream absolute inset-0 bottom-[15px] right-[11px] left-[36px] rounded-r-[3px] border border-stone-300/70 flex flex-col items-end justify-center pr-4 text-right">
            <p className="font-hand text-lg text-stone-500">
              Click to flip open →
            </p>
          </div>

          {/* 3D Front Hardcover Board */}
          <div className="book-perspective relative">
            <motion.div
              animate={{
                rotateY: isSelected ? -24 : hovered && !isLaunching ? -14 : 0,
              }}
              transition={{ type: "spring", stiffness: 240, damping: 24 }}
              style={{ transformOrigin: "left center" }}
              className="relative flex aspect-[10/9] w-full overflow-hidden rounded-l-[6px] rounded-r-[3px] shadow-[3px_4px_12px_rgba(18,10,5,0.42)] border border-black/25"
            >
              {/* Left Stitched Leather Spine + Hinge Groove */}
              <div
                className={`relative w-[42px] sm:w-[46px] shrink-0 flex flex-col items-center justify-between py-5 ${
                  isSolo ? "album-spine-emerald" : "album-spine-leather"
                }`}
              >
                <span className="h-[2px] w-7 rounded-full bg-amber-200/30 shadow-xs" />
                <span
                  style={{ writingMode: "vertical-rl" }}
                  className="rotate-180 font-serif text-[10px] tracking-[0.22em] uppercase text-amber-100/75 font-semibold"
                >
                  BSIT · {isSolo ? "SOLO" : "GROUFIE"}
                </span>
                <span className="h-[2px] w-7 rounded-full bg-amber-200/30 shadow-xs" />

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 right-0 w-[6px] bg-gradient-to-r from-black/55 via-white/15 to-black/35"
                />
              </div>

              {/* Front Cover Face — Glossy Full-Bleed Photo Album Cover with Randomized Cross-Fade */}
              <div className="relative flex-1 overflow-hidden bg-[#f4ede1]">
                {coverPhoto ? (
                  <AnimatePresence initial={false} mode="sync">
                    <motion.img
                      key={coverPhoto.id}
                      src={coverPhoto.imageUrl}
                      alt={title}
                      initial={{ opacity: 0, scale: 1.05 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.85, ease: "easeInOut" }}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </AnimatePresence>
                ) : (
                  <div
                    className={`flex h-full w-full flex-col items-center justify-center ${
                      isSolo
                        ? "bg-gradient-to-br from-[#355446] to-[#1f342b] text-emerald-100"
                        : "bg-gradient-to-br from-[#7c4330] to-[#492217] text-amber-100"
                    }`}
                  >
                    {isSolo ? (
                      <Users className="h-14 w-14 opacity-70" />
                    ) : (
                      <Camera className="h-14 w-14 opacity-70" />
                    )}
                    <p className="mt-2 text-xs opacity-80">
                      Empty album — add first photo!
                    </p>
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/55 via-black/12 to-white/25"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-y-10 -left-10 w-1/2 rotate-12 bg-gradient-to-r from-transparent via-white/18 to-transparent transition-transform duration-700 group-hover:translate-x-[160%]"
                />

                {/* Metallic Brass/Silver Corner Protectors */}
                <div
                  aria-hidden="true"
                  className="album-corner-metal pointer-events-none absolute top-0 right-0 z-20 h-6 w-6"
                  style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%)" }}
                />
                <div
                  aria-hidden="true"
                  className="album-corner-metal pointer-events-none absolute bottom-0 right-0 z-20 h-6 w-6"
                  style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
                />

                {/* Top Cover Badge & Count */}
                <div className="absolute top-3 left-3 right-7 z-10 flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full backdrop-blur-md px-2.5 py-1 text-[10px] font-bold tracking-wide shadow-sm border ${
                      isSolo
                        ? "bg-emerald-950/65 text-emerald-100 border-emerald-300/35"
                        : "bg-stone-950/60 text-amber-100 border-amber-300/35"
                    }`}
                  >
                    {isSolo ? (
                      <ShieldCheck className="h-3 w-3 text-emerald-300" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-amber-300" />
                    )}
                    {badgeText}
                  </span>

                  <span className="rounded-full bg-black/50 backdrop-blur-md px-2.5 py-0.5 text-[11px] font-semibold text-white border border-white/20">
                    {countLabel}
                  </span>
                </div>

                {/* Mini Polaroid stack watermark preview */}
                {secondaryPhotos.length > 0 && (
                  <div className="pointer-events-none absolute top-12 right-3.5 z-10 flex -space-x-2.5">
                    {secondaryPhotos.map((p, i) => (
                      <div
                        key={p.id}
                        style={{ transform: `rotate(${(i - 1) * 6}deg)` }}
                        className="h-10 w-9 rounded-[2px] bg-[#fffefb] p-0.5 pb-1.5 shadow-md border border-stone-200"
                      >
                        <img
                          src={p.imageUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Embossed Album Bookplate Title on Lower Cover */}
                <div className="absolute inset-x-3.5 bottom-3.5 z-10">
                  <div className="rounded-xl bg-[#fffaf2]/92 backdrop-blur-md px-4 py-3 shadow-lg border border-amber-900/15">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-800/80">
                          BSIT Friends
                        </p>
                        <h3 className="font-serif text-xl sm:text-2xl font-bold leading-tight text-stone-900">
                          {title}
                        </h3>
                        <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                          {subtitle}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-transform group-hover:translate-x-0.5 ${
                          isSolo ? "bg-emerald-700" : "bg-[#d96d43]"
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Open
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Quick-action pills beneath each album (slide smoothly away once clicked) */}
      <motion.div
        animate={isLaunching ? { y: 18, scale: 0.9, opacity: 0 } : { y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="relative z-10 mt-6 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => {
            if (!isLaunching) onOpen();
          }}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-md transition-all hover:scale-105 ${
            isSolo
              ? "bg-[#2a4539] hover:bg-[#1f342b]"
              : "bg-[#7c4330] hover:bg-[#633223]"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Open {title}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!isLaunching) onSecondaryAction();
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/92 hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-800 shadow-sm border border-stone-900/10 transition-colors"
        >
          {secondaryIcon}
          {secondaryLabel}
        </button>
      </motion.div>
    </motion.div>
  );
}

export function AlbumIndex({
  solos,
  groufies,
  activeCircleLabel,
  onOpenSoloAlbum,
  onOpenGroufieAlbum,
  onOpenGroufieDesk,
  onOpenUpload,
}: AlbumIndexProps) {
  const [launching, setLaunching] = useState<"solo" | "groufie" | null>(null);
  const [isDesktop, setIsDesktop] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024);
    check();
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("resize", check);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerOpen = (kind: "solo" | "groufie") => {
    if (launching) return;
    // On mobile (<768px), open immediately with no swipe/zoom delay
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      if (kind === "solo") {
        onOpenSoloAlbum();
      } else {
        onOpenGroufieAlbum();
      }
      return;
    }
    setLaunching(kind);
    timerRef.current = setTimeout(() => {
      if (kind === "solo") {
        onOpenSoloAlbum();
      } else {
        onOpenGroufieAlbum();
      }
    }, 400);
  };

  return (
    <div className="mx-auto w-full max-w-5xl flex flex-col items-center justify-center">
      {/* Subtle desk title pill directly above the two physical photo albums */}
      <motion.div
        animate={launching ? { y: -24, opacity: 0 } : { y: 0, opacity: 1 }}
        transition={{ duration: 0.22 }}
        className="mb-4 text-center"
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-[#fffaf2]/90 backdrop-blur-md px-5 py-1.5 shadow-md border border-amber-950/15">
          <BookOpen className="h-4 w-4 text-amber-800" />
          <span className="font-serif text-sm sm:text-base font-bold text-stone-900">
            Choose an Album to Open
          </span>
          {activeCircleLabel && (
            <span className="rounded-full bg-[#b96635] px-2.5 py-0.5 text-xs font-semibold text-white">
              {activeCircleLabel}
            </span>
          )}
        </span>
      </motion.div>

      {/* Two Physical Hardcover Photo Albums Centered on the Cozy Desk */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center justify-items-center">
        <PhysicalAlbumBook
          kind="solo"
          title="Solo Album"
          subtitle="Verified 1-person classmate portraits"
          badgeText="Human Verified · 1 Person"
          countLabel={`${solos.length} ${solos.length === 1 ? "Solo" : "Solos"}`}
          photos={solos}
          restingTilt={-2}
          launchState={
            launching === "solo"
              ? "selected"
              : launching === "groufie"
              ? "dismissed"
              : "idle"
          }
          isDesktop={isDesktop}
          onOpen={() => triggerOpen("solo")}
          onSecondaryAction={() => onOpenUpload("SOLO")}
          secondaryLabel="+ Submit Solo"
          secondaryIcon={<ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />}
        />

        <PhysicalAlbumBook
          kind="groufie"
          title="Groufie Album"
          subtitle="Instant handheld Polaroid barkada prints"
          badgeText="Instant Polaroids"
          countLabel={`${groufies.length} ${
            groufies.length === 1 ? "Groufie" : "Groufies"
          }`}
          photos={groufies}
          restingTilt={2}
          launchState={
            launching === "groufie"
              ? "selected"
              : launching === "solo"
              ? "dismissed"
              : "idle"
          }
          isDesktop={isDesktop}
          onOpen={() => triggerOpen("groufie")}
          onSecondaryAction={onOpenGroufieDesk}
          secondaryLabel="Polaroid Desk"
          secondaryIcon={<LayoutGrid className="h-3.5 w-3.5 text-[#d96d43]" />}
        />
      </div>
    </div>
  );
}
