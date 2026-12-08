import type { Metadata } from "next";
import {
  ContactEmail,
  LAST_UPDATED,
  OPERATOR,
} from "@/components/legal/site-info";

export const metadata: Metadata = { title: "Privacy policy · Tripify" };

// Facts here mirror docs/DECISIONS.md (providers, cookies, what is sent to AI). Update both together.
export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="text-sm text-text-secondary">Last updated {LAST_UPDATED}</p>
      <p>
        This policy explains what personal data Tripify collects, why, and the
        choices you have. Tripify is run by {OPERATOR} (&ldquo;we&rdquo;), the
        Data Fiduciary for your personal data under India&apos;s Digital
        Personal Data Protection Act, 2023 (DPDP Act).
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account:</strong> your email address, display name and, if you
          sign in with Google, your Google profile picture link. Passwords are
          handled by our sign-in provider and stored only as secure hashes.
        </li>
        <li>
          <strong>Trips you take part in:</strong> trip names, places, dates and
          route stops; when you joined or left; expenses, who paid, how they
          were split, currencies and rates; payments you record between members;
          and notifications.
        </li>
        <li>
          <strong>Receipt photos</strong> you choose to attach to an expense.
        </li>
        <li>
          <strong>Technical data</strong> our hosting provider logs to run and
          secure the service, such as IP address, browser type and request
          times.
        </li>
      </ul>
      <p>
        We don&apos;t sell your data, show ads, or use advertising or analytics
        trackers.
      </p>

      <h2>Why we use it</h2>
      <p>
        We use your data only to provide Tripify: to sign you in, show your
        trips to their members, calculate balances, send in-app notifications,
        keep the service secure, and answer you when you contact us. We process
        it on the basis of the consent you give when you create an account, and
        for the legitimate uses the DPDP Act allows. You can withdraw consent at
        any time by asking us to delete your account.
      </p>

      <h2>Who can see it</h2>
      <p>
        Other members of a trip, including people who were members earlier, can
        see your display name and the trip&apos;s expenses, payments and
        receipts. People outside the trip cannot. Someone with an invite link
        sees only the trip&apos;s name and dates before joining.
      </p>

      <h2>Service providers</h2>
      <p>We share data only with providers that run parts of Tripify for us:</p>
      <ul>
        <li>
          <strong>Supabase</strong>: database, sign-in and receipt storage.
        </li>
        <li>
          <strong>Vercel</strong>: website hosting.
        </li>
        <li>
          <strong>Google</strong>: sign-in with Google, if you choose it; and
          the Gemini AI service. When you scan a receipt we send only the image;
          for trip ideas we send only the trip&apos;s places, dates, how many
          people are on it, its spending totals by category (never who paid or
          owes what) and any follow-up question you type. We never send your
          name or email address to the AI.
        </li>
        <li>
          <strong>Mapbox</strong>: maps and place search. Your browser sends it
          the place names on your route.
        </li>
        <li>
          <strong>Frankfurter</strong>: exchange rates. Only currency codes and
          a date are sent.
        </li>
      </ul>
      <p>
        These providers may store or process data outside India. We may also
        disclose data where the law requires it.
      </p>

      <h2>Cookies</h2>
      <p>
        We use only the cookies Tripify needs: sign-in cookies that keep you
        logged in, and three preference cookies that remember your travel theme,
        your light or dark choice and whether the sidebar is collapsed.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is active. If you ask us to delete
        your account, we delete your personal data, except records we must keep
        by law or that other members need to see what they are owed on a shared
        trip; in those records your name is replaced with a neutral label where
        possible.
      </p>

      <h2>Your rights</h2>
      <p>Under the DPDP Act you can ask us to:</p>
      <ul>
        <li>
          tell you what personal data we hold about you and how we use it;
        </li>
        <li>correct, complete or update it;</li>
        <li>erase it;</li>
        <li>
          let someone you nominate exercise these rights if you die or become
          unable to.
        </li>
      </ul>
      <p>
        You can change your display name yourself in Settings. For anything
        else, email <ContactEmail />. If you are not satisfied with our reply,
        you may complain to the Data Protection Board of India.
      </p>

      <h2>Security</h2>
      <p>
        Data is encrypted in transit. Access is limited to trip members, both in
        the app and in the database, and secret keys stay on our servers. No
        system is perfectly secure; if a breach affects you, we will tell you
        and the Data Protection Board as the law requires.
      </p>

      <h2>Children</h2>
      <p>
        Tripify is not meant for people under 18. If you believe a child has
        given us personal data, contact us and we will delete it.
      </p>

      <h2>Changes</h2>
      <p>
        We will post changes here and update the date above. For significant
        changes we will tell you in the app.
      </p>

      <h2>Grievance contact</h2>
      <p>
        {OPERATOR}, <ContactEmail />.
      </p>
    </>
  );
}
