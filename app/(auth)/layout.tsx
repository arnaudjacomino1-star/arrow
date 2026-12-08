import Link from "next/link";
import { DecorLayer } from "@/components/Backdrop";
import { FullLogo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`:root{--a:124 58 237;--b:220 38 38;}`}</style>
      <DecorLayer motif="rings" />
      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-6 flex justify-center">
            <FullLogo className="w-52 drop-shadow-2xl" />
          </Link>
          <div className="card p-8 shadow-2xl">{children}</div>
          <p className="mt-6 text-center text-xs text-zinc-500">Arrow Athletics · Plus loin, en mieux</p>
        </div>
      </main>
    </>
  );
}
