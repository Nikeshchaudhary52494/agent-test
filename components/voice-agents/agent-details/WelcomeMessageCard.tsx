import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface WelcomeMessageCardProps {
  welcomeMessage: string;
  onWelcomeMessageChange: (val: string) => void;
  isDynamic: boolean;
  onDynamicChange: (val: boolean) => void;
  isInterruptible: boolean;
  onInterruptibleChange: (val: boolean) => void;
}

export default function WelcomeMessageCard({
  welcomeMessage,
  onWelcomeMessageChange,
  isDynamic,
  onDynamicChange,
  isInterruptible,
  onInterruptibleChange,
}: WelcomeMessageCardProps) {
  return (
    <Card className="border-border/50 bg-card/60 backdrop-blur-sm animate-fade-in-up stagger-2">
      <CardHeader>
        <CardTitle>Welcome Message</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Textarea
          placeholder="Hello, am I speaking with Mayur?"
          className="min-h-30"
          value={welcomeMessage}
          onChange={(e) => onWelcomeMessageChange(e.target.value)}
        />
        <div className="flex items-center gap-6">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-3 opacity-60 cursor-help select-none">
                  <span className="text-sm font-medium">Dynamic</span>
                  <Switch
                    disabled
                    checked={isDynamic}
                    className="data-[state=checked]:bg-black dark:data-[state=checked]:bg-white opacity-50"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent className="bg-black text-white border-none">
                <p className="text-xs font-medium">Coming Soon</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-3 opacity-60 cursor-help select-none">
                  <span className="text-sm font-medium">Interruptible</span>
                  <Switch
                    disabled
                    checked={isInterruptible}
                    className="data-[state=checked]:bg-black dark:data-[state=checked]:bg-white opacity-50"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent className="bg-black text-white border-none">
                <p className="text-xs font-medium">Coming Soon</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardContent>
    </Card>
  );
}
