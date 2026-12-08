"use client";

import { createPortal } from "react-dom";
import { User, X } from "lucide-react";
import { useModalClose } from "@/lib/hooks/use-modal-close";
import { useI18n } from "@/components/i18n-provider";

/** The photo over the whole page. It goes straight into <body>: inside a parent with a transform, a filter or a
 * kept animation (the side panel of the org chart, a modal) a fixed overlay would be trapped in that parent. */
export function PhotoLightbox({
  src,
  onClose,
  closeLabel,
}: {
  src: string;
  onClose: () => void;
  /** Default: "Закрыть" in the reader's language. */
  closeLabel?: string;
}) {
  const common = useI18n().dict.common;
  const { closing, close } = useModalClose(onClose);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className={`modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 ${closing ? "is-closing" : ""}`}
      onClick={close}
    >
      <button
        type="button"
        onClick={close}
        aria-label={closeLabel ?? common.close}
        className="absolute right-4 top-4 text-white/80 hover:text-white"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        draggable={false}
        onClick={(e) => e.stopPropagation()}
        className="modal-panel max-h-[85vh] max-w-[85vw] select-none rounded-lg object-contain shadow-2xl"
      />
    </div>,
    document.body
  );
}

/** Small wrapper: renders a photo that opens it full-size on click without
 * triggering a parent row/card's own onClick (stopPropagation). */
export function ClickablePhoto({
  src,
  size,
  className,
  style: extraStyle,
  isOpen,
  onOpen,
  onClose,
  openLabel,
  closeLabel,
}: {
  src: string | null;
  size: number;
  className?: string;
  style?: React.CSSProperties;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  openLabel?: string;
  closeLabel?: string;
}) {
  const common = useI18n().dict.common;
  const style = { width: size, height: size, ...extraStyle };

  if (!src) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-gray-400 ${className ?? ""}`}
        style={style}
      >
        <User style={{ width: size * 0.5, height: size * 0.5 }} aria-hidden="true" />
      </div>
    );
  }

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        aria-label={openLabel ?? common.openPhoto}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            onOpen();
          }
        }}
        className={`shrink-0 cursor-zoom-in ${className ?? ""}`}
        style={style}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          draggable={false}
          className="pointer-events-none h-full w-full select-none rounded-full border border-gray-200 object-cover"
        />
      </div>
      {isOpen && <PhotoLightbox src={src} onClose={onClose} closeLabel={closeLabel} />}
    </>
  );
}
