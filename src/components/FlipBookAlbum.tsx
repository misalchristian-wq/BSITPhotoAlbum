"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type { PhotoDTO } from "@/lib/types";
import { PolaroidCard } from "./PolaroidCard";
import {
  SoloPersonStack,
  groupSolosByPerson,
  type SoloPersonGroup,
} from "./SoloPersonStack";
import { playBookOpenSound, playPageFlipSound } from "@/lib/sound";

type AlbumKind = "solo" | "groufie";

interface FlipBookAlbumProps {
  photos: PhotoDTO[];
  albumKind: AlbumKind;
  activeCircleLabel: string | null;
  soundEnabled: boolean;
  newlyUploadedId: string | null;
  animateOpen?: boolean;
  onSelectPhoto: (photo: PhotoDTO) => void;
  onSelectSoloGroup?: (group: SoloPersonGroup) => void;
  onTagClick: (slug: string) => void;
  onOpenUpload: (defaultType?: "SOLO" | "GROUFIE") => void;
  onBackToIndex: () => void;
  onSwitchToDesk?: () => void;
}

interface AlbumPageData {
  id: string;
  kind: "album-cover" | "solo-page" | "groufie-page" | "closing-page";
  title?: string;
  subtitle?: string;
  photos: PhotoDTO[];
  soloGroups?: SoloPersonGroup[];
  pageNumber: number;
}

