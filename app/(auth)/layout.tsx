import Image from "next/image";
import Link from "next/link";
import { HERO } from "@/lib/destinations";

/** Cinematic surface shared with /welcome (DECISIONS "Cinematic surfaces"); the glass card keeps ivory text on a night base so contrast holds over any part of the photo. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="relative isolate flex flex-1 flex-col items-center justify-center gap-8 bg-night p-4 text-ivory">
      <Image
        src={HERO.image}
        alt=""
        fill
        placeholder="blur"
        sizes="100vw"
        className="-z-10 object-cover"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-linear-to-t from-night via-night/80 to-night/40"
      />
      <Link
        href="/welcome"
        className="rounded-md text-3xl font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow"
      >
        Trip<span className="text-glow">ify</span>
      </Link>
      <div
        data-theme="dark"
        className="w-full max-w-sm space-y-6 rounded-2xl border border-ivory/15 bg-night/75 p-6 text-ivory shadow-2xl backdrop-blur-md sm:p-8"
      >
        {children}
      </div>
    </main>
  );
}
