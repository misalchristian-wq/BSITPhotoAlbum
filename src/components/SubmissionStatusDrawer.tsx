"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import type { SubmissionStatusDTO } from "@/lib/types";

interface SubmissionStatusDrawerProps {
  open: boolean;
  tokens: string[];
  onClose: () => void;
  onApprovedDetected?: () => void;
}

export function SubmissionStatusDrawer({
  open,
  tokens,
  onClose,
  onApprovedDetected,
}: SubmissionStatusDrawerProps) {
  const [items, setItems] = useState<SubmissionStatusDTO[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchStatuses = useCallback(async () => {
    if (tokens.length === 0) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/photos/status?tokens=${encodeURIComponent(tokens.join(","))}`
      );
      if (res.ok) {
        const data = await res.json();
        const list: SubmissionStatusDTO[] = data.submissions || [];
        setItems(list);
        if (list.some((item) => item.status === "APPROVED")) {
          onApprovedDetected?.();
        }
      }
    } finally {
      setLoading(false);
    }
  }, [tokens, onApprovedDetected]);

  useEffect(() => {
    if (open) {
      fetchStatuses();
    }
  }, [open, fetchStatuses]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-stone-950/55 backdrop-blur-xs"
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col bg-[#fffaf3] p-5 shadow-2xl border-l border-amber-900/15"
          >
            <div className="flex items-center justify-between pb-4 border-b border-stone-200">
              <div>
                <h2 className="font-serif text-xl font-bold text-stone-900">
                  My Solo Submissions
                </h2>
                <p className="text-xs text-stone-500">
                  Track human verification status for photos uploaded on this device
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={fetchStatuses}
                  aria-label="Refresh submission status"
                  className="rounded-full p-2 text-stone-500 hover:bg-stone-200/70 hover:text-stone-800"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="rounded-full p-2 text-stone-500 hover:bg-stone-200/70 hover:text-stone-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
              {tokens.length === 0 || items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-6 text-center">
                  <ShieldAlert className="mx-auto h-7 w-7 text-stone-400 mb-2" />
                  <p className="text-sm font-semibold text-stone-700">
                    No solo submissions tracked yet
                  </p>
                  <p className="mt-1 text-xs text-stone-500 leading-relaxed">
                    When you upload a Solo photo, it appears here so you can see
                    when an admin verifies and publishes it.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 rounded-2xl bg-white p-3 shadow-xs border border-stone-200/80"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.personName}
                      className="h-20 w-16 shrink-0 rounded-lg object-cover bg-stone-100"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-serif text-sm font-semibold text-stone-900">
                          {item.personName}
                        </p>
                        {item.status === "PENDING" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            <Clock className="h-3 w-3" />
                            Pending Review
                          </span>
                        )}
                        {item.status === "APPROVED" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified & Live
                          </span>
                        )}
                        {item.status === "REJECTED" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                            <XCircle className="h-3 w-3" />
                            Needs Retake
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-stone-600 line-clamp-2">
                        {item.caption}
                      </p>

                      {item.status === "REJECTED" && item.rejectionReason && (
                        <p className="rounded-lg bg-rose-50 border border-rose-200/80 px-2 py-1 text-[11px] text-rose-800">
                          <strong>Reviewer note:</strong> {item.rejectionReason}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
