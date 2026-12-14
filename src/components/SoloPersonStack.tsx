"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Layers } from "lucide-react";
import type { PhotoDTO } from "@/lib/types";

export interface SoloPersonGroup {
  key: string;
  personName: string;
  photos: PhotoDTO[];
  allTags: PhotoDTO["tags"];
}

export function groupSolosByPerson(photos: PhotoDTO[]): SoloPersonGroup[] {
  const map = new Map<string, SoloPersonGroup>();

  for (const photo of photos) {
    const key = photo.personName.trim().toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        personName: photo.personName.trim(),
        photos: [photo],
        allTags: [...photo.tags],
      });
    } else {
      existing.photos.push(photo);
      const seenSlugs = new Set(existing.allTags.map((t) => t.slug));
      for (const tag of photo.tags) {
        if (!seenSlugs.has(tag.slug)) {
          existing.allTags.push(tag);
          seenSlugs.add(tag.slug);
        }
      }
    }
  }

  return Array.from(map.values());
}

interface SoloPersonStackProps {
  group: SoloPersonGroup;
  compact?: boolean;
  spotlight?: boolean;
  newlyUploadedId?: string | null;
  onSelectGroup: (group: SoloPersonGroup) => void;
  onTagClick?: (slug: string) => void;
}

export function SoloPersonStack({
  group,
  compact = false,
  spotlight = false,
  newlyUploadedId,
  onSelectGroup,
  onTagClick,
}: SoloPersonStackProps) {
  const [hovered, setHovered] = useState(false);

  const count = group.photos.length;
  const frontPhoto = group.photos[0];
  const backPhotos = group.photos.slice(1, 3); // up to 2 fanned cards peeking behind
  const isStacked = count > 1;
  const isNew = group.photos.some((p) => p.id === newlyUploadedId);

  return (
    <motion.article
      layout
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onSelectGroup(group)}
      className="group relative flex flex-col items-center cursor-pointer select-none pt-2"
    >
      {/* Fanned Photo Stack Container */}
      <div
        className={`relative w-full mx-auto ${
          spotlight ? "max-w-[225px]" : "max-w-[190px]"
        }`}
      >
        {/* Back Fanned Cards (when a person uploaded 2+ solo photos!) */}
        {backPhotos.map((photo, idx) => {
          // idx 0 = left fan card, idx 1 = right fan card
          const isLeftFan = idx === 0;
          const restRotate = isLeftFan
            ? backPhotos.length === 1
              ? -9
              : -12
            : 12;
          const restX = isLeftFan
            ? spotlight
              ? -20
              : -9
            : spotlight
            ? 20
            : 9;
          const restY = isLeftFan ? 4 : 5;

          const hoverRotate = isLeftFan ? -20 : 20;
          const hoverX = isLeftFan
            ? spotlight
              ? -38
              : -18
            : spotlight
            ? 38
            : 18;
          const hoverY = -6;

          return (
            <motion.div
              key={photo.id}
              aria-hidden="true"
              animate={{
                rotate: hovered ? hoverRotate : restRotate,
                x: hovered ? hoverX : restX,
                y: hovered ? hoverY : restY,
                scale: hovered ? 0.99 : 0.96,
              }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              style={{ transformOrigin: "bottom center" }}
              className={`pointer-events-none absolute inset-0 rounded-[4px] bg-[#fffdfa] border border-stone-300/90 shadow-md ${
                compact ? "p-1.5" : "p-2"
              } ${idx === 0 ? "z-0" : "z-[1]"}`}
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2px] bg-stone-200">
                <img
                  src={photo.imageUrl}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-stone-950/10" />
              </div>
            </motion.div>
          );
        })}

        {/* Front Primary Solo Portrait */}
        <motion.div
          animate={{
            y: hovered ? -6 : 0,
            scale: hovered ? 1.03 : 1,
            rotate: hovered && isStacked ? 1 : 0,
          }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className={`relative z-10 w-full rounded-[4px] bg-[#fffdfa] border border-stone-200/95 shadow-md transition-shadow group-hover:shadow-xl ${
            compact ? "p-1.5" : "p-2.5"
          }`}
        >
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2px] bg-stone-100">
            <img
              src={frontPhoto.imageUrl}
              alt={group.personName}
              loading="lazy"
              className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                isNew ? "animate-polaroid-develop" : ""
              }`}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-stone-900/10 via-transparent to-amber-50/15" />

            {/* Multi-photo stack count badge */}
            {isStacked && (
              <div className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-stone-900/80 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold text-amber-50 shadow-sm border border-white/20">
                <Layers className="h-2.5 w-2.5 text-amber-300" />
                <span>{count}</span>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Person Label, Verified Badge & Circle Tags */}
      <div
        className={`w-full text-center ${
          spotlight ? "mt-4 space-y-1.5" : compact ? "mt-2.5 space-y-0.5" : "mt-2.5 space-y-1"
        }`}
      >
        <h4
          className={`font-serif font-bold text-stone-800 ${
            spotlight
              ? "text-xl leading-snug"
              : compact
              ? "text-sm truncate"
              : "text-base truncate"
          }`}
        >
          {group.personName}
        </h4>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            <span>Verified Solo</span>
          </span>
          {isStacked && (
            <span className="rounded-full bg-stone-800/10 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
              {count} photos · click to view all
            </span>
          )}
        </div>

        {!compact && frontPhoto.caption && (
          <p
            className={`font-hand leading-tight text-stone-600 line-clamp-2 px-1 ${
              spotlight ? "text-xl" : "text-base"
            }`}
          >
            &ldquo;{frontPhoto.caption}&rdquo;
          </p>
        )}

        {group.allTags.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5 pt-1">
            {group.allTags.slice(0, spotlight ? 5 : compact ? 2 : 3).map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTagClick?.(tag.slug);
                }}
                className="rounded-full bg-amber-100/85 hover:bg-amber-200/90 px-2.5 py-0.5 text-[11px] font-medium text-amber-900 transition-colors"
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
