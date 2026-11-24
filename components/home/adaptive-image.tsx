"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * How much the picture's proportions may differ from the frame's and still fill it: 1.65 = at most ~40% of the
 * picture is cut off. Ordinary photos fill the frame; square, tall and very wide pictures are shown whole.
 */
const FILL_TOLERANCE = 1.65;
/** A picture much smaller than the frame is not blown up to fill it. */
const SMALL_SHARE = 0.6;

type Mode = "fill" | "whole";

/**
 * A news picture in a frame of fixed height (the news grid keeps its shape). A picture shaped about like the frame
 * fills it, as before; a much taller or wider one (an infographic, a banner, a screenshot) or a small one is shown
 * whole, over a blurred copy of itself instead of empty bars. The mode is chosen once the picture has loaded and
 * before it is shown, so nothing jumps; it is chosen again when the frame changes size (another screen width).
 */
export function AdaptiveImage({ src, className }: { src: string; className: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [mode, setMode] = useState<Mode | null>(null);

  const decide = useCallback(() => {
    const image = imageRef.current;
    const frame = frameRef.current;
    if (!image || !frame || !image.complete || !image.naturalWidth || !image.naturalHeight) return;
    const { width, height } = frame.getBoundingClientRect();
    if (!width || !height) return;
    const shape = image.naturalWidth / image.naturalHeight / (width / height);
    const small = image.naturalWidth < width * SMALL_SHARE && image.naturalHeight < height * SMALL_SHARE;
    setMode(!small && shape <= FILL_TOLERANCE && shape >= 1 / FILL_TOLERANCE ? "fill" : "whole");
  }, []);

  useEffect(() => {
    // The picture may have loaded before the page became interactive (no onLoad then): check right away.
    decide();
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => decide());
    observer.observe(frame);
    return () => observer.disconnect();
  }, [decide]);

  return (
    <div ref={frameRef} className={`relative overflow-hidden bg-gray-100 ${className}`}>
      {mode === "whole" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        src={src}
        alt=""
        onLoad={decide}
        onError={() => setMode("fill")}
        className={`relative h-full w-full transition-opacity duration-300 ${
          mode === "whole" ? "object-scale-down" : "object-cover"
        } ${mode ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}
