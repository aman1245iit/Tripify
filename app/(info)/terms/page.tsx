import type { Metadata } from "next";
import Link from "next/link";
import {
  ContactEmail,
  COURT_CITY,
  LAST_UPDATED,
  OPERATOR,
} from "@/components/legal/site-info";

export const metadata: Metadata = { title: "Terms and conditions · Tripify" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms and conditions</h1>
      <p className="text-sm text-text-secondary">Last updated {LAST_UPDATED}</p>
      <p>
        These terms are an agreement between you and {OPERATOR}{" "}
        (&ldquo;we&rdquo;) for your use of Tripify. By creating an account or
        using Tripify you accept them. If you don&apos;t agree, please
        don&apos;t use it.
      </p>

      <h2>1. Who can use Tripify</h2>
      <p>
        You must be at least 18 and able to enter a binding contract. Keep your
        login details private; you are responsible for activity on your account.
      </p>

      <h2>2. What Tripify does, and doesn&apos;t</h2>
      <ul>
        <li>
          Tripify is a tool for planning trips and keeping track of shared
          costs. It does not move money, hold funds, or process payments.
        </li>
        <li>
          Balances are calculated from what members enter. A recorded payment is
          a note made by a member, not proof that money changed hands. Settling
          up happens between you and the other members.
        </li>
        <li>
          Exchange rates are reference rates or rates you enter, and may differ
          from what your bank charged.
        </li>
        <li>
          AI receipt scans, trip ideas and cost hints are suggestions and may be
          wrong. Check them before you rely on them.
        </li>
        <li>
          We don&apos;t book travel or verify places, routes, opening times or
          safety. Plan with care.
        </li>
      </ul>

      <h2>3. Your content</h2>
      <p>
        You own what you add (trips, expenses, receipts). You allow us to store
        and show it to the members of the trip so Tripify can work. Trip Admins
        can invite members, close and reopen trips, and correct some records;
        changes are recorded in the trip&apos;s history.
      </p>

      <h2>4. Acceptable use</h2>
      <p>Don&apos;t:</p>
      <ul>
        <li>break the law or use Tripify for fraud;</li>
        <li>upload content you have no right to share, or that is harmful;</li>
        <li>
          try to access other people&apos;s trips or accounts, or disrupt or
          probe the service;
        </li>
        <li>use automated means to overload or scrape Tripify.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>

      <h2>5. Availability</h2>
      <p>
        We work to keep Tripify running but don&apos;t promise it will always be
        available or error-free, and we may change or end features. Keep your
        own copy of important records; members can export a trip&apos;s expenses
        at any time.
      </p>

      <h2>6. Liability</h2>
      <p>
        Tripify is provided &ldquo;as is&rdquo;. To the extent the law allows,
        we are not liable for indirect losses, or for disputes between members
        about money owed. Nothing in these terms limits liability that cannot be
        limited by law.
      </p>

      <h2>7. Ending your use</h2>
      <p>
        You can stop using Tripify at any time and ask us to delete your account
        as described in our <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>8. Changes</h2>
      <p>
        We may update these terms. We will post changes here and update the date
        above; continuing to use Tripify means you accept them.
      </p>

      <h2>9. Governing law</h2>
      <p>
        These terms are governed by the laws of India. Disputes are subject to
        the courts of {COURT_CITY}, India.
      </p>

      <h2>10. Contact</h2>
      <p>
        Questions about these terms: <ContactEmail />.
      </p>
    </>
  );
}
