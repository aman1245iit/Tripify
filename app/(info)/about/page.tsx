import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About us · Tripify" };

export default function AboutPage() {
  return (
    <>
      <h1>About Tripify</h1>
      <p>
        Tripify helps groups plan trips together and share the cost fairly.
        Build a multi-stop route on a map, invite your friends, record who paid
        for what, and see exactly who owes whom, down to the last paisa or cent.
      </p>
      <h2>What we believe</h2>
      <ul>
        <li>
          <strong>Money maths should be exact.</strong> Balances and settlements
          come from fixed rules, never from AI guesses. Every split adds up to
          the expense total.
        </li>
        <li>
          <strong>Fair means only paying for your part of the trip.</strong> If
          you join late or leave early, you aren&apos;t charged by default for
          expenses from times you weren&apos;t there.
        </li>
        <li>
          <strong>AI helps, but you decide.</strong> Receipt scanning and trip
          ideas are suggestions you review. Nothing changes until you confirm
          it.
        </li>
        <li>
          <strong>Your trip is private.</strong> Only its members can see it.
        </li>
      </ul>
      <h2>Get in touch</h2>
      <p>
        Questions or feedback? <Link href="/contact">Contact us</Link>.
      </p>
    </>
  );
}
