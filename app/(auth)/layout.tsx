import Link from "next/link";
import { FullLogo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex justify-center">
          <FullLogo className="w-56" />
        </Link>
        <div className="card p-8">{children}</div>
      </div>
    </main>
  );
}
