import { useState } from "react";
import { Plus, X, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface FieldExtractionCardProps {
  extractionConfig: { name: string; description: string }[];
  onExtractionConfigChange: (config: { name: string; description: string }[]) => void;
  hasAdvancedExtraction: boolean;
  onHasAdvancedExtractionChange: (val: boolean) => void;
  hasAgentPerformance: boolean;
  onHasAgentPerformanceChange: (val: boolean) => void;
}

export default function FieldExtractionCard({
  extractionConfig,
  onExtractionConfigChange,
  hasAdvancedExtraction,
  onHasAdvancedExtractionChange,
  hasAgentPerformance,
  onHasAgentPerformanceChange,
}: FieldExtractionCardProps) {
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldDesc, setNewFieldDesc] = useState("");

  const addField = () => {
    const trimmedName = newFieldName.trim();
    const trimmedDesc = newFieldDesc.trim();
    if (!trimmedName || !trimmedDesc) {
      toast.error("Please provide both name and description");
      return;
    }
    if (extractionConfig.some((f) => f.name.toLowerCase() === trimmedName.toLowerCase())) {
      toast.error("Field already exists");
      return;
    }
    onExtractionConfigChange([...extractionConfig, { name: trimmedName, description: trimmedDesc }]);
    setNewFieldName("");
    setNewFieldDesc("");
  };

  const removeField = (fieldToRemove: string) => {
    const newConfig = extractionConfig.filter((f) => f.name !== fieldToRemove);
    onExtractionConfigChange(newConfig);
    if (newConfig.length === 0 && hasAdvancedExtraction) {
      onHasAdvancedExtractionChange(false);
    }
  };

  return (
    <Card className="border-[#e5e7eb] bg-white shadow-sm rounded-[24px] overflow-hidden">
      <CardHeader className="px-8 py-6 border-b border-[#f3f4f6]">
        <CardTitle className="text-[18px] font-bold text-black flex items-center gap-2">
          <FileText className="h-5 w-5 text-gray-500" />
          Automated Field Extraction
        </CardTitle>
        <div className="flex items-center justify-between mt-1">
          <CardDescription className="text-[14px] text-gray-500">
            Define specific data points to automatically extract from every call transcript.
          </CardDescription>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-[#f8fafc] px-3 py-1.5 rounded-lg border border-[#e5e7eb]">
              <Switch
                id="agent-performance"
                checked={hasAgentPerformance}
                onCheckedChange={onHasAgentPerformanceChange}
              />
              <Label htmlFor="agent-performance" className="text-[12px] font-semibold cursor-pointer whitespace-nowrap">
                Agent Performance
              </Label>
            </div>
            <div className="flex items-center gap-2 bg-[#f8fafc] px-3 py-1.5 rounded-lg border border-[#e5e7eb]">
              <Switch
                id="advanced-extraction"
                checked={hasAdvancedExtraction}
                onCheckedChange={(checked) => {
                  if (checked && extractionConfig.length === 0) {
                    toast.warning("Add at least one field before enabling Advanced Extraction.");
                    return;
                  }
                  onHasAdvancedExtractionChange(checked);
                }}
              />
              <Label htmlFor="advanced-extraction" className="text-[12px] font-semibold cursor-pointer whitespace-nowrap">
                Advanced Extraction
              </Label>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-8 space-y-6">
        <div className="flex gap-3">
          <Input
            placeholder="Field Name (e.g. Budget)"
            value={newFieldName}
            onChange={(e) => setNewFieldName(e.target.value)}
            className="h-11 text-[13px] w-1/3 rounded-xl border-[#e5e7eb]"
          />
          <Input
            placeholder="Description (e.g. Max willing to spend)"
            value={newFieldDesc}
            onChange={(e) => setNewFieldDesc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addField();
              }
            }}
            className="h-11 text-[13px] flex-1 rounded-xl border-[#e5e7eb]"
          />
          <Button onClick={addField} className="bg-black hover:bg-black/90 text-white h-11 px-6 rounded-xl text-sm font-semibold">
            <Plus className="h-4 w-4 mr-2" />
            Add
          </Button>
        </div>

        {extractionConfig.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            {extractionConfig.map((f) => (
              <div
                key={f.name}
                className="flex items-start justify-between gap-3 bg-[#f8fafc] text-black text-[13px] p-4 rounded-xl border border-[#e5e7eb] group transition-all"
              >
                <div>
                  <div className="font-bold text-black">{f.name}</div>
                  <div className="text-gray-500 mt-1 text-[12px]">{f.description}</div>
                </div>
                <button
                  onClick={() => removeField(f.name)}
                  className="text-gray-400 hover:text-red-500 transition-colors mt-0.5 shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
