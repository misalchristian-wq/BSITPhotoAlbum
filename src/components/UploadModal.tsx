"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ImagePlus,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { CircleTagDTO, PhotoDTO, PhotoType } from "@/lib/types";
import { normalizeTagInput } from "@/lib/tags";
import { playPolaroidClickSound } from "@/lib/sound";
import { compressPhotoForUpload } from "@/lib/compressImage";
import {
  findSimilarSoloNames,
  isExactExistingSoloName,
} from "@/lib/nameMatch";

const MAX_FILES_PER_BATCH = 10;
const MAX_FILE_BYTES = 20 * 1024 * 1024; // Large phone photos auto-compress before upload

interface QueuedFile {
  id: string;
  file: File;
  previewUrl: string;
}

interface UploadModalProps {
  open: boolean;
  defaultType: PhotoType;
  classAuthenticated: boolean;
  tags: CircleTagDTO[];
  existingSoloNames?: string[];
  soundEnabled: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
  onLocked: () => void;
  onUploaded: (result: {
    photos: PhotoDTO[];
    submissionTokens: string[];
    message: string;
  }) => void;
}

export function UploadModal({
  open,
  defaultType,
  classAuthenticated,
  tags,
  existingSoloNames = [],
  soundEnabled,
  onClose,
  onAuthenticated,
  onLocked,
  onUploaded,
}: UploadModalProps) {
  const [photoType, setPhotoType] = useState<PhotoType>(defaultType);
  const [passcode, setPasscode] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [personName, setPersonName] = useState("");
  const [caption, setCaption] = useState("");
  const [takenAt, setTakenAt] = useState(() =>
    new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" })
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(["#BSIT2026"]);
  const [customTagInput, setCustomTagInput] = useState("");
  const [soloConfirmed, setSoloConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queuedRef = useRef<QueuedFile[]>([]);
  queuedRef.current = queuedFiles;

  useEffect(() => {
    if (open) {
      setPhotoType(defaultType);
      setError(null);
      setAuthError(null);
    }
  }, [open, defaultType]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of queuedRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const curatedTags = useMemo(() => tags.filter((t) => t.isCurated), [tags]);

  const exactSoloMatch = useMemo(
    () =>
      photoType === "SOLO"
        ? isExactExistingSoloName(personName, existingSoloNames)
        : null,
    [photoType, personName, existingSoloNames]
  );

  const similarSoloMatches = useMemo(
    () =>
      photoType === "SOLO" && !exactSoloMatch
        ? findSimilarSoloNames(personName, existingSoloNames)
        : [],
    [photoType, personName, existingSoloNames, exactSoloMatch]
  );

  const autocompleteMatches = useMemo(() => {
    const q = customTagInput.trim().toLowerCase().replace(/^#+/, "");
    if (!q) return [];
    const selectedSlugs = new Set(
      selectedTags.map((t) => t.toLowerCase().replace(/^#+/, ""))
    );
    return tags
      .filter((t) => t.slug.includes(q) && !selectedSlugs.has(t.slug))
      .slice(0, 5);
  }, [customTagInput, tags, selectedTags]);

  const handleFilesPick = (fileList: FileList | File[] | null) => {
    setError(null);
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const valid: QueuedFile[] = [];
    const skippedReasons: string[] = [];

    const remainingSlots = MAX_FILES_PER_BATCH - queuedFiles.length;
    if (remainingSlots <= 0) {
      setError(`You can upload up to ${MAX_FILES_PER_BATCH} photos at a time.`);
      return;
    }

    for (const f of incoming) {
      if (valid.length >= remainingSlots) {
        skippedReasons.push(`max ${MAX_FILES_PER_BATCH} photos per upload`);
        break;
      }
      if (!f.type.startsWith("image/")) {
        skippedReasons.push(`"${f.name}" is not an image`);
        continue;
      }
      if (f.size > MAX_FILE_BYTES) {
        skippedReasons.push(`"${f.name}" exceeds 20 MB`);
        continue;
      }
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        previewUrl: URL.createObjectURL(f),
      });
    }

    if (valid.length > 0) {
      setQueuedFiles((prev) => [...prev, ...valid]);
    }
    if (skippedReasons.length > 0) {
      setError(`Skipped some files: ${skippedReasons.join(", ")}.`);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeQueuedFile = (id: string) => {
    setQueuedFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearQueuedFiles = () => {
    for (const item of queuedFiles) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setQueuedFiles([]);
  };

  const toggleTag = (label: string) => {
    const norm = normalizeTagInput(label);
    if (!norm) return;
    const exists = selectedTags.some(
      (t) => t.toLowerCase().replace(/^#+/, "") === norm.slug
    );
    if (exists) {
      setSelectedTags((prev) =>
        prev.filter((t) => t.toLowerCase().replace(/^#+/, "") !== norm.slug)
      );
    } else if (selectedTags.length < 6) {
      setSelectedTags((prev) => [...prev, norm.label]);
    }
  };

  const addCustomTag = (raw?: string) => {
    const val = raw ?? customTagInput;
    const norm = normalizeTagInput(val);
    if (!norm) return;
    const existingCanonical = tags.find((t) => t.slug === norm.slug);
    const labelToAdd = existingCanonical ? existingCanonical.label : norm.label;
    const alreadySelected = selectedTags.some(
      (t) => t.toLowerCase().replace(/^#+/, "") === norm.slug
    );
    if (!alreadySelected && selectedTags.length < 6) {
      setSelectedTags((prev) => [...prev, labelToAdd]);
    }
    setCustomTagInput("");
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/class", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Incorrect class passcode.");
      } else {
        setPasscode("");
        onAuthenticated();
      }
    } catch {
      setAuthError("Network error while verifying passcode.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLockClassSession = async () => {
    await fetch("/api/auth/class", { method: "DELETE" });
    onLocked();
  };

  const resetForm = () => {
    clearQueuedFiles();
    setPersonName("");
    setCaption("");
    setSoloConfirmed(false);
    setCustomTagInput("");
    setError(null);
    setUploadProgress(null);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (queuedFiles.length === 0) {
      setError("Please select at least one photo to upload.");
      return;
    }
    if (!personName.trim()) {
      setError(
        photoType === "SOLO"
          ? "Please enter your name for the Solo Section."
          : "Please enter a group name or who's in the groufie."
      );
      return;
    }
    if (!caption.trim()) {
      setError("Please add a short caption or memory note.");
      return;
    }
    if (photoType === "SOLO" && !soloConfirmed) {
      setError(
        "Please confirm that only 1 person appears in each Solo photo."
      );
      return;
    }

    setSubmitting(true);
    const total = queuedFiles.length;
    setUploadProgress({ current: 1, total });

    const uploadedPhotos: PhotoDTO[] = [];
    const tokens: string[] = [];
    const remainingFailed: QueuedFile[] = [];
    let lastErrorMessage = "";

    try {
      for (let i = 0; i < queuedFiles.length; i++) {
        const item = queuedFiles[i];
        setUploadProgress({ current: i + 1, total });

        const optimizedFile = await compressPhotoForUpload(item.file);

        const formData = new FormData();
        formData.append("file", optimizedFile);
        formData.append("type", photoType);
        formData.append("personName", personName.trim());
        formData.append("caption", caption.trim());
        formData.append("takenAt", takenAt.trim());
        for (const tag of selectedTags) {
          formData.append("tags", tag);
        }

        const res = await fetch("/api/photos", {
          method: "POST",
          body: formData,
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          lastErrorMessage = data.error || `Failed to upload "${item.file.name}".`;
          remainingFailed.push(item);
        } else {
          if (data.photo) uploadedPhotos.push(data.photo);
          if (data.submissionToken) tokens.push(data.submissionToken);
          URL.revokeObjectURL(item.previewUrl);
        }
      }

      if (uploadedPhotos.length > 0 && soundEnabled) {
        playPolaroidClickSound();
      }

      if (remainingFailed.length > 0) {
        setQueuedFiles(remainingFailed);
        setError(
          uploadedPhotos.length > 0
            ? `Uploaded ${uploadedPhotos.length} of ${total}, but ${remainingFailed.length} failed: ${lastErrorMessage}`
            : lastErrorMessage
        );
        if (uploadedPhotos.length > 0) {
          onUploaded({
            photos: uploadedPhotos,
            submissionTokens: tokens,
            message:
              photoType === "SOLO"
                ? `Submitted ${uploadedPhotos.length} solo ${
                    uploadedPhotos.length === 1 ? "photo" : "photos"
                  } for human verification.`
                : `${uploadedPhotos.length} Polaroid ${
                    uploadedPhotos.length === 1 ? "groufie is" : "groufies are"
                  } live in the album!`,
          });
        }
        return;
      }

      const count = uploadedPhotos.length;
      const summaryMessage =
        photoType === "SOLO"
          ? count === 1
            ? "Submitted for human verification! Once approved, it will appear in the Solo Album."
            : `Submitted ${count} solo photos for human verification! Once approved, they will fan out under ${personName.trim()}.`
          : count === 1
          ? "Your Polaroid groufie is live in the BSIT Friends album!"
          : `${count} Polaroid groufies are now live in the BSIT Friends album!`;

      resetForm();
      onUploaded({
        photos: uploadedPhotos,
        submissionTokens: tokens,
        message: summaryMessage,
      });
      onClose();
    } catch {
      setError("Something went wrong uploading your photos. Please try again.");
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const count = queuedFiles.length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/65 p-0 sm:p-4 backdrop-blur-sm overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 30 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#fffaf3] p-5 sm:p-6 shadow-2xl border-t sm:border border-amber-900/15 max-h-[90vh] overflow-y-auto"
          >
            {/* Mobile bottom-sheet drag pill */}
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300 sm:hidden"
            />
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-stone-200/80">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-stone-900">
                  Add to BSIT Friends
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Upload one or multiple verified solo portraits or instant Polaroid
                  groufies
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close upload dialog"
                className="flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-stone-200/70 hover:text-stone-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!classAuthenticated ? (
              <form onSubmit={handlePasscodeSubmit} className="mt-5 space-y-4">
                <div className="rounded-2xl bg-amber-50/90 border border-amber-200/80 p-4 flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-200/70 text-amber-900">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div className="text-xs text-amber-950 space-y-1">
                    <p className="font-semibold text-sm">
                      Enter BSIT Class Passcode
                    </p>
                    <p className="leading-relaxed text-amber-900/85">
                      No account needed! Unlock uploads once on this browser using
                      your shared class passcode (or open your class invite link).
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="class-passcode-input"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    Class Passcode
                  </label>
                  <input
                    id="class-passcode-input"
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter class passkey"
                    required
                    autoFocus
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
                  />
                </div>

                {authError && (
                  <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#d96d43] hover:bg-[#c55d34] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-colors"
                >
                  {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Unlock BSIT Album Uploads
                </button>
              </form>
            ) : (
              <form onSubmit={handleUploadSubmit} className="mt-4 space-y-4">
                {/* Visible Class Passcode Session Indicator + Lock Button */}
                <div className="flex items-center justify-between rounded-xl bg-amber-50/80 border border-amber-200/70 px-3 py-1.5 text-[11px] text-amber-950">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <KeyRound className="h-3.5 w-3.5 text-amber-700" />
                    Class passcode unlocked on this browser
                  </span>
                  <button
                    type="button"
                    onClick={handleLockClassSession}
                    className="inline-flex items-center gap-1 font-semibold text-amber-900 hover:text-rose-700 transition-colors"
                  >
                    <Lock className="h-3 w-3" />
                    Lock
                  </button>
                </div>

                {/* Photo Type Switcher (Solo vs Groufie) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPhotoType("SOLO")}
                    className={`rounded-2xl border p-3 text-left transition-all ${
                      photoType === "SOLO"
                        ? "border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                        : "border-stone-200 bg-stone-100/70 hover:bg-stone-100"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-sm text-stone-900">
                      <ShieldCheck
                        className={`h-4 w-4 ${
                          photoType === "SOLO"
                            ? "text-emerald-600"
                            : "text-stone-500"
                        }`}
                      />
                      Solo Photo
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-500 leading-snug">
                      Human review: strictly 1 person only
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPhotoType("GROUFIE")}
                    className={`rounded-2xl border p-3 text-left transition-all ${
                      photoType === "GROUFIE"
                        ? "border-[#d96d43] bg-orange-50/75 ring-2 ring-[#d96d43]/20"
                        : "border-stone-200 bg-stone-100/70 hover:bg-stone-100"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-sm text-stone-900">
                      <Sparkles
                        className={`h-4 w-4 ${
                          photoType === "GROUFIE"
                            ? "text-[#d96d43]"
                            : "text-stone-500"
                        }`}
                      />
                      Groufie
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-500 leading-snug">
                      Instant upload to Polaroid album
                    </p>
                  </button>
                </div>

                {/* Multi-Photo Dropzone / Preview Grid */}
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFilesPick(e.dataTransfer.files);
                  }}
                  className="rounded-2xl border-2 border-dashed border-stone-300 bg-white/80 p-3.5 transition-colors hover:border-amber-500/70"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFilesPick(e.target.files)}
                  />

                  {queuedFiles.length > 0 ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-stone-700">
                          {queuedFiles.length}{" "}
                          {queuedFiles.length === 1 ? "photo" : "photos"} selected
                          <span className="font-normal text-stone-400">
                            {" "}
                            (max {MAX_FILES_PER_BATCH})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={clearQueuedFiles}
                          disabled={submitting}
                          className="font-semibold text-rose-600 hover:underline disabled:opacity-50"
                        >
                          Clear all
                        </button>
                      </div>

                      <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                        {queuedFiles.map((item) => (
                          <div
                            key={item.id}
                            className="group relative aspect-square overflow-hidden rounded-xl bg-stone-100 border border-stone-200 shadow-xs"
                          >
                            <img
                              src={item.previewUrl}
                              alt={item.file.name}
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => removeQueuedFile(item.id)}
                              aria-label={`Remove ${item.file.name}`}
                              className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-stone-900/80 text-white hover:bg-rose-600 transition-colors"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}

                        {queuedFiles.length < MAX_FILES_PER_BATCH && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => fileInputRef.current?.click()}
                            className="flex aspect-square flex-col items-center justify-center rounded-xl border border-dashed border-amber-500/60 bg-amber-50/60 hover:bg-amber-100/70 text-amber-800 transition-colors"
                          >
                            <Plus className="h-4 w-4" />
                            <span className="text-[10px] font-semibold mt-0.5">
                              Add more
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center py-4 text-center"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-800 mb-2">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-stone-800">
                        Click or drag photos here
                      </p>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        Select 1 to {MAX_FILES_PER_BATCH} photos at once · Large
                        phone photos auto-optimize for fast upload
                      </p>
                    </button>
                  )}
                </div>

                {/* Name + Date */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="person-name-input"
                      className="block text-xs font-semibold text-stone-700 mb-1"
                    >
                      {photoType === "SOLO" ? "Your Name" : "Group / Crew Name"}
                    </label>
                    <input
                      id="person-name-input"
                      type="text"
                      list={
                        photoType === "SOLO" && existingSoloNames.length > 0
                          ? "existing-solo-names"
                          : undefined
                      }
                      maxLength={60}
                      value={personName}
                      onChange={(e) => setPersonName(e.target.value)}
                      placeholder={
                        photoType === "SOLO"
                          ? "e.g. Bea Dela Cruz"
                          : "e.g. BSIT 4A Canteen Squad"
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/15"
                    />
                    {photoType === "SOLO" && existingSoloNames.length > 0 && (
                      <>
                        <datalist id="existing-solo-names">
                          {existingSoloNames.map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>

                        {exactSoloMatch ? (
                          <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <Check className="h-3.5 w-3.5 shrink-0" />
                            Will fan together with{" "}
                            <strong>{exactSoloMatch}</strong>&apos;s existing solo
                            photos!
                          </p>
                        ) : similarSoloMatches.length > 0 ? (
                          <div className="mt-2 rounded-xl bg-amber-50 border border-amber-300/80 p-2.5 space-y-1.5">
                            <p className="text-[11px] font-semibold text-amber-950">
                              Already in Solo Album? Tap to avoid a duplicate page:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {similarSoloMatches.map((match) => (
                                <button
                                  key={match}
                                  type="button"
                                  onClick={() => setPersonName(match)}
                                  className="inline-flex items-center gap-1 rounded-full bg-amber-700 hover:bg-amber-800 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs transition-colors"
                                >
                                  Use &ldquo;{match}&rdquo;
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="mt-1 text-[10px] text-stone-500">
                            Tip: Use the exact same name to fan multiple solo photos
                            together!
                          </p>
                        )}
                      </>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="taken-at-input"
                      className="block text-xs font-semibold text-stone-700 mb-1"
                    >
                      Date Label
                    </label>
                    <input
                      id="taken-at-input"
                      type="text"
                      maxLength={24}
                      value={takenAt}
                      onChange={(e) => setTakenAt(e.target.value)}
                      placeholder="Dec 2026"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/15"
                    />
                  </div>
                </div>

                {/* Caption */}
                <div>
                  <label
                    htmlFor="caption-input"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Caption / Handwritten Note
                  </label>
                  <textarea
                    id="caption-input"
                    rows={2}
                    maxLength={180}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder={
                      photoType === "SOLO"
                        ? "A short quote or favorite BSIT memory..."
                        : "Late night review and snack break with the best crew!"
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/15 resize-none"
                  />
                </div>

                {/* Hybrid Circle / Hashtags Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-stone-700">
                      Circle of Friends / Hashtags
                    </label>
                    <span className="text-[11px] text-stone-400">
                      {selectedTags.length}/6 selected
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {curatedTags.map((tag) => {
                      const active = selectedTags.some(
                        (t) => t.toLowerCase().replace(/^#+/, "") === tag.slug
                      );
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => toggleTag(tag.label)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
                            active
                              ? "bg-[#d96d43] text-white shadow-xs"
                              : "bg-stone-100 text-stone-700 hover:bg-amber-100/80"
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          {tag.label}
                        </button>
                      );
                    })}

                    {selectedTags
                      .filter(
                        (label) =>
                          !curatedTags.some(
                            (ct) =>
                              ct.slug === label.toLowerCase().replace(/^#+/, "")
                          )
                      )
                      .map((customLabel) => (
                        <button
                          key={customLabel}
                          type="button"
                          onClick={() => toggleTag(customLabel)}
                          className="inline-flex items-center gap-1 rounded-full bg-amber-700 px-2.5 py-1 text-xs font-medium text-white"
                        >
                          {customLabel}
                          <X className="h-3 w-3" />
                        </button>
                      ))}
                  </div>

                  <div className="relative">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomTag();
                          }
                        }}
                        placeholder="Add custom circle #hashtag (e.g. #DormBoys)"
                        className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-base sm:text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomTag()}
                        className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-stone-100 hover:bg-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-800 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </button>
                    </div>

                    {autocompleteMatches.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1 rounded-xl border border-stone-200 bg-white p-2 shadow-sm">
                        <span className="text-[10px] uppercase tracking-wider text-stone-400 w-full px-1">
                          Existing circles:
                        </span>
                        {autocompleteMatches.map((match) => (
                          <button
                            key={match.id}
                            type="button"
                            onClick={() => addCustomTag(match.label)}
                            className="rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-900"
                          >
                            {match.label} ({match.photoCount})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Human Verification Checklist for Solo Photos */}
                {photoType === "SOLO" && (
                  <label className="flex items-start gap-2.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={soloConfirmed}
                      onChange={(e) => setSoloConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-xs text-emerald-950 leading-relaxed">
                      <strong>1-Person Solo Check:</strong> I confirm{" "}
                      {count > 1 ? "each picture shows" : "this picture shows"} only{" "}
                      <strong>1 person</strong>. A human admin will review and
                      approve {count > 1 ? "them" : "it"} before appearing in the
                      Solo Album.
                    </span>
                  </label>
                )}

                {error && (
                  <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-md transition-colors disabled:opacity-60 ${
                    photoType === "SOLO"
                      ? "bg-emerald-700 hover:bg-emerald-800"
                      : "bg-[#d96d43] hover:bg-[#c55d34]"
                  }`}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting && uploadProgress
                    ? `Uploading ${uploadProgress.current} of ${uploadProgress.total}...`
                    : photoType === "SOLO"
                    ? count > 1
                      ? `Submit ${count} Solo Photos for Verification`
                      : "Submit Solo for Human Verification"
                    : count > 1
                    ? `Post ${count} Polaroids to Album`
                    : "Post Polaroid to Album"}
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
