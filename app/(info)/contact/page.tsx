import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail } from "@/components/legal/site-info";

export const metadata: Metadata = { title: "Contact us · Tripify" };

export default function ContactPage() {
  return (
    <>
      <h1>Contact us</h1>
      <p>
        Email us at <ContactEmail />. We aim to reply within a few working days.
      </p>
      <h2>What to include</h2>
      <ul>
        <li>The email address you use to sign in to Tripify.</li>
        <li>
          For a problem with a trip, the trip name and what you were doing.
        </li>
        <li>
          Please don&apos;t send passwords or card or bank details. We will
          never ask for them.
        </li>
      </ul>
      <h2>Privacy requests and complaints</h2>
      <p>
        To see, correct or delete your personal data, or to raise a complaint
        about how we handle it, email the same address with
        &ldquo;Privacy&rdquo; in the subject. See our{" "}
        <Link href="/privacy">privacy policy</Link> for your rights.
      </p>
    </>
  );
}
