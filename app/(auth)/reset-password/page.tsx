"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const supabase = createClient();

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/api/auth/callback?next=/update-password`,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      setIsSuccess(true);
      toast.success("Password reset link sent!");
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 mx-auto w-full max-w-md">
      <Card className="overflow-hidden p-0">
        <CardContent className="p-0">
          {isSuccess ? (
            <div className="p-6 md:p-8 flex flex-col gap-6 text-center">
              <div className="flex flex-col items-center gap-2">
                <h1 className="text-2xl font-bold">Check your email</h1>
                <p className="text-sm text-balance text-muted-foreground">
                  We've sent you a password reset link.
                </p>
              </div>
              <Button variant="outline" className="w-full" asChild>
                <Link href="/login">Return to login</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleReset} className="p-6 md:p-8">
              <div className="flex flex-col gap-6">
                
                <div className="flex flex-col items-center gap-2 text-center">
                  <h1 className="text-2xl font-bold">Reset Password</h1>
                  <p className="text-sm text-balance text-muted-foreground">
                    Enter your email and we'll send you a link to reset your password
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="m@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send reset link
                </Button>

                <div className="text-center text-sm text-balance text-muted-foreground">
                  Remember your password?{" "}
                  <Link href="/login" className="underline underline-offset-4 hover:text-primary">
                    Login
                  </Link>
                </div>
                
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
