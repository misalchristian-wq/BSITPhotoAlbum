"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Dices,
  HardDrive,
  Hash,
  KeyRound,
  Link2,
  Loader2,
  LogOut,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import type { CircleTagDTO, PhotoDTO } from "@/lib/types";
import {
  findSimilarSoloNames,
  isExactExistingSoloName,
} from "@/lib/nameMatch";

interface AccessConfigDTO {
  activePasscode: string;
  passcodeExpiresAt: string | null;
  isExpired: boolean;
  sessionVersion: number;
  sessionDurationMins: number;
  updatedAt: string;
}

interface AdminDashboardProps {
  initialAdminAuthenticated: boolean;
  cloudinaryConfigured: boolean;
}

const PRESET_REJECTION_REASONS = [
  "More than 1 person in photo — please upload this to Groufies instead!",
  "Photo is blurry or subject is unclear — please upload a clearer solo shot.",
  "Duplicate photo already published in the Solo Section.",
];

export function AdminDashboard({
  initialAdminAuthenticated,
  cloudinaryConfigured,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAdminAuthenticated);
  const [passcode, setPasscode] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [tab, setTab] = useState<"pending" | "published" | "circles" | "security">("pending");
  const [pending, setPending] = useState<PhotoDTO[]>([]);
  const [approved, setApproved] = useState<PhotoDTO[]>([]);
  const [rejected, setRejected] = useState<PhotoDTO[]>([]);
  const [tags, setTags] = useState<CircleTagDTO[]>([]);
  const [access, setAccess] = useState<AccessConfigDTO | null>(null);
  const [newPasscodeDraft, setNewPasscodeDraft] = useState("");
  const [expiryHoursDraft, setExpiryHoursDraft] = useState<string>("24");
  const [sessionMinsDraft, setSessionMinsDraft] = useState<number>(120);
  const [revokeOnSave, setRevokeOnSave] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [pendingNameDrafts, setPendingNameDrafts] = useState<
    Record<string, string>
  >({});
  const [editingLibraryId, setEditingLibraryId] = useState<string | null>(null);
  const [libraryNameDraft, setLibraryNameDraft] = useState<string>("");
  const [newCircleInput, setNewCircleInput] = useState("");
  const [libraryFilter, setLibraryFilter] = useState<"ALL" | "SOLO" | "GROUFIE">("ALL");
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const flashBanner = (msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => {
      setBannerMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [photosRes, tagsRes, accessRes] = await Promise.all([
        fetch("/api/admin/photos", { cache: "no-store" }),
        fetch("/api/tags", { cache: "no-store" }),
        fetch("/api/admin/access", { cache: "no-store" }),
      ]);
      if (photosRes.status === 401 || accessRes.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (photosRes.ok) {
        const data = await photosRes.json();
        setPending(data.pending || []);
        setApproved(data.approved || []);
        setRejected(data.rejected || []);
      }
      if (tagsRes.ok) {
        const tData = await tagsRes.json();
        setTags(tData.tags || []);
      }
      if (accessRes.ok) {
        const aData = await accessRes.json();
        if (aData.access) {
          setAccess(aData.access);
          setNewPasscodeDraft(aData.access.activePasscode);
          setSessionMinsDraft(aData.access.sessionDurationMins);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    loadAdminData();

    // Auto-logout /admin cleanly if the 1-hour admin session expires
    const checkAdminSession = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/auth/status", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { adminAuthenticated?: boolean };
        if (!data.adminAuthenticated) {
          setAuthenticated(false);
        }
      } catch {
        // ignore transient network errors
      }
    };

    const interval = setInterval(checkAdminSession, 30_000);
    window.addEventListener("focus", checkAdminSession);
    document.addEventListener("visibilitychange", checkAdminSession);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", checkAdminSession);
      document.removeEventListener("visibilitychange", checkAdminSession);
    };
  }, [authenticated, loadAdminData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Invalid admin passcode.");
      } else {
        setPasscode("");
        setAuthenticated(true);
      }
    } catch {
      setLoginError("Network error while signing in.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/admin", { method: "DELETE" });
    setAuthenticated(false);
  };

  const handleApprove = async (photo: PhotoDTO) => {
    setBusyId(photo.id);
    try {
      const editedName = (
        pendingNameDrafts[photo.id] ?? photo.personName
      ).trim();
      const res = await fetch(`/api/admin/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          personName: editedName || photo.personName,
        }),
      });
      if (res.ok) {
        flashBanner(
          `Approved ${editedName || photo.personName}'s solo photo — now live in Solo Album!`
        );
        await loadAdminData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleRenamePublished = async (photo: PhotoDTO, nextName?: string) => {
    const cleaned = (nextName ?? libraryNameDraft).trim();
    if (!cleaned) return;
    setBusyId(photo.id);
    try {
      const res = await fetch(`/api/admin/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          personName: cleaned,
        }),
      });
      if (res.ok) {
        setEditingLibraryId(null);
        setLibraryNameDraft("");
        flashBanner(`Updated name to "${cleaned}" — stacked automatically!`);
        await loadAdminData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (photo: PhotoDTO, reason?: string) => {
    setBusyId(photo.id);
    try {
      const chosenReason =
        (reason || rejectDrafts[photo.id] || "").trim() ||
        PRESET_REJECTION_REASONS[0];

      const res = await fetch(`/api/admin/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          rejectionReason: chosenReason,
        }),
      });
      if (res.ok) {
        flashBanner(`Rejected ${photo.personName}'s submission with feedback.`);
        await loadAdminData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePhoto = async (photo: PhotoDTO) => {
    setBusyId(photo.id);
    try {
      const res = await fetch(`/api/admin/photos/${photo.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        flashBanner(`Removed "${photo.personName}" from album.`);
        await loadAdminData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleAddCuratedCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCircleInput.trim()) return;
    setBusyId("add-tag");
    try {
      const res = await fetch("/api/admin/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: newCircleInput.trim(), isCurated: true }),
      });
      if (res.ok) {
        setNewCircleInput("");
        flashBanner("Curated circle hashtag added to top filter bar!");
        await loadAdminData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCurated = async (tag: CircleTagDTO) => {
    setBusyId(tag.id);
    try {
      const res = await fetch(`/api/admin/tags/${tag.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCurated: !tag.isCurated }),
      });
      if (res.ok) {
        await loadAdminData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTag = async (tag: CircleTagDTO) => {
    setBusyId(tag.id);
    try {
      const res = await fetch(`/api/admin/tags/${tag.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        flashBanner(`Deleted circle ${tag.label}.`);
        await loadAdminData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePasskey = async (options?: {
    generateRandom?: boolean;
    expireNow?: boolean;
    revokeOnly?: boolean;
  }) => {
    setBusyId("security");
    try {
      const payload: Record<string, unknown> = {};
      if (options?.revokeOnly) {
        payload.revokeAllSessions = true;
      } else if (options?.expireNow) {
        payload.passcodeExpiresInHours = 0;
        payload.revokeAllSessions = true;
      } else {
        if (options?.generateRandom) {
          payload.generateRandom = true;
        } else if (newPasscodeDraft.trim()) {
          payload.activePasscode = newPasscodeDraft.trim();
        }
        payload.passcodeExpiresInHours =
          expiryHoursDraft === "never" ? null : Number(expiryHoursDraft);
        payload.sessionDurationMins = sessionMinsDraft;
        payload.revokeAllSessions = revokeOnSave;
      }

      const res = await fetch("/api/admin/access", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.access) {
        setAccess(data.access);
        setNewPasscodeDraft(data.access.activePasscode);
        setSessionMinsDraft(data.access.sessionDurationMins);
        if (options?.revokeOnly) {
          flashBanner(
            `Session key rotated to v${data.access.sessionVersion} — all devices must re-enter the passkey!`
          );
        } else if (options?.expireNow) {
          flashBanner("Passkey expired immediately & all active sessions logged out!");
        } else {
          flashBanner(
            `Saved passkey "${data.access.activePasscode}"${
              revokeOnSave ? " and logged out previous sessions" : ""
            }!`
          );
        }
      } else {
        flashBanner(data.error || "Could not update passkey settings.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flashBanner(`${label} copied to clipboard!`);
    } catch {
      flashBanner("Could not copy automatically — please select and copy manually.");
    }
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen desk-wood-day flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#fffaf3] p-7 shadow-2xl border border-amber-900/15">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:underline mb-5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to BSIT Friends Album
          </Link>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold text-stone-900">
                Solo Verification Studio
              </h1>
              <p className="text-xs text-stone-500">
                Human review gate for the BSIT Friends Solo Section
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 mt-5">
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Admin Passcode
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="admin-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  required
                  autoFocus
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3.5 text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>

            {loginError && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-colors"
            >
              {loginLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Open Verification Studio
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredPublished = approved.filter((p) =>
    libraryFilter === "ALL" ? true : p.type === libraryFilter
  );

  const existingSoloNames = Array.from(
    new Map(
      approved
        .filter((p) => p.type === "SOLO")
        .map((p) => [p.personName.trim().toLowerCase(), p.personName.trim()])
    ).values()
  );

  return (
    <div className="min-h-screen desk-wood-day px-3 sm:px-6 py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Admin Header */}
        <header className="rounded-2xl bg-[#fffaf3]/95 backdrop-blur-md p-4 sm:p-5 shadow-lg border border-amber-900/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
              title="Back to Album"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-serif text-xl sm:text-2xl font-bold text-stone-900">
                BSIT Friends · Human Verification Studio
              </h1>
              <p className="text-xs text-stone-500">
                Approve verified 1-person solo portraits, manage Polaroids & curate
                friend circles
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Cloudinary Status Pill */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                cloudinaryConfigured
                  ? "bg-sky-50 text-sky-800 border border-sky-200"
                  : "bg-amber-50 text-amber-900 border border-amber-200"
              }`}
            >
              {cloudinaryConfigured ? (
                <>
                  <Cloud className="h-3.5 w-3.5" />
                  Cloudinary Active
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5" />
                  Local Storage Mode (Add Cloudinary keys in .env)
                </>
              )}
            </span>

            <button
              type="button"
              onClick={loadAdminData}
              className="inline-flex items-center gap-1 rounded-full bg-stone-100 hover:bg-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full bg-stone-800 hover:bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#fffaf3]/95 p-4 shadow-sm border border-amber-900/10">
            <p className="text-xs font-medium text-stone-500">Pending Solo Review</p>
            <p className="mt-1 font-serif text-3xl font-bold text-amber-700">
              {pending.length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#fffaf3]/95 p-4 shadow-sm border border-amber-900/10">
            <p className="text-xs font-medium text-stone-500">Verified Solos</p>
            <p className="mt-1 font-serif text-3xl font-bold text-emerald-700">
              {approved.filter((p) => p.type === "SOLO").length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#fffaf3]/95 p-4 shadow-sm border border-amber-900/10">
            <p className="text-xs font-medium text-stone-500">Instant Groufies</p>
            <p className="mt-1 font-serif text-3xl font-bold text-[#d96d43]">
              {approved.filter((p) => p.type === "GROUFIE").length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#fffaf3]/95 p-4 shadow-sm border border-amber-900/10">
            <p className="text-xs font-medium text-stone-500">Rejected Solos</p>
            <p className="mt-1 font-serif text-3xl font-bold text-stone-600">
              {rejected.length}
            </p>
          </div>
        </div>

        {bannerMsg && (
          <div className="rounded-2xl bg-emerald-800 text-emerald-50 px-4 py-3 text-xs sm:text-sm font-medium shadow-md">
            {bannerMsg}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("pending")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
              tab === "pending"
                ? "bg-stone-900 text-amber-50 shadow-md"
                : "bg-[#fffaf3]/90 text-stone-700 hover:bg-white"
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Pending Solo Queue
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs text-stone-950 font-bold">
              {pending.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("published")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
              tab === "published"
                ? "bg-stone-900 text-amber-50 shadow-md"
                : "bg-[#fffaf3]/90 text-stone-700 hover:bg-white"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Published Library ({approved.length})
          </button>

          <button
            type="button"
            onClick={() => setTab("circles")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
              tab === "circles"
                ? "bg-stone-900 text-amber-50 shadow-md"
                : "bg-[#fffaf3]/90 text-stone-700 hover:bg-white"
            }`}
          >
            <Hash className="h-4 w-4" />
            Curated Circles ({tags.length})
          </button>

          <button
            type="button"
            onClick={() => setTab("security")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all ${
              tab === "security"
                ? "bg-stone-900 text-amber-50 shadow-md"
                : "bg-[#fffaf3]/90 text-stone-700 hover:bg-white"
            }`}
          >
            <KeyRound className="h-4 w-4" />
            Passkey &amp; Sessions
            {access?.isExpired && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                Expired
              </span>
            )}
          </button>
        </div>

        {/* TAB 1: PENDING SOLO QUEUE */}
        {tab === "pending" && (
          <section className="space-y-4">
            {pending.length === 0 ? (
              <div className="rounded-3xl bg-[#fffaf3]/95 p-10 text-center shadow-md border border-amber-900/10">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 mb-3" />
                <h2 className="font-serif text-2xl font-bold text-stone-900">
                  All caught up!
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  No solo photos waiting for human verification right now.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {pending.map((photo) => {
                  const currentDraftName =
                    pendingNameDrafts[photo.id] ?? photo.personName;
                  const exactMatch = isExactExistingSoloName(
                    currentDraftName,
                    existingSoloNames
                  );
                  const similarMatches = exactMatch
                    ? []
                    : findSimilarSoloNames(currentDraftName, existingSoloNames);

                  return (
                    <article
                      key={photo.id}
                      className="rounded-3xl bg-[#fffaf3] p-5 shadow-lg border border-amber-900/15 flex flex-col gap-4"
                    >
                      <div className="flex flex-col sm:flex-row gap-4">
                        <div className="w-full sm:w-44 aspect-[4/5] shrink-0 overflow-hidden rounded-2xl bg-stone-100 border border-stone-200 shadow-xs">
                          <img
                            src={photo.imageUrl}
                            alt={photo.personName}
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="flex-1 space-y-2.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                            Human Check: Verify 1 Person Only
                          </span>

                          {/* Editable name field so admin can fix typos/merge before approving */}
                          <div>
                            <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-400 mb-1">
                              Classmate Name (editable before approve)
                            </label>
                            <input
                              type="text"
                              value={currentDraftName}
                              onChange={(e) =>
                                setPendingNameDrafts((prev) => ({
                                  ...prev,
                                  [photo.id]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 font-serif text-base font-bold text-stone-900 focus:border-emerald-600 focus:outline-none"
                            />
                            {exactMatch && (
                              <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                                <Users className="h-3 w-3" />
                                Will merge into <strong>{exactMatch}</strong>&apos;s
                                fanned stack
                              </p>
                            )}
                            {similarMatches.length > 0 && (
                              <div className="mt-1.5 rounded-xl bg-amber-50 border border-amber-300/80 p-2 space-y-1">
                                <p className="text-[11px] font-semibold text-amber-950">
                                  Possible typo — merge with existing classmate?
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {similarMatches.map((match) => (
                                    <button
                                      key={match}
                                      type="button"
                                      onClick={() =>
                                        setPendingNameDrafts((prev) => ({
                                          ...prev,
                                          [photo.id]: match,
                                        }))
                                      }
                                      className="rounded-full bg-amber-700 hover:bg-amber-800 px-2.5 py-0.5 text-[11px] font-semibold text-white transition-colors"
                                    >
                                      Merge → {match}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          <p className="font-hand text-xl text-stone-700 leading-snug">
                            &ldquo;{photo.caption}&rdquo;
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {photo.tags.map((t) => (
                              <span
                                key={t.id}
                                className="rounded-full bg-amber-100/80 px-2.5 py-0.5 text-xs font-medium text-amber-950"
                              >
                                {t.label}
                              </span>
                            ))}
                          </div>
                          <p className="text-[11px] text-stone-400">
                            Uploaded {new Date(photo.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      {/* Approve / Reject Controls */}
                      <div className="space-y-3 pt-3 border-t border-stone-200">
                        <button
                          type="button"
                          disabled={busyId === photo.id}
                          onClick={() => handleApprove(photo)}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Confirm 1 Person &amp; Approve Solo
                        </button>

                        <div className="space-y-2 rounded-2xl bg-rose-50/70 border border-rose-200/70 p-3">
                          <p className="text-[11px] font-semibold text-rose-900">
                            Or reject with feedback:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_REJECTION_REASONS.map((reason, idx) => (
                              <button
                                key={idx}
                                type="button"
                                disabled={busyId === photo.id}
                                onClick={() => handleReject(photo, reason)}
                                className="rounded-lg bg-white hover:bg-rose-100 border border-rose-200 px-2.5 py-1 text-[11px] font-medium text-rose-800 text-left transition-colors"
                              >
                                {idx === 0
                                  ? "2+ People (Use Groufies)"
                                  : idx === 1
                                  ? "Blurry / Unclear"
                                  : "Duplicate"}
                              </button>
                            ))}
                          </div>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={rejectDrafts[photo.id] || ""}
                              onChange={(e) =>
                                setRejectDrafts((prev) => ({
                                  ...prev,
                                  [photo.id]: e.target.value,
                                }))
                              }
                              placeholder="Custom rejection reason..."
                              className="flex-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:outline-none focus:border-rose-400"
                            />
                            <button
                              type="button"
                              disabled={busyId === photo.id}
                              onClick={() => handleReject(photo)}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PUBLISHED LIBRARY */}
        {tab === "published" && (
          <section className="rounded-3xl bg-[#fffaf3]/95 p-5 shadow-md border border-amber-900/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-bold text-stone-900">
                Live Album Photos
              </h2>
              <div className="flex gap-1.5">
                {(["ALL", "SOLO", "GROUFIE"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setLibraryFilter(f)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      libraryFilter === f
                        ? "bg-amber-700 text-white"
                        : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPublished.map((photo) => {
                const isEditing = editingLibraryId === photo.id;
                const libSuggestions =
                  isEditing && photo.type === "SOLO"
                    ? findSimilarSoloNames(libraryNameDraft, existingSoloNames)
                    : [];

                return (
                  <div
                    key={photo.id}
                    className="flex gap-3 rounded-2xl bg-white p-3 border border-stone-200 shadow-xs"
                  >
                    <img
                      src={photo.imageUrl}
                      alt={photo.personName}
                      className="h-24 w-24 shrink-0 rounded-xl object-cover bg-stone-100"
                    />
                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            photo.type === "SOLO"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-orange-100 text-orange-800"
                          }`}
                        >
                          {photo.type}
                        </span>

                        {isEditing ? (
                          <div className="mt-1.5 space-y-1.5">
                            <input
                              type="text"
                              value={libraryNameDraft}
                              onChange={(e) =>
                                setLibraryNameDraft(e.target.value)
                              }
                              className="w-full rounded-lg border border-stone-300 px-2 py-1 text-xs font-semibold text-stone-900 focus:border-emerald-600 focus:outline-none"
                            />
                            {libSuggestions.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {libSuggestions.map((match) => (
                                  <button
                                    key={match}
                                    type="button"
                                    onClick={() =>
                                      handleRenamePublished(photo, match)
                                    }
                                    className="rounded-full bg-amber-100 hover:bg-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-950"
                                  >
                                    → {match}
                                  </button>
                                ))}
                              </div>
                            )}
                            <div className="flex gap-1">
                              <button
                                type="button"
                                disabled={busyId === photo.id}
                                onClick={() => handleRenamePublished(photo)}
                                className="rounded-lg bg-emerald-700 hover:bg-emerald-800 px-2 py-1 text-[10px] font-semibold text-white"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLibraryId(null);
                                  setLibraryNameDraft("");
                                }}
                                className="rounded-lg bg-stone-100 hover:bg-stone-200 px-2 py-1 text-[10px] font-semibold text-stone-700"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="mt-1 truncate font-serif text-sm font-bold text-stone-900">
                              {photo.personName}
                            </p>
                            <p className="text-xs text-stone-500 line-clamp-2">
                              {photo.caption}
                            </p>
                          </>
                        )}
                      </div>

                      {!isEditing && (
                        <div className="flex justify-end gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLibraryId(photo.id);
                              setLibraryNameDraft(photo.personName);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-100"
                          >
                            <Pencil className="h-3 w-3" />
                            Rename
                          </button>
                          <button
                            type="button"
                            disabled={busyId === photo.id}
                            onClick={() => handleDeletePhoto(photo)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: CURATED CIRCLES */}
        {tab === "circles" && (
          <section className="rounded-3xl bg-[#fffaf3]/95 p-5 shadow-md border border-amber-900/10 space-y-5">
            <div>
              <h2 className="font-serif text-xl font-bold text-stone-900">
                Manage Friend Circles & Hashtags
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Pinned circles stay featured in the top filter bar and upload tag
                picker so classmates don&apos;t split groups with typos.
              </p>
            </div>

            <form
              onSubmit={handleAddCuratedCircle}
              className="flex flex-wrap gap-2 max-w-md"
            >
              <input
                type="text"
                value={newCircleInput}
                onChange={(e) => setNewCircleInput(e.target.value)}
                placeholder="e.g. #CapstoneSquad or #BSIT4C"
                className="flex-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-amber-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busyId === "add-tag"}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d96d43] hover:bg-[#c55d34] px-4 py-2 text-sm font-semibold text-white shadow-xs"
              >
                <Plus className="h-4 w-4" />
                Add Curated Circle
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {tags.map((tag) => (
                <div
                  key={tag.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 border border-stone-200"
                >
                  <div>
                    <p className="font-semibold text-sm text-stone-900">
                      {tag.label}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {tag.photoCount} published{" "}
                      {tag.photoCount === 1 ? "photo" : "photos"} ·{" "}
                      {tag.isCurated ? "Pinned Curated" : "Community Tag"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busyId === tag.id}
                      onClick={() => handleToggleCurated(tag)}
                      title={
                        tag.isCurated
                          ? "Unpin from curated bar"
                          : "Pin to curated bar"
                      }
                      className={`rounded-lg p-1.5 transition-colors ${
                        tag.isCurated
                          ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                          : "bg-stone-100 text-stone-500 hover:bg-stone-200"
                      }`}
                    >
                      {tag.isCurated ? (
                        <PinOff className="h-3.5 w-3.5" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === tag.id}
                      onClick={() => handleDeleteTag(tag)}
                      title="Delete circle tag"
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 4: PASSKEY EXPIRATION & SESSION KEY CONTROL */}
        {tab === "security" && access && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Current Status & Quick Share */}
            <div className="rounded-3xl bg-[#fffaf3]/95 p-5 sm:p-6 shadow-md border border-amber-900/10 space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl font-bold text-stone-900">
                    Active Class Passkey
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Share with BSIT classmates — expires automatically on your
                    schedule
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                    access.isExpired
                      ? "bg-rose-100 text-rose-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {access.isExpired ? "Expired" : "Active"}
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
                      Current Passkey
                    </p>
                    <p className="font-mono text-2xl font-bold tracking-wider text-stone-900 mt-0.5">
                      {access.activePasscode}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(access.activePasscode, "Class passkey")
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-stone-100 hover:bg-stone-200 px-3 py-2 text-xs font-semibold text-stone-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/?invite=${encodeURIComponent(
                          access.activePasscode
                        )}`;
                        copyToClipboard(url, "Invite link");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-100 hover:bg-amber-200 px-3 py-2 text-xs font-semibold text-amber-950"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Invite Link
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-100 text-xs">
                  <div>
                    <p className="text-stone-400">Passkey Expires</p>
                    <p className="font-semibold text-stone-800 mt-0.5">
                      {access.passcodeExpiresAt
                        ? new Date(access.passcodeExpiresAt).toLocaleString()
                        : "Never (manual rotation)"}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-400">Session Timeout / Key</p>
                    <p className="font-semibold text-stone-800 mt-0.5">
                      {access.sessionDurationMins >= 60
                        ? `${(access.sessionDurationMins / 60).toFixed(
                            access.sessionDurationMins % 60 === 0 ? 0 : 1
                          )} hr`
                        : `${access.sessionDurationMins} mins`}{" "}
                      · Key v{access.sessionVersion}
                    </p>
                  </div>
                </div>
              </div>

              {/* Emergency Session Revocation */}
              <div className="rounded-2xl bg-rose-50/80 border border-rose-200 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-950">
                    <p className="font-bold text-sm">
                      Emergency Session Key Rotation
                    </p>
                    <p className="mt-0.5 leading-relaxed text-rose-900/85">
                      Left logged in at ComLab or someone leaked the code? Rotate
                      the session key to instantly log out every phone and browser.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === "security"}
                    onClick={() => handleSavePasskey({ revokeOnly: true })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white shadow-xs"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Rotate Session Key (Kick All Devices)
                  </button>
                  <button
                    type="button"
                    disabled={busyId === "security"}
                    onClick={() => handleSavePasskey({ expireNow: true })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-rose-100 border border-rose-300 px-3.5 py-2 text-xs font-semibold text-rose-800"
                  >
                    Expire Passkey Now
                  </button>
                </div>
              </div>
            </div>

            {/* Update Passkey, Expiry Timer & Session Duration */}
            <div className="rounded-3xl bg-[#fffaf3]/95 p-5 sm:p-6 shadow-md border border-amber-900/10 space-y-4">
              <div>
                <h2 className="font-serif text-xl font-bold text-stone-900">
                  Update Passkey &amp; Expiration
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Takes effect immediately — no Vercel redeploy needed
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  New Class Passkey
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPasscodeDraft}
                    onChange={(e) => setNewPasscodeDraft(e.target.value)}
                    placeholder="e.g. BSIT-2026"
                    className="flex-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-base sm:text-sm font-mono text-stone-900 focus:border-amber-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busyId === "security"}
                    onClick={() => handleSavePasskey({ generateRandom: true })}
                    title="Generate a random passkey and save"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 hover:bg-stone-900 px-3.5 py-2 text-xs font-semibold text-amber-50"
                  >
                    <Dices className="h-4 w-4" />
                    Random
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Passkey Expires After
                  </label>
                  <select
                    value={expiryHoursDraft}
                    onChange={(e) => setExpiryHoursDraft(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm text-stone-900 focus:border-amber-600 focus:outline-none"
                  >
                    <option value="1">1 hour</option>
                    <option value="6">6 hours</option>
                    <option value="12">12 hours</option>
                    <option value="24">24 hours (1 day)</option>
                    <option value="72">3 days</option>
                    <option value="168">7 days</option>
                    <option value="never">No automatic expiry</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Classmate Session Timeout
                  </label>
                  <select
                    value={sessionMinsDraft}
                    onChange={(e) => setSessionMinsDraft(Number(e.target.value))}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm text-stone-900 focus:border-amber-600 focus:outline-none"
                  >
                    <option value={15}>15 minutes (strict)</option>
                    <option value={30}>30 minutes</option>
                    <option value={60}>1 hour</option>
                    <option value={120}>2 hours (recommended)</option>
                    <option value={360}>6 hours</option>
                    <option value={1440}>24 hours</option>
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={revokeOnSave}
                  onChange={(e) => setRevokeOnSave(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-400 text-amber-700 focus:ring-amber-600"
                />
                <span className="text-xs text-amber-950 leading-relaxed">
                  <strong>Rotate session key on save:</strong> Immediately sign out
                  all currently open browsers/phones so everyone uses the updated
                  passkey.
                </span>
              </label>

              <button
                type="button"
                disabled={busyId === "security"}
                onClick={() => handleSavePasskey()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white shadow-md transition-colors"
              >
                {busyId === "security" && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Save Passkey &amp; Session Settings
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
