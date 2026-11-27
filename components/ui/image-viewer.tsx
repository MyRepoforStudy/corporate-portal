"use client";

import { X } from "lucide-react";
import { useModalClose } from "@/lib/hooks/use-modal-close";

/**
 * A picture at its own size, over everything (z-50): the whole of it, scrolling down for a tall infographic.
 * Used for the pictures of news and vacancies. Escape, the cross or a click beside the picture closes it.
 */
export function ImageViewer({ src, closeLabel, onClose }: { src: string; closeLabel: string; onClose: () => void }) {
  const { closing, close } = useModalClose(onClose);
  return (
    <div
      className={`modal-overlay fixed inset-0 z-50 overflow-y-auto bg-black/80 ${closing ? "is-closing" : ""}`}
      onClick={close}
    >
      <button
        type="button"
        onClick={close}
        aria-label={closeLabel}
        className="fixed right-4 top-4 z-10 rounded-full bg-black/40 p-1.5 text-white/90 hover:text-white"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>
      <div className="flex min-h-full items-center justify-center p-4 sm:p-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          onClick={(e) => e.stopPropagation()}
          className="modal-panel h-auto w-auto max-w-full rounded-lg shadow-2xl"
        />
      </div>
    </div>
  );
}
