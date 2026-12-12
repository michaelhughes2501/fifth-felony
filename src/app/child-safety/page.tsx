import type { Metadata } from "next";
import { LegalPage, LegalSection, SUPPORT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Child Safety Standards · Open Road" };

export default function ChildSafetyPage() {
  return (
    <LegalPage
      title="Child Safety Standards"
      intro="Open Road prohibits child sexual abuse and exploitation (CSAE) and child sexual abuse material (CSAM)."
    >
      <LegalSection heading="Our standards">
        <ul className="list-disc space-y-2 pl-6">
          <li>Open Road is for adults 18 and older. Accounts we find belong to a minor are closed.</li>
          <li>Any content or behavior that sexualizes, grooms, exploits or endangers a child is banned, whether it is a post, a reply, a profile or a message.</li>
          <li>Accounts that post such content are removed permanently, and the content is preserved only as the law requires for reporting.</li>
        </ul>
      </LegalSection>
      <LegalSection heading="How to report">
        <p>Use the Report button on any post or reply and choose <strong>Puts a child at risk</strong>; these reports go to the top of the moderators&apos; queue. You can also email <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. If a child is in danger right now, call 911.</p>
      </LegalSection>
      <LegalSection heading="What we do">
        <p>We review child safety reports as fast as we can, remove the content, close the account, and report child sexual abuse material to the National Center for Missing &amp; Exploited Children (NCMEC) and to law enforcement as the law requires.</p>
      </LegalSection>
      <LegalSection heading="Child safety contact">
        <p>Our designated contact for child safety matters can be reached at <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      </LegalSection>
    </LegalPage>
  );
}
