import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function AgentEditSkeleton() {
  return (
    <div className="max-w-330 space-y-6">
      <div className="flex items-center gap-2 mb-4"><Skeleton className="h-4 w-20" /><Skeleton className="h-3 w-3" /><Skeleton className="h-4 w-24" /></div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/10 pb-6 mb-2">
        <div className="space-y-2"><Skeleton className="h-7 w-48" /><Skeleton className="h-4 w-96" /></div>
        <div className="flex items-center gap-2"><Skeleton className="h-9 w-16" /><Skeleton className="h-9 w-20" /></div>
      </div>
      <Card className="border-border/50 bg-card/60 animate-pulse"><CardHeader><Skeleton className="h-6 w-40" /></CardHeader>
        <CardContent className="grid grid-cols-4 gap-4"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></CardContent>
      </Card>
      <Card className="border-border/50 bg-card/60 animate-pulse"><CardHeader><Skeleton className="h-6 w-40" /></CardHeader>
        <CardContent className="space-y-4"><Skeleton className="h-28 w-full" /><div className="flex gap-6"><Skeleton className="h-6 w-24" /><Skeleton className="h-6 w-32" /></div></CardContent>
      </Card>
    </div>
  );
}