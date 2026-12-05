"use client";

import { Camera, ImagePlus, LoaderCircle, X } from "lucide-react";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type { PageImage } from "@/lib/types";

interface CaptureZoneProps {
  pages: PageImage[];
  maxPages: number;
  /** True while photos are being compressed on the device. */
  compressing: boolean;
  disabled: boolean;
  onAddFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
}

export default function CaptureZone({
  pages,
  maxPages,
  compressing,
  disabled,
  onAddFiles,
  onRemove,
}: CaptureZoneProps) {
  const cameraInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const full = pages.length >= maxPages;
  const locked = disabled || compressing || full;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    // Reset so picking the same photo twice in a row still fires a change event.
    event.target.value = "";
    if (files.length > 0) onAddFiles(files);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (locked) return;
    const files = Array.from(event.dataTransfer.files).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (files.length > 0) onAddFiles(files);
  }

  const heading =
    pages.length === 0
      ? "Snap a page of your notes"
      : full
        ? `All ${maxPages} pages added`
        : "Add another page";

  return (
    <section
      aria-label="Add photos of your notes"
      onDragOver={(event) => {
        event.preventDefault();
        if (!locked) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`viewfinder rounded-2xl border bg-surface px-5 pb-5 pt-7 transition-colors ${
        dragging ? "border-accent" : "border-line"
      }`}
    >
      <span aria-hidden className="viewfinder-bottom" />

      {/* Opens the rear camera straight away on phones. */}
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />
      {/* Opens the photo library / file picker. */}
      <input
        ref={uploadInput}
        type="file"
        accept="image/*"
        multiple
        onChange={handleChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />

      <div className="text-center">
        <h1 className="text-[1.375rem] font-semibold leading-tight tracking-tight">{heading}</h1>
        <p className="mx-auto mt-1.5 max-w-[30ch] text-sm text-muted">
          Notes, textbook pages, or worksheets. Up to {maxPages} pages per scan.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={locked}
          onClick={() => cameraInput.current?.click()}
          className="flex h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-xl bg-fg text-sm font-semibold text-bg transition-transform active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
        >
          <Camera aria-hidden className="size-5" />
          Snap Photo
        </button>
        <button
          type="button"
          disabled={locked}
          onClick={() => uploadInput.current?.click()}
          className="flex h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface text-sm font-semibold text-fg transition-transform hover:bg-surface-2 active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
        >
          <ImagePlus aria-hidden className="size-5" />
          Upload Image
        </button>
      </div>

      {pages.length > 0 || compressing ? (
        <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
          <ul className="flex gap-2.5">
            {pages.map((page, index) => (
              <li key={page.id} className="relative">
                {/* A data URL preview: next/image adds nothing here. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={page.dataUrl}
                  alt={`Page ${index + 1}`}
                  className="size-14 rounded-lg border border-line object-cover"
                />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onRemove(page.id)}
                  aria-label={`Remove page ${index + 1}`}
                  className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border border-line-strong bg-surface text-fg shadow-sm disabled:opacity-40"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
            {compressing ? (
              <li className="flex size-14 items-center justify-center rounded-lg border border-dashed border-line-strong text-muted">
                <LoaderCircle aria-hidden className="spin size-4" />
                <span className="sr-only">Shrinking photo</span>
              </li>
            ) : null}
          </ul>
          <p className="ml-auto text-right text-sm tabular-nums text-muted">
            {pages.length} of {maxPages}
            <span className="block text-xs text-faint">pages</span>
          </p>
        </div>
      ) : null}
    </section>
  );
}
