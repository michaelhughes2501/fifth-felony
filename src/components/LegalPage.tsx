import Link from "next/link";

export const SUPPORT_EMAIL = "michaelhughes2501@gmail.com";
export const LEGAL_UPDATED = "December 12, 2026";

// Shared layout for the privacy, terms, child safety and account deletion pages.
export function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <section className="container-edge py-16">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">Last updated {LEGAL_UPDATED}</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-forest sm:text-5xl">{title}</h1>
        <p className="mt-4 font-body text-lg text-ink/70">{intro}</p>
        <div className="legal-body mt-10 space-y-8 font-body text-ink/80">{children}</div>
        <p className="mt-12 border-t border-forest/10 pt-6 font-body text-sm text-ink/60">
          Questions? Email <a className="underline hover:text-forest" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
          See also our <Link className="underline hover:text-forest" href="/privacy">Privacy Policy</Link>,{" "}
          <Link className="underline hover:text-forest" href="/terms">Terms</Link>,{" "}
          <Link className="underline hover:text-forest" href="/child-safety">Child Safety Standards</Link> and{" "}
          <Link className="underline hover:text-forest" href="/delete-account">account deletion</Link> pages.
        </p>
      </div>
    </section>
  );
}

export function LegalSection({ id, heading, children }: { id?: string; heading: string; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24">
      <h2 className="font-display text-2xl font-semibold text-forest">{heading}</h2>
      <div className="mt-3 space-y-3 leading-relaxed">{children}</div>
    </div>
  );
}
