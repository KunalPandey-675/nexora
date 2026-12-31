"use client";

import { useEffect, useRef } from "react";

// The address is assembled on the client after hydration so it is never
// present as plain text in the server-rendered HTML (email scrapers).
export default function EmailLink() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    const address = ["hello", "nexora.ai"].join("@");
    const link = document.createElement("a");
    link.href = `mailto:${address}`;
    link.textContent = address;
    link.className = "hover:text-text-primary transition-colors duration-200";
    container.replaceChildren(link);
  }, []);

  return <span ref={ref}>Email us</span>;
}
