"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

// Clerk's pricing table pulls in its own client bundle; load it only when the
// pricing section is about to scroll into view. The plan summary above it is
// server-rendered so pricing content exists without JavaScript.
const PricingTable = dynamic(
  () => import("@clerk/nextjs").then((mod) => mod.PricingTable),
  {
    ssr: false,
    loading: () => <PricingTableSkeleton />,
  }
);

function PricingTableSkeleton() {
  return (
    <div
      className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto"
      aria-hidden="true"
    >
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="h-105 rounded-2xl border border-border-subtle bg-surface-raised p-6 animate-pulse"
        >
          <div className="h-5 w-1/3 rounded bg-surface-sunken mb-4" />
          <div className="h-8 w-1/2 rounded bg-surface-sunken mb-6" />
          <div className="h-3 w-full rounded bg-surface-sunken mb-3" />
          <div className="h-3 w-5/6 rounded bg-surface-sunken mb-3" />
          <div className="h-3 w-2/3 rounded bg-surface-sunken" />
        </div>
      ))}
    </div>
  );
}

export default function LazyPricingTable() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (shouldLoad) return;

    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad]);

  return (
    <div ref={containerRef} className="min-h-105">
      {shouldLoad ? <PricingTable /> : <PricingTableSkeleton />}
    </div>
  );
}
