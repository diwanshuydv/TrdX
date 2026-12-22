import type { Metadata } from "next";
import { Clause, ContactClause, LegalPage } from "@/components/legal/LegalPage";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `What ${BRAND.name} stores about you, why, and how to export or delete it.`,
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="22 December 2026">
      <Clause title="What we store">
        <ul>
          <li>Your email address and a one-way hash of your password. We cannot read the password itself.</li>
          <li>Your profile: display name, handle and, if you add them, college team, country or city, and bio.</li>
          <li>Your settings, rating and the result of every battle you finish.</li>
          <li>Your signed-in devices: browser and system type, and when each was last used.</li>
        </ul>
        <p>Your IP address is held briefly in memory to limit repeated login and signup attempts. We do not ask for payment details, identity documents or brokerage accounts.</p>
      </Clause>
      <Clause title="Why we store it">
        <p>To sign you in, run and rank battles, show your history, keep accounts secure and send password reset emails you ask for. We do not sell your data or show ads, and the site has no analytics or advertising trackers.</p>
      </Clause>
      <Clause title="What other people can see">
        <p>
          By default your profile page and leaderboard entry are public: display name, handle, college team, country or city, bio, rating and battle results. Your email address is never
          shown. You can hide both under Privacy in Settings.
        </p>
      </Clause>
      <Clause title="Cookies and browser storage">
        <p>One cookie keeps you signed in for up to 30 days of inactivity. Your browser also stores display preferences and today&apos;s battle count. Both are needed for the site to work.</p>
      </Clause>
      <Clause title="Who else handles it">
        <p>Our hosting provider stores the data for us, and an email provider delivers password reset messages. They act on our instructions. We may also disclose data when the law requires it.</p>
      </Clause>
      <Clause title="Keeping and deleting it">
        <p>
          We keep your data while your account exists. In Settings, under Your data, you can download everything as a file or delete your account. Deleting removes your profile, rating
          and battle history from the live database immediately. Backup copies expire on their own schedule.
        </p>
      </Clause>
      <Clause title="Age">
        <p>{BRAND.name} is for people aged 18 and over. If you believe someone younger has an account, tell us and we will delete it.</p>
      </Clause>
      <Clause title="Changes">
        <p>If this policy changes in a way that matters, we will update the date above and say so on the site.</p>
      </Clause>
      <ContactClause />
    </LegalPage>
  );
}
