"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { CsvUploader } from "@/components/campaigns/csv/CsvUploader";
import { CsvMappingTable } from "@/components/campaigns/csv/CsvMappingTable";

interface CampaignAddLeadsDialogProps {
  campaignId: string;
  scriptVariables: string[];   // from agent_configs.script_variables
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CampaignAddLeadsDialog({ campaignId, scriptVariables, isOpen, onOpenChange, onSuccess }: CampaignAddLeadsDialogProps) {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Shared CSV/Mapping State
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<any[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  // Step 3 State (Results)
  const [results, setResults] = useState<{
    importedCount: number;
    skippedCount: number;
    duplicateCount: number;
    rejectedCount: number;
    skippedRows: any[];
    rejectedRows: any[];
  } | null>(null);

  const resetState = () => {
    setStep(1);
    setHeaders([]);
    setPreview([]);
    setMapping({});
    setResults(null);
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) resetState();
    onOpenChange(open);
  };

  const handleUploadComplete = (parsedHeaders: string[], parsedData: any[]) => {
    setHeaders(parsedHeaders);
    setPreview(parsedData);

    // Auto-map: for each required variable, try to find a matching CSV header
    const initialMapping: Record<string, string> = { phone_number: "" };
    const allVars = ["phone_number", ...(scriptVariables || [])];

    allVars.forEach((varName) => {
      const searchTerms = varName.replace(/_/g, " ").toLowerCase().split(" ");
      const match = parsedHeaders.find((h) => {
        const lower = h.toLowerCase();
        return searchTerms.every((t) => lower.includes(t));
      });
      initialMapping[varName] = match ?? "";
    });

    setMapping(initialMapping);
    setStep(2);
  };

  const handleSaveMapping = async () => {
    setIsSubmitting(true);
    try {
      if (!mapping["phone_number"]) {
        toast.warning("You must select a CSV column for the Phone Number variable.");
        setIsSubmitting(false);
        return;
      }

      const res = await fetch(`/api/campaigns/${campaignId}/mapping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mapping,
          csvData: preview
        })
      });
      const data = await res.json();
      
      if (!res.ok) {
          // If 400 with a specific format, we might want to still show it as results
          if (data.rejectedRows && data.success === false) {
              setResults({
                  importedCount: 0,
                  skippedCount: data.skippedCount || 0,
                  duplicateCount: data.duplicateCount || 0,
                  rejectedCount: data.rejectedCount,
                  skippedRows: data.skippedRows || [],
                  rejectedRows: data.rejectedRows
              });
              setStep(3);
              setIsSubmitting(false);
              return;
          }
          throw new Error(data.error);
      }

      setResults({
        importedCount: data.importedCount,
        skippedCount: data.skippedCount || 0,
        duplicateCount: data.duplicateCount || 0,
        rejectedCount: data.rejectedCount || 0,
        skippedRows: data.skippedRows || [],
        rejectedRows: data.rejectedRows || []
      });
      setStep(3);
    } catch (err: any) {
      toast.error(err.message || "Failed to add leads");
    } finally {
      setIsSubmitting(false);
    }
  };



  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add More Leads</DialogTitle>
          <DialogDescription>
            Upload a CSV file to continuously add leads to this campaign.
          </DialogDescription>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-2 mt-4">
            {[1, 2, 3].map((s) => (
            <div key={s} className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
                <div className={`h-full transition-all duration-300 ${step >= s ? 'bg-primary' : 'bg-transparent'}`} />
            </div>
            ))}
        </div>

        {step === 1 && (
          <CsvUploader onUploadComplete={handleUploadComplete} />
        )}

        {step === 2 && (
          <CsvMappingTable
            scriptVariables={scriptVariables}
            headers={headers}
            mapping={mapping}
            setMapping={setMapping}
            onBack={() => setStep(1)}
            onNext={handleSaveMapping}
            isSubmitting={isSubmitting}
            nextButtonText="Import Leads"
          />
        )}

        {step === 3 && results && (
          <div className="space-y-6 py-4">
            <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 p-3 bg-green-500/10 text-green-600 rounded-lg border border-green-500/20">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-medium">{results.importedCount} leads imported successfully.</span>
                </div>
                
                {(results.skippedCount > 0 || results.duplicateCount > 0) && (
                    <div className="flex items-center gap-3 p-3 bg-yellow-500/10 text-yellow-600 rounded-lg border border-yellow-500/20">
                        <AlertTriangle className="h-5 w-5" />
                        <span className="font-medium">
                          {results.skippedCount + results.duplicateCount} leads skipped 
                          ({results.skippedCount} already in campaign, {results.duplicateCount} duplicates in CSV).
                        </span>
                    </div>
                )}

                {results.rejectedCount > 0 && (
                    <div className="flex items-center gap-3 p-3 bg-red-500/10 text-red-600 rounded-lg border border-red-500/20">
                        <XCircle className="h-5 w-5" />
                        <span className="font-medium">{results.rejectedCount} leads rejected due to validation errors.</span>
                    </div>
                )}
            </div>



            <div className="flex justify-end pt-4 border-t border-border/50">
              <Button
                onClick={() => {
                    onSuccess();
                    handleOpenChange(false);
                }}
                className="h-10 px-6 font-bold"
              >
                Done
              </Button>
            </div>
          </div>
        )}

      </DialogContent>
    </Dialog>
  );
}
