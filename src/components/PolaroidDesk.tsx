"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowLeft, BookOpen, Camera, Sparkles } from "lucide-react";
import type { PhotoDTO } from "@/lib/types";
import { PolaroidCard } from "./PolaroidCard";

interface PolaroidDeskProps {
  photos: PhotoDTO[];
  activeCircleLabel: string | null;
  newlyUploadedId: string | null;
  onSelectPhoto: (photo: PhotoDTO) => void;
  onTagClick: (slug: string) => void;
  onOpenUpload: () => void;
  onBackToIndex: () => void;
  onSwitchToBook: () => void;
}

export function PolaroidDesk({
  photos,
  activeCircleLabel,
  newlyUploadedId,
  onSelectPhoto,
  onTagClick,
  onOpenUpload,
  onBackToIndex,
  onSwitchToBook,
}: PolaroidDeskProps) {
  if (photos.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-[#fffaf2]/90 backdrop-blur-md p-10 text-center shadow-xl border border-amber-900/10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 mb-4">
          <Camera className="h-7 w-7" />
        </div>
        <h3 className="font-serif text-2xl font-bold text-stone-900">
          {activeCircleLabel
            ? `No Polaroid groufies in ${activeCircleLabel} yet`
            : "The Polaroid desk is ready!"}
        </h3>
        <p className="mt-2 text-sm text-stone-600">
          Groufies automatically develop and drop onto this cozy desk the second you
          upload them.
        </p>
        <button
          type="button"
          onClick={onOpenUpload}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-700 hover:bg-amber-800 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-colors"
        >
          <Sparkles className="h-4 w-4" />
          Post First Polaroid
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      {/* Cozy Desk Header Note */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToIndex}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/92 hover:bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-sm border border-stone-900/10 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Album Index
          </button>
          <div className="rounded-2xl bg-[#fffaf2]/85 backdrop-blur-md px-4 py-2 shadow-sm border border-amber-950/10">
            <p className="font-hand text-2xl font-bold text-stone-900 leading-none">
              {activeCircleLabel
                ? `${activeCircleLabel} · Polaroid Desk`
                : "Handheld Groufie Polaroids"}
            </p>
            <p className="mt-0.5 text-xs text-stone-600">
              Click any instant photo to pick it up & inspect · Groufies publish
              automatically!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSwitchToBook}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fffaf2]/92 hover:bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-sm border border-stone-900/10 transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#7c4330]" />
            Flip-Book View
          </button>
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 rounded-full bg-[#d96d43] hover:bg-[#c55d34] px-4 py-2 text-xs font-semibold text-white shadow-md transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Drop Instant Groufie
          </button>
        </div>
      </div>

      {/* Scattered Tactile Polaroid Grid */}
      <motion.div
        layout
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10 px-2 sm:px-4 pb-8"
      >
        {photos.map((photo, idx) => (
          <div
            key={photo.id}
            className={
              idx % 3 === 1
                ? "lg:translate-y-4"
                : idx % 3 === 2
                ? "lg:-translate-y-2"
                : ""
            }
          >
            <PolaroidCard
              photo={photo}
              variant="polaroid"
              newlyUploaded={photo.id === newlyUploadedId}
              onSelect={onSelectPhoto}
              onTagClick={onTagClick}
            />
          </div>
        ))}
      </motion.div>
    </div>
  );
}
