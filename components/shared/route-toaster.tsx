"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useEffect, Suspense } from "react";
import { toast } from "sonner";

function ToastParamsHandler() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const authStatus = searchParams.get("auth");
    if (authStatus) {
      if (authStatus === "login-success") toast.success("Successfully logged in");
      if (authStatus === "logged-out") toast.success("Logged out successfully");

      // Clean the query parameter from the URL gracefully
      const newSearchParams = new URLSearchParams(searchParams.toString());
      newSearchParams.delete("auth");
      
      const queryString = newSearchParams.toString();
      const newUrl = queryString ? `${pathname}?${queryString}` : pathname;
      
      router.replace(newUrl, { scroll: false });
    }
  }, [searchParams, pathname, router]);

  return null;
}

export function RouteToaster() {
  return (
    <Suspense fallback={null}>
      <ToastParamsHandler />
    </Suspense>
  );
}
