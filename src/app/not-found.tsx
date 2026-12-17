import Link from "next/link";

export const metadata = { title: "Page not found · SmartDayZ" };

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-5 px-6 py-24">
      <p className="text-sm font-medium uppercase tracking-widest text-mist">SmartDayZ</p>
      <h1 className="text-3xl font-semibold tracking-tight text-ink">
        This page doesn't exist
      </h1>
      <p className="text-slate">
        The address may have moved, or the link you followed is missing part of its address.
        Here are some pages that work.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/"
          className="rounded-btn bg-signal px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          Go to your planner
        </Link>
        <Link
          href="/pricing"
          className="rounded-btn border border-hairline px-4 py-2.5 text-sm font-medium hover:border-signal"
        >
          See plans
        </Link>
        <Link
          href="/login"
          className="rounded-btn border border-hairline px-4 py-2.5 text-sm font-medium hover:border-signal"
        >
          Sign in to your account
        </Link>
      </div>
    </main>
  );
}