interface AlbumSpread {
  left: AlbumPageData;
  right: AlbumPageData;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

export function FlipBookAlbum({
  photos,
  albumKind,
  activeCircleLabel,
  soundEnabled,
  newlyUploadedId,
  animateOpen = true,
  onSelectPhoto,
  onSelectSoloGroup,
  onTagClick,
  onOpenUpload,
  onBackToIndex,
  onSwitchToDesk,
}: FlipBookAlbumProps) {
  const isSolo = albumKind === "solo";

  const albumPhotos = useMemo(
    () =>
      photos.filter((p) => (isSolo ? p.type === "SOLO" : p.type === "GROUFIE")),
    [photos, isSolo]
  );

  const soloGroups = useMemo(
    () => (isSolo ? groupSolosByPerson(albumPhotos) : []),
    [albumPhotos, isSolo]
  );

  const coverPhoto = albumPhotos[0] || null;
  const [isOpening, setIsOpening] = useState(animateOpen);

  useEffect(() => {
    if (!animateOpen) {
      setIsOpening(false);
      return;
    }
    setIsOpening(true);
    if (soundEnabled) {
      const soundTimer = setTimeout(() => {
        playBookOpenSound();
      }, 110);
      return () => clearTimeout(soundTimer);
    }
  }, [albumKind, animateOpen, soundEnabled]);

  const spreads: AlbumSpread[] = useMemo(() => {
    const pages: AlbumPageData[] = [];
    let pageNo = 1;

    if (isSolo) {
      // Dedicated spotlight: 1 person per page (2 classmates per 2-page spread!)
      const groupChunks = chunkArray(soloGroups, 1);
      if (groupChunks.length === 0) {
        pages.push({
          id: "solo-empty-0",
          kind: "solo-page",
          title: "Solo Album",
          subtitle: "Human-verified 1-person portraits",
          photos: [],
          soloGroups: [],
          pageNumber: pageNo++,
        });
      } else {
        groupChunks.forEach((chunk, idx) => {
          pages.push({
            id: `solo-page-${idx}`,
            kind: "solo-page",
            title: "Solo Spotlight",
            subtitle:
              chunk[0].photos.length > 1
                ? "Click the fanned stack to browse all their solo shots"
                : "Human-verified 1-person portrait",
            photos: chunk.flatMap((g) => g.photos),
            soloGroups: chunk,
            pageNumber: pageNo++,
          });
        });
      }
    } else {
      // 2 roomy Polaroid groufies per page so captions never clip
      const chunks = chunkArray(albumPhotos, 2);
      if (chunks.length === 0) {
        pages.push({
          id: "groufie-empty-0",
          kind: "groufie-page",
          title: "Groufie Album",
          subtitle: "Instant handheld Polaroid memories",
          photos: [],
          pageNumber: pageNo++,
        });
      } else {
        chunks.forEach((chunk, idx) => {
          pages.push({
            id: `groufie-page-${idx}`,
            kind: "groufie-page",
            title: idx === 0 ? "Groufies" : "Polaroid Memories",
            subtitle:
              idx === 0
                ? "Instant handheld Polaroid prints"
                : `Barkada Moments · Page ${idx + 1}`,
            photos: chunk,
            pageNumber: pageNo++,
          });
        });
      }
    }

    if (pages.length % 2 !== 0) {
      pages.push({
        id: "closing-page",
        kind: "closing-page",
        photos: [],
        pageNumber: pageNo++,
      });
    }

    const built: AlbumSpread[] = [];
    for (let i = 0; i < pages.length; i += 2) {
      built.push({ left: pages[i], right: pages[i + 1] });
    }
    return built;
  }, [albumPhotos, soloGroups, isSolo]);

  // Flattened list of real pages for the mobile single-page 3D flip-book
  const mobilePages: AlbumPageData[] = useMemo(() => {
    const all = spreads.flatMap((s) => [s.left, s.right]);
    const real = all.filter((p) => p.kind !== "closing-page");
    return real.length > 0 ? real : [all[0]];
  }, [spreads]);

  const [spreadIndex, setSpreadIndex] = useState(0);
  const [mobilePageIndex, setMobilePageIndex] = useState(0);
  const [mobileDirection, setMobileDirection] = useState<1 | -1>(1);
  const [flipState, setFlipState] = useState<{
    direction: "next" | "prev";
    fromIndex: number;
    toIndex: number;
  } | null>(null);

  const dragStartX = useRef<number | null>(null);
  const mobileDragStartX = useRef<number | null>(null);

  useEffect(() => {
    setFlipState(null);
    setSpreadIndex(0);
    setMobilePageIndex(0);
  }, [albumKind, activeCircleLabel]);

  useEffect(() => {
    setFlipState(null);
    setSpreadIndex((prev) =>
      prev >= spreads.length ? Math.max(0, spreads.length - 1) : prev
    );
  }, [spreads.length]);

  useEffect(() => {
    setMobilePageIndex((prev) =>
      prev >= mobilePages.length ? Math.max(0, mobilePages.length - 1) : prev
    );
  }, [mobilePages.length]);

  const canGoPrev = spreadIndex > 0 && !flipState;
  const canGoNext = spreadIndex < spreads.length - 1 && !flipState;

  const canMobilePrev = mobilePageIndex > 0;
  const canMobileNext = mobilePageIndex < mobilePages.length - 1;

  const triggerMobileFlip = useCallback(
    (direction: "next" | "prev") => {
      const target =
        direction === "next" ? mobilePageIndex + 1 : mobilePageIndex - 1;
      if (target < 0 || target >= mobilePages.length) return;
      if (soundEnabled) {
        playPageFlipSound();
      }
      setMobileDirection(direction === "next" ? 1 : -1);
      setMobilePageIndex(target);
    },
    [mobilePageIndex, mobilePages.length, soundEnabled]
  );

  const triggerFlip = useCallback(
    (direction: "next" | "prev") => {
      if (flipState) return;
      const target = direction === "next" ? spreadIndex + 1 : spreadIndex - 1;
      if (target < 0 || target >= spreads.length) return;

      if (soundEnabled) {
        playPageFlipSound();
      }
      setFlipState({ direction, fromIndex: spreadIndex, toIndex: target });
    },
    [flipState, spreadIndex, spreads.length, soundEnabled]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        triggerFlip("next");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        triggerFlip("prev");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerFlip]);

  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (delta < -60) triggerFlip("next");
    if (delta > 60) triggerFlip("prev");
  };

  const safeIndex = Math.min(spreadIndex, spreads.length - 1);
  const safeMobileIndex = Math.min(mobilePageIndex, mobilePages.length - 1);
  const currentMobilePage = mobilePages[safeMobileIndex];

  const handleMobilePointerDown = (e: React.PointerEvent) => {
    mobileDragStartX.current = e.clientX;
  };

  const handleMobilePointerUp = (e: React.PointerEvent) => {
    if (mobileDragStartX.current === null) return;
    const delta = e.clientX - mobileDragStartX.current;
    mobileDragStartX.current = null;
    if (delta < -45) triggerMobileFlip("next");
    if (delta > 45) triggerMobileFlip("prev");
  };

  const baseLeftPage =
    flipState?.direction === "prev"
      ? spreads[flipState.toIndex].left
      : spreads[flipState ? flipState.fromIndex : safeIndex].left;

  const baseRightPage =
    flipState?.direction === "next"
      ? spreads[flipState.toIndex].right
      : spreads[flipState ? flipState.fromIndex : safeIndex].right;

  // Color-coded hardcover rim matching the Album Index cover!
  const coverFrameClass = isSolo
    ? "bg-gradient-to-br from-[#355446] via-[#2c473b] to-[#20362d] border-[#4d7563]/60"
    : "bg-gradient-to-br from-[#7c4330] via-[#663424] to-[#4d2418] border-[#a8624a]/60";

  const renderPageContent = (page: AlbumPageData, side: "left" | "right") => {
    const gutterShadow =
      side === "left"
        ? "bg-gradient-to-l from-stone-900/14 via-stone-900/4 to-transparent right-0"
        : "bg-gradient-to-r from-stone-900/14 via-stone-900/4 to-transparent left-0";

    return (
      <div className="paper-cream relative flex h-full w-full flex-col justify-between overflow-hidden px-5 py-6 sm:px-8 sm:py-7 select-none">
        {/* Inner book binding spine shadow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 bottom-0 w-10 ${gutterShadow}`}
        />

        {page.kind === "solo-page" && (
          <div className="relative z-10 flex h-full flex-col">
            <div className="mb-5 text-center">
              <h3 className="font-hand text-3xl sm:text-4xl font-bold text-stone-800 leading-none">
                {page.title}
                <span className="ml-1.5 text-emerald-600 text-2xl">✦</span>
              </h3>
              {page.subtitle && (
                <p className="mt-1 text-[11px] font-medium text-stone-500">
                  {page.subtitle}
                </p>
              )}
            </div>

            {!page.soloGroups || page.soloGroups.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300/90 bg-white/50 p-6 text-center">
                <Users className="h-8 w-8 text-stone-400 mb-2" />
                <p className="font-serif text-base font-medium text-stone-700">
                  No verified solo portraits here yet
                </p>
                <p className="mt-1 text-xs text-stone-500 max-w-xs">
                  Upload a solo portrait for human verification (strictly 1 person!)
                </p>
                <button
                  type="button"
                  onClick={() => onOpenUpload("SOLO")}
                  className="mt-3 rounded-full bg-emerald-700 hover:bg-emerald-800 px-4 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  + Submit Solo Photo
                </button>
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center px-6">
                <div className="w-full max-w-[320px]">
                  <SoloPersonStack
                    key={page.soloGroups[0].key}
                    group={page.soloGroups[0]}
                    spotlight
                    newlyUploadedId={newlyUploadedId}
                    onSelectGroup={(g) =>
                      onSelectSoloGroup
                        ? onSelectSoloGroup(g)
                        : onSelectPhoto(g.photos[0])
                    }
                    onTagClick={onTagClick}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {page.kind === "groufie-page" && (
          <div className="relative z-10 flex h-full flex-col">
            <div className="mb-2 text-center shrink-0">
              <h3 className="font-hand text-3xl sm:text-4xl font-bold text-stone-800 leading-none">
                {page.title}
                <span className="ml-1.5 text-amber-600 text-xl">✧</span>
              </h3>
              {page.subtitle && (
                <p className="mt-0.5 text-[11px] font-medium text-stone-500">
                  {page.subtitle}
                </p>
              )}
            </div>

            {page.photos.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300/90 bg-white/50 p-6 text-center">
                <Camera className="h-8 w-8 text-stone-400 mb-2" />
                <p className="font-serif text-base font-medium text-stone-700">
                  No groufie Polaroids here yet
                </p>
                <p className="mt-1 text-xs text-stone-500 max-w-xs">
                  Groufies automatically develop and appear here as Polaroids!
                </p>
                <button
                  type="button"
                  onClick={() => onOpenUpload("GROUFIE")}
                  className="mt-3 rounded-full bg-[#d96d43] hover:bg-[#c55d34] px-4 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  + Drop a Groufie
                </button>
              </div>
            ) : page.photos.length === 1 ? (
              <div className="flex flex-1 items-center justify-center px-4">
                <div className="w-full max-w-[290px]">
                  <PolaroidCard
                    photo={page.photos[0]}
                    variant="polaroid"
                    compact
                    newlyUploaded={page.photos[0].id === newlyUploadedId}
                    onSelect={onSelectPhoto}
                    onTagClick={onTagClick}
                  />
                </div>
              </div>
            ) : (
              /* Staggered 2-Polaroid scrapbook composition mathematically bounded to fit with zero clipping */
              <div className="flex flex-1 flex-col justify-center gap-4 px-3 py-1">
                <div className="w-full max-w-[238px] self-start">
                  <PolaroidCard
                    photo={page.photos[0]}
                    variant="polaroid"
                    compact
                    newlyUploaded={page.photos[0].id === newlyUploadedId}
                    onSelect={onSelectPhoto}
                    onTagClick={onTagClick}
                  />
                </div>
                <div className="w-full max-w-[238px] self-end">
                  <PolaroidCard
                    photo={page.photos[1]}
                    variant="polaroid"
                    compact
                    newlyUploaded={page.photos[1].id === newlyUploadedId}
                    onSelect={onSelectPhoto}
                    onTagClick={onTagClick}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {page.kind === "closing-page" && (
          <div className="relative z-10 flex h-full flex-col items-center justify-center text-center px-4">
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/65 p-7 max-w-xs space-y-3">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
                  isSolo
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-orange-100 text-[#d96d43]"
                }`}
              >
                {isSolo ? (
                  <ShieldCheck className="h-6 w-6" />
                ) : (
                  <Sparkles className="h-6 w-6" />
                )}
              </div>
              <p className="font-hand text-3xl text-stone-800">
                {isSolo ? "Add your solo portrait!" : "Drop another groufie!"}
              </p>
              <p className="text-xs text-stone-600 leading-relaxed">
                {isSolo
                  ? "This blank page is waiting for more human-verified solo shots from your classmates."
                  : "This scrapbook page is ready for your next instant Polaroid barkada moment."}
              </p>
              <button
                type="button"
                onClick={() => onOpenUpload(isSolo ? "SOLO" : "GROUFIE")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition-colors ${
                  isSolo
                    ? "bg-emerald-700 hover:bg-emerald-800"
                    : "bg-[#d96d43] hover:bg-[#c55d34]"
                }`}
              >
                + Upload {isSolo ? "Solo Photo" : "Groufie"}
              </button>
            </div>
          </div>
        )}

        {/* Footer page number — cleanly inset away from bottom curled corners */}
        <div className="relative z-10 mt-3 flex items-center justify-between px-10 text-[11px] font-medium text-stone-400">
          <span>{side === "left" ? `Page ${page.pageNumber}` : ""}</span>
          <span>
            {activeCircleLabel
              ? activeCircleLabel
              : isSolo
              ? "BSIT Solo Album"
              : "BSIT Groufie Album"}
          </span>
          <span>{side === "right" ? `Page ${page.pageNumber}` : ""}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* Sub-header Bar: Back to Album Index + Album Badge + Optional Desk Switch */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <button
          type="button"
          onClick={onBackToIndex}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/92 hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-800 shadow-sm border border-stone-900/10 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Album Index
        </button>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${
              isSolo
                ? "bg-[#2a4539] text-emerald-50 border border-emerald-400/30"
                : "bg-[#633223] text-amber-50 border border-amber-400/30"
            }`}
          >
            {isSolo ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                Solo Album · {albumPhotos.length} Verified
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Groufie Album · {albumPhotos.length} Polaroids
              </>
            )}
          </span>

          {!isSolo && onSwitchToDesk && (
            <button
              type="button"
              onClick={onSwitchToDesk}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/92 hover:bg-white px-3 py-1 text-xs font-semibold text-stone-800 shadow-sm border border-stone-900/10 transition-colors"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#d96d43]" />
              Cozy Desk Spread
            </button>
          )}
        </div>
      </div>

      {/* Hardcover Book Container — zooms in solidly (no fade!) while front hardcover swings open in 3D */}
      <motion.div
        key={`book-zoom-${albumKind}`}
        initial={
          animateOpen
            ? { scale: 0.84, y: 12 }
            : { scale: 1, y: 0 }
        }
        animate={{ scale: 1, y: 0 }}
        transition={{
          duration: 0.65,
          ease: [0.22, 1, 0.36, 1],
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`relative mx-auto rounded-2xl p-2.5 sm:p-3.5 shadow-[0_26px_64px_-14px_rgba(32,18,8,0.58),0_8px_20px_-6px_rgba(32,18,8,0.35)] border-2 ${coverFrameClass}`}
      >
        {/* Stacked page edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute top-4 bottom-4 left-1.5 w-2 rounded-l-md bg-gradient-to-r from-stone-300 via-amber-50 to-stone-200 border-r border-stone-300/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute top-4 bottom-4 right-1.5 w-2 rounded-r-md bg-gradient-to-l from-stone-300 via-amber-50 to-stone-200 border-l border-stone-300/80"
        />

        {/* Desktop 2-Page Interactive 3D Book */}
        <div className="hidden md:block book-perspective relative h-[600px] lg:h-[630px] w-full rounded-xl overflow-visible bg-[#f4ecdd] shadow-inner">
          <div className="grid h-full w-full grid-cols-2 rounded-xl overflow-hidden shadow-md">
            {/* Left page underneath stays crisp; hidden only while cover is still closed (<90deg) */}
            <div className="relative h-full border-r border-stone-300/70 overflow-hidden">
              {!isOpening && renderPageContent(baseLeftPage, "left")}

              {canGoPrev && !isOpening && (
                <button
                  type="button"
                  onClick={() => triggerFlip("prev")}
                  title="Flip to previous page"
                  aria-label="Flip to previous page"
                  className="group absolute bottom-0 left-0 z-20 h-14 w-14 overflow-hidden focus:outline-none"
                >
                  <span className="absolute bottom-0 left-0 h-10 w-10 origin-bottom-left bg-gradient-to-tr from-stone-300/90 via-amber-50 to-[#fcf8f0] shadow-[4px_-4px_10px_rgba(45,28,15,0.22)] transition-all duration-300 group-hover:h-14 group-hover:w-14 rounded-tr-xl" />
                </button>
              )}
            </div>

            <div className="relative h-full overflow-hidden">
              {renderPageContent(baseRightPage, "right")}

              {/* Retreating cast shadow on right page as hardcover lifts open */}
              {isOpening && (
                <motion.div
                  initial={{ opacity: 0.55 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.72, delay: 0.05, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-stone-950/65 via-stone-950/25 to-transparent"
                />
              )}

              {canGoNext && !isOpening && (
                <button
                  type="button"
                  onClick={() => triggerFlip("next")}
                  title="Flip to next page"
                  aria-label="Flip to next page"
                  className="group absolute bottom-0 right-0 z-20 h-16 w-16 overflow-hidden focus:outline-none"
                >
                  <span className="absolute bottom-0 right-0 h-11 w-11 origin-bottom-right bg-gradient-to-tl from-stone-300/95 via-amber-50 to-[#fcf8f0] shadow-[-5px_-5px_12px_rgba(45,28,15,0.26)] transition-all duration-300 group-hover:h-16 group-hover:w-16 rounded-tl-2xl" />
                </button>
              )}
            </div>
          </div>

          {/* Center Spine Crease */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-10 w-[3px] -translate-x-1/2 bg-gradient-to-b from-stone-400/40 via-stone-700/25 to-stone-400/40"
          />

          {/* Seamless 3D Opening Front Hardcover Leaf (ZERO fade! Back face IS the actual left page!) */}
          {isOpening && (
            <motion.div
              key={`opening-cover-${albumKind}`}
              initial={{ rotateY: -22 }}
              animate={{ rotateY: -180 }}
              transition={{
                duration: 0.78,
                ease: [0.34, 0.0, 0.16, 1.0],
              }}
              onAnimationComplete={() => setIsOpening(false)}
              style={{ transformOrigin: "left center" }}
              className="preserve-3d pointer-events-none absolute top-0 bottom-0 right-0 z-40 w-1/2"
            >
              {/* Front of Hardcover Board (matches closed physical album cover) */}
              <div className="backface-hidden absolute inset-0 flex overflow-hidden rounded-r-xl shadow-2xl border border-black/25">
                <div
                  className={`w-8 shrink-0 ${
                    isSolo ? "album-spine-emerald" : "album-spine-leather"
                  }`}
                />
                <div className="relative flex-1 bg-[#f4ede1]">
                  {coverPhoto ? (
                    <img
                      src={coverPhoto.imageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className={`h-full w-full ${
                        isSolo ? "bg-[#2a4539]" : "bg-[#633223]"
                      }`}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-tr from-black/55 via-black/10 to-white/25" />

                  <div
                    className="album-corner-metal absolute top-0 right-0 h-7 w-7"
                    style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%)" }}
                  />
                  <div
                    className="album-corner-metal absolute bottom-0 right-0 h-7 w-7"
                    style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
                  />

                  <div className="absolute inset-x-5 bottom-6 rounded-xl bg-[#fffaf2]/92 px-5 py-3.5 shadow-lg border border-amber-900/15">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-800/80">
                      BSIT Friends
                    </p>
                    <p className="font-serif text-2xl font-bold text-stone-900">
                      {isSolo ? "Solo Album" : "Groufie Album"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Back face = Actual Left Page so landing at -180deg is 100% seamless with ZERO fade! */}
              <div
                style={{ transform: "rotateY(180deg)" }}
                className="backface-hidden absolute inset-0 overflow-hidden rounded-l-xl shadow-2xl border-r border-stone-300/70"
              >
                {renderPageContent(baseLeftPage, "left")}
                <motion.div
                  initial={{ opacity: 0.25 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.78 }}
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-stone-950/35 via-transparent to-transparent"
                />
              </div>
            </motion.div>
          )}

          {/* 3D Animated Turning Leaf (for regular page turns) */}
          {flipState && (
            <motion.div
              key={`${flipState.direction}-${flipState.fromIndex}-${flipState.toIndex}`}
              initial={{ rotateY: 0 }}
              animate={{
                rotateY: flipState.direction === "next" ? -180 : 180,
              }}
              transition={{
                duration: 0.68,
                ease: [0.42, 0.0, 0.2, 1.0],
              }}
              onAnimationComplete={() => {
                setSpreadIndex(flipState.toIndex);
                setFlipState(null);
              }}
              style={{
                transformOrigin:
                  flipState.direction === "next" ? "left center" : "right center",
              }}
              className={`preserve-3d pointer-events-none absolute top-0 bottom-0 z-30 w-1/2 ${
                flipState.direction === "next" ? "right-0" : "left-0"
              }`}
            >
              <div className="backface-hidden absolute inset-0 overflow-hidden rounded-r-xl shadow-2xl">
                {flipState.direction === "next"
                  ? renderPageContent(spreads[flipState.fromIndex].right, "right")
                  : renderPageContent(spreads[flipState.fromIndex].left, "left")}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.28, 0] }}
                  transition={{ duration: 0.68 }}
                  className="pointer-events-none absolute inset-0 bg-gradient-to-l from-stone-950/45 via-transparent to-transparent"
                />
              </div>

              <div
                style={{ transform: "rotateY(180deg)" }}
                className="backface-hidden absolute inset-0 overflow-hidden rounded-l-xl shadow-2xl"
              >
                {flipState.direction === "next"
                  ? renderPageContent(spreads[flipState.toIndex].left, "left")
                  : renderPageContent(spreads[flipState.toIndex].right, "right")}
                <motion.div
                  initial={{ opacity: 0.25 }}
                  animate={{ opacity: [0.28, 0.08, 0] }}
                  transition={{ duration: 0.68 }}
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-stone-950/35 via-transparent to-transparent"
                />
              </div>
            </motion.div>
          )}
        </div>

        {/* Mobile True Single-Page Interactive 3D Flip-Book */}
        <div
          onPointerDown={handleMobilePointerDown}
          onPointerUp={handleMobilePointerUp}
          className="md:hidden book-perspective relative min-h-[500px] w-full overflow-hidden rounded-xl bg-[#f4ecdd] shadow-inner touch-pan-y"
        >
          {/* Left miniature leather spine edge on mobile pocket scrapbook */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 bottom-0 left-0 z-20 w-2.5 ${
              isSolo ? "album-spine-emerald" : "album-spine-leather"
            }`}
          />

          <AnimatePresence initial={false} mode="popLayout" custom={mobileDirection}>
            <motion.div
              key={currentMobilePage.id}
              custom={mobileDirection}
              variants={{
                enter: (dir: 1 | -1) => ({
                  rotateY: dir > 0 ? 55 : -75,
                  x: dir > 0 ? 40 : -30,
                  opacity: 0.4,
                }),
                center: {
                  rotateY: 0,
                  x: 0,
                  opacity: 1,
                },
                exit: (dir: 1 | -1) => ({
                  rotateY: dir > 0 ? -85 : 55,
                  x: dir > 0 ? -35 : 40,
                  opacity: 0.25,
                }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.44, ease: [0.32, 0.0, 0.18, 1.0] }}
              style={{ transformOrigin: "left center" }}
              className="relative min-h-[500px] w-full pl-2"
            >
              {renderPageContent(currentMobilePage, "right")}

              {/* Tap bottom-right curled corner to flip next on phone */}
              {canMobileNext && (
                <button
                  type="button"
                  onClick={() => triggerMobileFlip("next")}
                  aria-label="Flip to next page"
                  className="absolute bottom-0 right-0 z-20 h-14 w-14 overflow-hidden focus:outline-none"
                >
                  <span className="absolute bottom-0 right-0 h-10 w-10 origin-bottom-right bg-gradient-to-tl from-stone-300/95 via-amber-50 to-[#fcf8f0] shadow-[-4px_-4px_10px_rgba(45,28,15,0.25)] rounded-tl-2xl" />
                </button>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Desktop Pagination Controls */}
      <div className="mt-5 hidden md:flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => triggerFlip("prev")}
          disabled={!canGoPrev}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/92 hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2 text-sm font-semibold text-stone-800 shadow-md border border-stone-900/10 transition-all"
        >
          <ChevronLeft className="h-4 w-4" />
          Prev Page
        </button>

        <div className="rounded-full bg-stone-950/45 backdrop-blur-sm px-4 py-1.5 text-xs font-medium text-amber-50 border border-white/15">
          Spread {safeIndex + 1} of {spreads.length}
          <span className="hidden sm:inline text-amber-200/80">
            {" "}
            · Tip: click corner or use ← → keys
          </span>
        </div>

        <button
          type="button"
          onClick={() => triggerFlip("next")}
          disabled={!canGoNext}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/92 hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2 text-sm font-semibold text-stone-800 shadow-md border border-stone-900/10 transition-all"
        >
          Next Page
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Mobile Single-Page Pagination Controls */}
      <div className="mt-4 flex md:hidden items-center justify-between gap-2 px-1">
        <button
          type="button"
          onClick={() => triggerMobileFlip("prev")}
          disabled={!canMobilePrev}
          className="inline-flex items-center gap-1 rounded-full bg-[#fffaf2]/95 active:scale-95 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-stone-800 shadow-md border border-stone-900/10 transition-all"
        >
          <ChevronLeft className="h-4 w-4" />
          Prev
        </button>

        <div className="rounded-full bg-stone-950/50 backdrop-blur-sm px-3.5 py-1.5 text-[11px] font-medium text-amber-50 border border-white/15">
          Page {safeMobileIndex + 1} of {mobilePages.length} · Swipe
        </div>

        <button
          type="button"
          onClick={() => triggerMobileFlip("next")}
          disabled={!canMobileNext}
          className="inline-flex items-center gap-1 rounded-full bg-[#fffaf2]/95 active:scale-95 disabled:opacity-40 px-4 py-2 text-xs font-semibold text-stone-800 shadow-md border border-stone-900/10 transition-all"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
