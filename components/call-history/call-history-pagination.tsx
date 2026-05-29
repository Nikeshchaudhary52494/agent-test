import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface CallHistoryPaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  isFetching: boolean;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
}

export function CallHistoryPagination({ 
  page, 
  totalPages, 
  pageSize, 
  isFetching, 
  onPageChange,
  onPageSizeChange 
}: CallHistoryPaginationProps) {
  return (
    <div className="flex items-center justify-between mt-4 text-sm">
      <div className="flex items-center gap-4">
        <p className="text-xs text-muted-foreground whitespace-nowrap">
          Page <span className="font-medium text-foreground">{page}</span> of{" "}
          <span className="font-medium text-foreground">{totalPages}</span>
        </p>
        
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-7 rounded border border-border/50 bg-card/60 px-1.5 text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline" size="sm"
          className="h-8 gap-1.5 border-border/50"
          disabled={page === 1 || isFetching}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </Button>

        <div className="flex items-center gap-1">
          {(() => {
            const maxVisible = 15;
            let start = Math.max(1, page - Math.floor(maxVisible / 2));
            let end = Math.min(totalPages, start + maxVisible - 1);

            if (end - start + 1 < maxVisible) {
              start = Math.max(1, end - maxVisible + 1);
            }

            const pages = [];
            for (let i = start; i <= end; i++) {
              pages.push(i);
            }

            return pages.map((p) => (
              <button
                key={p}
                onClick={() => onPageChange(p)}
                className={cn(
                  "h-7 w-7 rounded-md text-xs font-medium transition-colors",
                  page === p
                    ? "bg-black text-white dark:bg-white dark:text-black shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
              >
                {p}
              </button>
            ));
          })()}
        </div>

        <Button
          variant="outline" size="sm"
          className="h-8 gap-1.5 border-border/50"
          disabled={page === totalPages || isFetching || totalPages === 0}
          onClick={() => onPageChange(page + 1)}
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
