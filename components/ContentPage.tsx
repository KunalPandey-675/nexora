import type { ReactNode } from "react";
import JsonLd from "@/components/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";

interface ContentPageProps {
  eyebrow: string;
  title: string;
  intro: string;
  /** Site-relative path, used for breadcrumb structured data. */
  path: string;
  children: ReactNode;
}

// Shared shell for static content/legal pages (About, Contact, Privacy, Terms).
export default function ContentPage({
  eyebrow,
  title,
  intro,
  path,
  children,
}: ContentPageProps) {
  return (
    <main className="min-h-[calc(100vh-200px)]">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: title, path },
        ])}
      />
      <article className="mx-auto w-full max-w-3xl pb-10">
        <header className="mb-10">
          <p className="text-accent-blue text-sm font-semibold tracking-wide uppercase mb-3">
            {eyebrow}
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-text-primary mb-4">
            {title}
          </h1>
          <p className="text-lg text-text-secondary leading-relaxed">{intro}</p>
        </header>
        <div className="space-y-8 text-text-secondary leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-text-primary [&_h2]:mb-3 [&_p]:text-base [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_li]:text-base [&_a]:text-accent-blue [&_a]:font-medium [&_a:hover]:underline">
          {children}
        </div>
      </article>
    </main>
  );
}
