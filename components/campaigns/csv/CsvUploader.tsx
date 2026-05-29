"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UploadCloud, Loader2, ArrowRight } from "lucide-react";

interface CsvUploaderProps {
  onUploadComplete: (headers: string[], data: any[]) => void;
  onBack?: () => void;
  isSubmitting?: boolean;
}

export function CsvUploader({
  onUploadComplete,
  onBack,
  isSubmitting,
}: CsvUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const handleUploadCsv = async () => {
    if (!file) return;
    setIsParsing(true);
    try {
      const Papa = (await import("papaparse")).default;
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const parsedHeaders = results.meta.fields || [];
          const parsedData = results.data as any[];

          if (parsedHeaders.length === 0) {
            toast.error("Could not detect CSV headers. Make sure your file uses commas as delimiters.");
            setIsParsing(false);
            return;
          }

          onUploadComplete(parsedHeaders, parsedData);
          setIsParsing(false);
        },
        error: (err) => {
          toast.error("CSV parse error: " + err.message);
          setIsParsing(false);
        }
      });
    } catch (err: any) {
      toast.error(err.message || "An unexpected error occurred during CSV parsing");
      setIsParsing(false);
    }
  };

  const loading = isParsing || isSubmitting;

  return (
    <div className="space-y-6 py-4">
      <div className="border-2 border-dashed border-border/50 rounded-xl p-10 flex flex-col items-center justify-center bg-muted/10">
        <UploadCloud className="h-10 w-10 text-primary mb-4" />
        <h3 className="font-medium text-lg">Upload Contacts CSV</h3>
        <p className="text-sm text-muted-foreground mb-6">File must include a phone number column.</p>

        <Input
          type="file"
          accept=".csv"
          className="max-w-xs cursor-pointer"
          onChange={e => setFile(e.target.files?.[0] || null)}
        />
      </div>
      <div className="flex justify-between items-center pt-4 border-t border-border/50">
        <Button
          variant="outline"
          onClick={onBack}
          disabled={loading}
          className="h-10 px-6 font-bold border-border/50 hover:bg-muted/20"
        >
          ← Back
        </Button>
        <Button
          onClick={handleUploadCsv}
          disabled={loading || !file}
          className="h-10 px-6 bg-[#00cfc1] hover:bg-[#00cfc1]/90 text-black font-bold flex items-center gap-2 rounded-lg"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Next →
        </Button>
      </div>
    </div>
  );
}
