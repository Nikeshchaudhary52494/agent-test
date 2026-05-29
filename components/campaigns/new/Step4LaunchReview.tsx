"use client";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2, Rocket } from "lucide-react";

interface Step4LaunchReviewProps {
  isSubmitting: boolean;
  onLaunch: () => void;
  onBack?: () => void;
}

export function Step4LaunchReview({
  isSubmitting,
  onLaunch,
  onBack,
}: Step4LaunchReviewProps) {
  return (
    <div className="pt-10 pb-6 flex flex-col items-center justify-center text-center">
      <div className="h-20 w-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
        <CheckCircle2 className="h-10 w-10 text-primary" />
      </div>
      <h2 className="text-2xl font-bold mb-2">Ready to Launch!</h2>
      <p className="text-muted-foreground max-w-md mb-8">
        Your campaign is configured and leads are loaded. Press launch to dispatch the calls
        immediately.
      </p>
      <div className="flex flex-col gap-3 w-full max-w-sm">
        <Button
          size="lg"
          className="w-full h-12 bg-[#00cfc1] hover:bg-[#00cfc1]/90 text-black font-bold flex items-center justify-center gap-2 rounded-xl shadow-lg shadow-[#00cfc1]/20"
          onClick={onLaunch}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Rocket className="h-5 w-5" />
          )}
          Launch Campaign Now
        </Button>
        <Button
          variant="ghost"
          onClick={onBack}
          disabled={isSubmitting}
          className="text-muted-foreground hover:text-foreground"
        >
          ← Go Back & Edit
        </Button>
      </div>
    </div>
  );
}
