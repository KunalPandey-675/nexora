"use client";

import { useEffect, useRef } from "react";

interface StatCounterProps {
  value: number;
  suffix?: string;
}

// Server-renders the final value so it is present in the raw HTML, then counts
// up once when scrolled into view (skipped for reduced-motion users).
export default function StatCounter({ value, suffix = "" }: StatCounterProps) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const duration = 1600;
    const format = (n: number) => Math.floor(n).toLocaleString() + suffix;
    let frame = 0;
    let started = false;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || started) return;
        started = true;
        observer.disconnect();

        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          el.textContent = format(value * eased);
          if (progress < 1) {
            frame = requestAnimationFrame(tick);
          }
        };
        el.textContent = format(0);
        frame = requestAnimationFrame(tick);
      },
      { rootMargin: "0px 0px -80px 0px", threshold: 0.1 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, suffix]);

  return (
    <p ref={ref} className="text-4xl font-bold mb-2 text-text-primary">
      {value.toLocaleString() + suffix}
    </p>
  );
}
