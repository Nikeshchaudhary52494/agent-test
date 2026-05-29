"use client";

import { useAuth } from "@/context/auth-context";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { isLoading } = useAuth();

  if (isLoading) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 p-6 md:p-10">
      <div className="w-full max-w-4xl">
        {children}
      </div>
    </div>
  );
}