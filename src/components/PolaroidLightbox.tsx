"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import type { PhotoDTO } from "@/lib/types";

interface PolaroidLightboxProps {
  photos: PhotoDTO[];
  initialIndex?: number;
  onClose: () => void;
  onTagClick: (slug: string) => void;
}

export function PolaroidLightbox({
  photos,
  initialIndex = 0,
  onClose,
  onTagClick,
}: PolaroidLightboxProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const swipeStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveIndex(initialIndex);
  }, [photos, initialIndex]);

  const isOpen = photos.length > 0;
  const safeIndex = Math.min(activeIndex, Math.max(0, photos.length - 1));
  const photo = isOpen ? photos[safeIndex] : null;
  const hasMultiple = photos.length > 1;

  // Keyboard navigation inside the gallery lightbox
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (hasMultiple && e.key === "ArrowRight") {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % photos.length);
      } else if (hasMultiple && e.key === "ArrowLeft") {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, hasMultiple, photos.length, onClose]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 8).toFixed(2)),
      ry: Number((px * 8).toFixed(2)),
    });
  };

  return (
    <AnimatePresence>
      {photo && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stone-950/75 p-4 backdrop-blur-md"
        >
          {/* Person gallery header pill when viewing a classmate's fanned Solo stack */}
          {hasMultiple && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#fffaf2]/95 px-3 py-1.5 text-xs font-semibold text-stone-800 shadow-lg"
            >
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length)
                }
                aria-label="Previous photo"
                className="sm:hidden flex h-6 w-6 items-center justify-center rounded-full bg-stone-200/80 text-stone-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <Layers className="h-3.5 w-3.5 text-emerald-700" />
              <span className="max-w-[165px] sm:max-w-none truncate">
                {photo.personName}&apos;s Solo Collection
              </span>
              <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] text-white">
                {safeIndex + 1} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev + 1) % photos.length)
                }
                aria-label="Next photo"
                className="sm:hidden flex h-6 w-6 items-center justify-center rounded-full bg-stone-200/80 text-stone-800"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              swipeStartX.current = e.clientX;
            }}
            onPointerUp={(e) => {
              if (!hasMultiple || swipeStartX.current === null) return;
              const delta = e.clientX - swipeStartX.current;
              swipeStartX.current = null;
              if (delta < -45) {
                setActiveIndex((prev) => (prev + 1) % photos.length);
              } else if (delta > 45) {
                setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
              }
            }}
            className="relative flex w-full max-w-2xl items-center justify-center gap-3 touch-pan-y"
          >
            {/* Left Arrow for multi-photo stack */}
            {hasMultiple && (
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length)
                }
                aria-label="Previous photo"
                className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fffaf2]/92 hover:bg-white text-stone-900 shadow-lg transition-transform hover:scale-105"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <motion.div
              key={photo.id}
              initial={{ opacity: 0, scale: 0.9, y: 16, rotate: -2 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
              style={{
                transform: `perspective(1200px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
              className="relative w-full max-w-md transition-transform duration-150 ease-out"
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Close photo preview"
                className="absolute right-2 top-2 sm:-right-3 sm:-top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-stone-900/90 text-amber-50 shadow-lg hover:bg-stone-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Handheld instant print body */}
              <div className="rounded-[4px] bg-[#fffefb] p-4 pb-6 polaroid-shadow-lifted border border-stone-200/80">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-stone-100 border border-stone-200/60">
                  <img
                    src={photo.imageUrl}
                    alt={photo.caption}
                    className="h-full w-full object-contain bg-stone-950/5"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-white/25" />
                </div>

                <div className="mt-4 space-y-2.5 px-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold text-stone-900">
                      {photo.personName}
                    </h3>
                    {photo.type === "SOLO" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified Solo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                        <Sparkles className="h-3.5 w-3.5" />
                        Instant Polaroid
                      </span>
                    )}
                  </div>

                  <p className="font-hand text-2xl leading-snug text-stone-800">
                    {photo.caption}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/70">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-stone-400" />
                      {photo.tags.length > 0 ? (
                        photo.tags.map((tag) => (
                          <button
                            key={tag.id}
                            type="button"
                            onClick={() => {
                              onTagClick(tag.slug);
                              onClose();
                            }}
                            className="rounded-full bg-amber-100/80 hover:bg-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-950 transition-colors"
                          >
                            {tag.label}
                          </button>
                        ))
                      ) : (
                        <span className="text-xs text-stone-400">
                          No circle tags
                        </span>
                      )}
                    </div>

                    {photo.takenAt && (
                      <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                        <Calendar className="h-3.5 w-3.5" />
                        {photo.takenAt}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right Arrow for multi-photo stack */}
            {hasMultiple && (
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev + 1) % photos.length)
                }
                aria-label="Next photo"
                className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fffaf2]/92 hover:bg-white text-stone-900 shadow-lg transition-transform hover:scale-105"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Clickable Fanned Thumbnail Strip for all photos uploaded by this person */}
          {hasMultiple && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-4 flex max-w-full items-center gap-2.5 overflow-x-auto no-scrollbar rounded-2xl bg-stone-900/70 p-2 backdrop-blur-md border border-white/15"
            >
              {photos.map((item, idx) => {
                const isSelected = idx === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`relative shrink-0 rounded-[3px] bg-[#fffefb] p-1 pb-2.5 transition-all ${
                      isSelected
                        ? "ring-2 ring-amber-400 scale-105 shadow-lg"
                        : "opacity-70 hover:opacity-100 hover:scale-105"
                    }`}
                  >
                    <div className="h-14 w-12 overflow-hidden rounded-[2px] bg-stone-200">
                      <img
                        src={item.imageUrl}
                        alt={`${item.personName} #${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
