"use client";

import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Paperclip } from "lucide-react";
import type { PhotoDTO } from "@/lib/types";

interface PolaroidCardProps {
  photo: PhotoDTO;
  variant?: "polaroid" | "solo-frame";
  compact?: boolean;
  newlyUploaded?: boolean;
  onSelect?: (photo: PhotoDTO) => void;
  onTagClick?: (slug: string) => void;
}

export function PolaroidCard({
  photo,
  variant,
  compact = false,
  newlyUploaded = false,
  onSelect,
  onTagClick,
}: PolaroidCardProps) {
  const mode = variant ?? (photo.type === "SOLO" ? "solo-frame" : "polaroid");
  const isPaperclip = photo.tapeStyle === "paperclip";
  const washiClass = isPaperclip ? "washi-peach" : photo.tapeStyle || "washi-peach";

  if (mode === "solo-frame") {
    return (
      <motion.article
        layout
        whileHover={{ y: -4, scale: 1.02 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        onClick={() => onSelect?.(photo)}
        className="group relative flex flex-col items-center cursor-pointer select-none"
      >
        <div
          className={`w-full rounded-[3px] bg-[#fffdfa] border border-stone-200/90 shadow-md transition-shadow group-hover:shadow-xl ${
            compact ? "p-1.5" : "p-2.5"
          }`}
        >
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-stone-100 rounded-[2px]">
            <img
              src={photo.imageUrl}
              alt={photo.personName}
              loading="lazy"
              className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                newlyUploaded ? "animate-polaroid-develop" : ""
              }`}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-stone-900/10 via-transparent to-amber-50/15" />
          </div>
        </div>

        <div className={`mt-2 w-full text-center ${compact ? "space-y-0.5" : "space-y-1"}`}>
          <h4
            className={`font-serif font-semibold text-stone-800 truncate ${
              compact ? "text-sm" : "text-base"
            }`}
          >
            {photo.personName}
          </h4>

          <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            <span>Verified Solo</span>
          </div>

          {!compact && photo.caption && (
            <p className="font-hand text-base leading-tight text-stone-600 line-clamp-2 px-1">
              &ldquo;{photo.caption}&rdquo;
            </p>
          )}

          {photo.tags.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1 pt-0.5">
              {photo.tags.slice(0, compact ? 2 : 3).map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTagClick?.(tag.slug);
                  }}
                  className="rounded-full bg-amber-100/80 hover:bg-amber-200/90 px-2 py-0.5 text-[10px] font-medium text-amber-900 transition-colors"
                >
                  {tag.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.article>
    );
  }

  // Handheld Instant Photo / Polaroid-style print
  const tilt = compact ? photo.rotation * 0.7 : photo.rotation;

  return (
    <motion.article
      layout
      initial={newlyUploaded ? { opacity: 0, y: -24, scale: 0.9 } : false}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: tilt }}
      whileHover={{
        rotate: 0,
        y: -8,
        scale: 1.04,
        zIndex: 20,
      }}
      transition={{ type: "spring", stiffness: 280, damping: 22 }}
      onClick={() => onSelect?.(photo)}
      className="group relative cursor-pointer select-none"
    >
      {/* Washi tape or metallic paperclip accent */}
      {isPaperclip ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-3.5 right-4 z-10 text-stone-500 drop-shadow-sm rotate-12"
        >
          <Paperclip className={compact ? "h-5 w-5" : "h-6 w-6"} strokeWidth={1.8} />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className={`pointer-events-none washi-tape ${washiClass} absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 -rotate-2 rounded-[1px] ${
            compact ? "h-4 w-14" : "h-5 w-20"
          }`}
        />
      )}

      {/* Polaroid print frame */}
      <div
        className={`relative rounded-[3px] bg-[#fffefb] polaroid-shadow transition-shadow duration-300 group-hover:polaroid-shadow-lifted ${
          compact ? "p-1.5 pb-2.5" : "p-3 pb-5"
        }`}
      >
        <div
          className={`relative w-full overflow-hidden rounded-[2px] bg-stone-200 border border-stone-200/70 ${
            compact ? "aspect-[3/2]" : "aspect-[5/4]"
          }`}
        >
          <img
            src={photo.imageUrl}
            alt={photo.caption}
            loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
              newlyUploaded ? "animate-polaroid-develop" : ""
            }`}
          />
          {/* Subtle instant-film glossy sheen */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/18 via-transparent to-stone-900/12 opacity-80 group-hover:opacity-100 transition-opacity" />
        </div>

        {/* Thick bottom Polaroid chin with handwritten ink */}
        <div className={`text-center ${compact ? "mt-1.5 space-y-0" : "mt-3 space-y-1"}`}>
          <p
            className={`font-hand font-semibold text-stone-800 leading-tight ${
              compact ? "text-base line-clamp-1 px-1" : "text-xl line-clamp-2"
            }`}
          >
            {photo.caption}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0">
            {photo.tags.slice(0, compact ? 2 : 3).map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTagClick?.(tag.slug);
                }}
                className={`font-hand font-medium text-amber-800 hover:text-amber-600 transition-colors ${
                  compact ? "text-xs leading-tight" : "text-base"
                }`}
              >
                {tag.label}
              </button>
            ))}
          </div>

          {!compact && (
            <div className="flex items-center justify-between pt-1 text-[11px] text-stone-400 font-medium px-1">
              <span className="truncate max-w-[60%]">{photo.personName}</span>
              <span>{photo.takenAt || ""}</span>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}
