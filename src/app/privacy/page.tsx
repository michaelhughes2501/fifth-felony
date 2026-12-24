import type { Metadata } from "next";
import { LegalPage, LegalSection, SUPPORT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy · Open Road" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" intro="What Open Road collects, why, who it is shared with, and how to delete it.">
      <LegalSection heading="What we collect">
        <ul className="list-disc space-y-2 pl-6">
          <li><strong>Account:</strong> your name, email address and password. Passwords are handled by our sign-in provider (Neon Auth) and are never visible to us.</li>
          <li><strong>Profile:</strong> anything you add, such as your city, bio and goals.</li>
          <li><strong>What you post:</strong> community posts and replies, which other members can read.</li>
          <li><strong>Your private tools:</strong> legal case notes, daily check-ins (including the mood score you choose), saved jobs and application status. Only you can see these, plus a case manager only if one is assigned to you and shown on your dashboard.</li>
          <li><strong>AI assistant:</strong> the messages you send to the assistant and its replies.</li>
          <li><strong>Safety records:</strong> reports you send, members you block, and moderator decisions.</li>
          <li><strong>Technical data:</strong> your IP address for rate limiting and security logs, and basic usage counts for the AI features. The Android app does not send push notifications and does not collect a push-notification token.</li>
          <li><strong>Crash and usage diagnostics (Android app):</strong> if the app crashes or hits an error, Google Firebase Crashlytics sends us a crash report (device model, operating system and app version, and the technical stack trace). Google Firebase Analytics also collects app-interaction and diagnostic data and app/device identifiers so we can see which features are used and fix problems. This never includes your posts, messages, case notes, check-ins or other private content, and it is not used for advertising.</li>
          <li><strong>Website analytics:</strong> Google Analytics collects page views and basic device/browser and interaction data on our website so we can see which pages are used and fix problems. This never includes your posts, messages, case notes, check-ins or other private content, and it is not used for advertising.</li>
        </ul>
      </LegalSection>
      <LegalSection heading="How we use it">
        <p>To run the app: sign you in, show your saved information back to you, show your posts to the community, keep the community safe, answer assistant questions, and stop abuse. We do not sell your data, we do not show ads, and we do not use your data to build advertising profiles.</p>
      </LegalSection>
      <LegalSection heading="Who we share it with">
        <ul className="list-disc space-y-2 pl-6">
          <li><strong>Service providers</strong> that run the app for us: Vercel (hosting), Neon (database and sign-in), and the AI provider that answers assistant questions (OpenAI, with Anthropic or Google Gemini as backups). Assistant messages are sent to that provider to get a reply.</li>
          <li><strong>Google (Firebase and Google Analytics)</strong> receives the Android app crash reports, app-interaction/diagnostic data, and website analytics data described above, as our crash-reporting and analytics provider. We do not sell this data and it is not used to build advertising profiles.</li>
          <li><strong>Other members</strong> see your name and anything you post in the community.</li>
          <li><strong>Authorities</strong> when the law requires it, or to protect someone from serious harm, including reports of child sexual abuse material to the National Center for Missing &amp; Exploited Children.</li>
        </ul>
      </LegalSection>
      <LegalSection heading="Security">
        <p>Data is encrypted in transit (HTTPS) and stored with our database provider, which encrypts it at rest. Access to your private tools is limited to your own account.</p>
      </LegalSection>
      <LegalSection heading="How long we keep it">
        <p>We keep your data while your account is open. When you delete your account, your profile, posts, replies, case notes, check-ins, applications and assistant chats are deleted right away, and your sign-in details within 30 days at most. Security and usage logs are kept with no link to your account, reports about other members are kept so moderators can act on them, and crash/diagnostic data held by Google is removed under Firebase’s standard retention settings.</p>
      </LegalSection>
      <LegalSection heading="Your choices">
        <p>You can edit your profile, delete your posts, block members, and delete your whole account at any time under <a className="underline" href="/account">Account</a>. You can also ask for a copy of your data or ask us to delete it by emailing <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      </LegalSection>
      <LegalSection heading="Age">
        <p>Open Road is for adults 18 and older. We do not knowingly collect data from anyone under 18; if we learn that we have, we delete it.</p>
      </LegalSection>
      <LegalSection heading="Not legal or medical advice">
        <p>Open Road shares resources and information. It is not a law firm or a health provider, and it is not an emergency service. In an emergency, call 911. For a mental health crisis, call or text 988.</p>
      </LegalSection>
      <LegalSection heading="Changes">
        <p>If we change this policy, we will update the date at the top and, for big changes, tell you in the app.</p>
      </LegalSection>
    </LegalPage>
  );
}
