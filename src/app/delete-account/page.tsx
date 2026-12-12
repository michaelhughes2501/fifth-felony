import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection, SUPPORT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Delete your account · Open Road" };

export default function DeleteAccountInfoPage() {
  return (
    <LegalPage title="Delete your Open Road account" intro="You can delete your account and data yourself at any time, in the app or on the web.">
      <LegalSection heading="Delete it yourself">
        <ol className="list-decimal space-y-2 pl-6">
          <li>Sign in to Open Road (the Android app or this website).</li>
          <li>Open <Link className="underline" href="/account">Account</Link> from your dashboard.</li>
          <li>Under <strong>Delete account</strong>, type DELETE and press <strong>Delete my account</strong>.</li>
        </ol>
      </LegalSection>
      <LegalSection heading="Can't sign in?">
        <p>Email <a className="underline" href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20Open%20Road%20account`}>{SUPPORT_EMAIL}</a> from the email address on your account and ask us to delete it. We delete it within 30 days and reply to confirm.</p>
      </LegalSection>
      <LegalSection heading="What gets deleted">
        <p>Right away: your profile, community posts and replies (and the replies under your posts), legal case notes, daily check-ins, saved jobs and applications, AI assistant chats, and your block list. Your sign-in email and password are removed at the same time, or within 30 days at most.</p>
        <p>Kept: security and usage logs, with no link to your account; and reports you sent about other members, so moderators can act on them.</p>
      </LegalSection>
    </LegalPage>
  );
}
