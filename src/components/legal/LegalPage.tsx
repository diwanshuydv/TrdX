import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-5 pt-12 pb-8 sm:px-8">
      <h1 className="text-4xl font-medium tracking-[-0.03em] text-hi">{title}</h1>
      <p className="mt-3 text-sm text-lo">Last updated {updated}</p>
      <div className="mt-10 flex flex-col gap-8">{children}</div>
    </article>
  );
}

export function Clause({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 text-[15px] leading-relaxed text-mid [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
      <h2 className="text-lg font-medium tracking-tight text-hi">{title}</h2>
      {children}
    </section>
  );
}

/** Rendered only when NEXT_PUBLIC_CONTACT_EMAIL is set at build time. */
export function ContactClause() {
  if (!BRAND.contactEmail) return null;
  return (
    <Clause title="Contact">
      <p>
        Questions, complaints or data requests:{" "}
        <a href={`mailto:${BRAND.contactEmail}`} className="text-hi underline underline-offset-4">
          {BRAND.contactEmail}
        </a>
      </p>
    </Clause>
  );
}
