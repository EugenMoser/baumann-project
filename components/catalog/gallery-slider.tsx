"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const BUTTON =
  "pointer-events-auto flex size-10 items-center justify-center rounded-full border border-line bg-paper/90 text-ink motion-safe:transition motion-safe:duration-150 enabled:hover:border-ink enabled:hover:bg-paper disabled:opacity-30";

export function GallerySlider({
  total,
  children,
}: {
  total: number;
  children: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [index, setIndex] = useState(0);
  const prevButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  // Which button was last pressed: a disabled button may drop focus to body.
  const pressed = useRef<"prev" | "next" | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- controls render only after hydration
    setMounted(true);
  }, []);

  useEffect(() => {
    // A button that reached its end becomes disabled; hand focus to the other
    // one so keyboard users keep their place (WCAG 2.4.3). Scrolling the track
    // itself never moves focus.
    const active = document.activeElement;
    const was = (button: HTMLButtonElement | null, which: "prev" | "next") =>
      active === button ||
      (active === document.body && pressed.current === which);
    if (index >= total - 1 && was(nextButton.current, "next")) {
      prevButton.current?.focus();
    } else if (index <= 0 && was(prevButton.current, "prev")) {
      nextButton.current?.focus();
    }
  }, [index, total]);

  function onScroll() {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  function go(target: number) {
    const el = track.current;
    if (!el) return;
    const smooth = window.matchMedia(
      "(prefers-reduced-motion: no-preference)"
    ).matches;
    el.scrollTo({
      left: target * el.clientWidth,
      behavior: smooth ? "smooth" : "auto",
    });
  }

  return (
    <div className="relative flex flex-col gap-2">
      <div
        ref={track}
        role="region"
        aria-label="Produktbilder"
        tabIndex={0}
        onScroll={onScroll}
        onPointerDown={() => (pressed.current = null)}
        onKeyDown={() => (pressed.current = null)}
        className="snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <ul className="flex [&>li]:w-full [&>li]:shrink-0 [&>li]:snap-start">
          {children}
        </ul>
      </div>
      {/* Same ratio as the slide's image box, so the arrows centre on the image
          and not on image plus caption. */}
      {mounted && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-[2/1] items-center justify-between px-3">
          <button
            type="button"
            ref={prevButton}
            aria-label="Vorheriges Bild"
            className={BUTTON}
            disabled={index <= 0}
            onClick={() => {
              pressed.current = "prev";
              go(index - 1);
            }}
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            ref={nextButton}
            aria-label="Nächstes Bild"
            className={BUTTON}
            disabled={index >= total - 1}
            onClick={() => {
              pressed.current = "next";
              go(index + 1);
            }}
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </div>
      )}
      {/* Row height is reserved in the server HTML so mounting causes no shift. */}
      <div className="flex min-h-6 flex-wrap items-center justify-center">
        {mounted &&
          Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Bild ${i + 1} von ${total} anzeigen`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => {
                pressed.current = null;
                go(i);
              }}
              className="group flex size-6 items-center justify-center rounded-full"
            >
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full border border-muted group-hover:border-ink group-aria-[current=true]:border-ink group-aria-[current=true]:bg-ink motion-safe:transition-colors motion-safe:duration-150"
              />
            </button>
          ))}
      </div>
    </div>
  );
}
