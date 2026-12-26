import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Donate · Open Road" };

// Env-gated donation page (link-out only, no payment SDK). Set ONE of
// DONATE_URL / STRIPE_DONATION_LINK / PAYPAL_DONATE_URL to a real
// provider-hosted https link when giving actually opens. Until then this
// honestly says coming soon. No tax-deductible claim: nonprofit
// registration/501(c)(3) approval is not in place yet.
export const dynamic = "force-dynamic";

export default function DonatePage() {
  const donateUrl = [process.env.DONATE_URL, process.env.STRIPE_DONATION_LINK, process.env.PAYPAL_DONATE_URL]
    .map((v) => v?.trim())
    .find((v) => v?.startsWith("https://"));
  return (
    <LegalPage title="Support Open Road" intro="Help people coming home from incarceration reconnect with housing, work, sobriety, and mental-health support.">
      {donateUrl ? (
        <LegalSection heading="Give securely">
          <p>
            Giving happens on our payment provider&apos;s secure page — we never
            see or store your card details. Donations are not tax-deductible at
            this time.
          </p>
          <p>
            <a className="underline" href={donateUrl} rel="noopener noreferrer">
              Donate securely
            </a>
          </p>
        </LegalSection>
      ) : (
        <LegalSection heading="Coming soon">
          <p>
            Online giving is coming soon — checkout is not open yet, and no
            payment is being collected here today.
          </p>
        </LegalSection>
      )}
    </LegalPage>
  );
}
