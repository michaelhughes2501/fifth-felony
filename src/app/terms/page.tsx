import type { Metadata } from "next";
import { LegalPage, LegalSection, SUPPORT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms and Community Rules · Open Road" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms and Community Rules" intro="The rules for using Open Road. By creating an account you agree to them.">
      <LegalSection heading="Who can use Open Road">
        <p>You must be 18 or older. One account per person; keep your password private. You are responsible for what you post.</p>
      </LegalSection>
      <LegalSection id="community-rules" heading="Community rules">
        <p>Open Road is a place for people rebuilding their lives. We have zero tolerance for content that harms others. Do not post:</p>
        <ul className="list-disc space-y-2 pl-6">
          <li>Harassment, bullying, threats, or attempts to intimidate a witness, victim or anyone else.</li>
          <li>Hate speech or attacks on people for their race, ethnicity, religion, gender, sexual orientation, disability or record.</li>
          <li>Sexual content of any kind, and anything that sexualizes or endangers a child. We report child sexual abuse material to the authorities.</li>
          <li>Content that promotes violence, self-harm, illegal drugs or weapons.</li>
          <li>Scams, spam, recruiting for illegal activity, or selling anything.</li>
          <li>Other people&apos;s private information, such as addresses, phone numbers or case details, without their permission.</li>
        </ul>
      </LegalSection>
      <LegalSection heading="Reporting and blocking">
        <p>Every post and reply has a Report button, and you can block any member. Blocked members can&apos;t see your posts or reply to you, and you won&apos;t see theirs. Content that several members report is hidden until a moderator reviews it. Moderators review reports, remove content that breaks these rules, and can suspend or remove accounts. You can also email <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      </LegalSection>
      <LegalSection heading="Resources and the AI assistant">
        <p>Jobs, housing, legal and mental health listings come from public sources and partners. Check details with the provider. The AI assistant can make mistakes and does not give legal or medical advice. In an emergency, call 911; for a mental health crisis, call or text 988.</p>
      </LegalSection>
      <LegalSection heading="Your content">
        <p>You keep ownership of what you post. You give Open Road permission to show it in the app so the community can read it. You can delete your posts or your whole account at any time.</p>
      </LegalSection>
      <LegalSection heading="Ending your account">
        <p>You can delete your account under <a className="underline" href="/account">Account</a>. We may suspend or close accounts that break these rules.</p>
      </LegalSection>
      <LegalSection heading="No warranty">
        <p>Open Road is provided as is, without warranties, to the extent the law allows. We are not responsible for decisions you make based on listings, community posts or assistant answers.</p>
      </LegalSection>
      <LegalSection heading="Changes">
        <p>We may update these terms. We will change the date at the top and, for big changes, tell you in the app.</p>
      </LegalSection>
    </LegalPage>
  );
}
