"use client";

import { FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { MODES, type Scan } from "@/lib/types";

interface RecentScansProps {
  scans: Scan[];
  onOpen: (scan: Scan) => void;
  onClear: () => void;
}

function formatCount(scan: Scan): string {
  const count = MODES.filter((mode) => scan.results[mode]).length;
  return count === 1 ? "1 format" : `${count} formats`;
}

export default function RecentScans({ scans, onOpen, onClear }: RecentScansProps) {
  const [confirming, setConfirming] = useState(false);

  // The "tap again" confirmation quietly resets after a few seconds.
  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 3000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  if (scans.length === 0) return null;

  return (
    <section aria-label="Recent scans">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-muted">Recent scans</h2>
        <button
          type="button"
          onClick={() => {
            if (confirming) {
              onClear();
              setConfirming(false);
            } else {
              setConfirming(true);
            }
          }}
          className={`-mr-2 rounded-md px-2 py-1 text-sm ${
            confirming ? "font-medium text-bad" : "text-faint hover:text-fg"
          }`}
        >
          {confirming ? "Tap again to clear" : "Clear"}
        </button>
      </div>

      <ul className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
        {scans.map((scan) => (
          <li key={scan.id} className="shrink-0">
            <button
              type="button"
              onClick={() => onOpen(scan)}
              className="flex h-14 max-w-56 items-center gap-2.5 rounded-xl border border-line bg-surface py-1.5 pl-1.5 pr-3.5 text-left transition-colors hover:border-line-strong"
            >
              {scan.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={scan.thumb}
                  alt=""
                  className="size-10 shrink-0 rounded-lg border border-line object-cover"
                />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted">
                  <FileText aria-hidden className="size-4" />
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{scan.title}</span>
                <span className="block text-xs text-faint">{formatCount(scan)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
