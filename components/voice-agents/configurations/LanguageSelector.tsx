"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertCircle, Globe } from "lucide-react";

const languagesList = [
  "English (American)",
  "English (India)",
  "Hindi",
  "English (Australian)",
  "English (British)",
  "Bengali",
  "Gujarati",
  "Tamil",
  "Telugu",
  "Marathi",
  "Kannada",
  "Spanish",
];

export default function LanguageSelector({
  initialSelected = [],
  onChange,
}: {
  initialSelected?: string[];
  onChange?: (vals: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(initialSelected);

  const toggleLanguage = (language: string) => {
    const updated = selected.includes(language)
      ? selected.filter((l) => l !== language)
      : [...selected, language]; // Append instead of replace to support multi-selection

    setSelected(updated);
    if (onChange) onChange(updated);
  };

  return (
    <>
      {/* BUTTON */}
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full h-[72px] px-4 justify-start gap-3 bg-muted/50 hover:bg-muted transition-colors rounded-xl"
      >
        <div className="p-2 border rounded-md bg-background shrink-0">
          <Globe className="h-4 w-4 text-primary" />
        </div>
        <div className="flex flex-col items-start text-left flex-1 overflow-hidden">
          <span className="text-sm font-semibold truncate w-full">
            Language
          </span>
          <span className="text-xs text-muted-foreground truncate w-full mt-0.5">
            {selected.length > 0
              ? `${selected.length} selected`
              : "Not configured"}
          </span>
        </div>

        {selected.length === 0 && (
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 ml-auto" />
        )}
      </Button>

      {/* MODAL */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!max-w-6xl w-full p-6">
          <DialogHeader>
            <DialogTitle>Language Configuration</DialogTitle>
          </DialogHeader>

          <ScrollArea className="h-[400px] pr-4">
            <div className="grid grid-cols-2 gap-4">
              {languagesList.map((lang) => (
                <div
                  key={lang}
                  className="flex items-center gap-3 border rounded-lg p-3 cursor-pointer hover:bg-muted"
                  onClick={() => toggleLanguage(lang)}
                >
                  <Checkbox checked={selected.includes(lang)} />
                  <span>{lang}</span>
                </div>
              ))}
            </div>
          </ScrollArea>

          <div className="flex justify-end pt-4">
            <Button
              onClick={() => setOpen(false)}
              className="bg-black text-white hover:bg-black/90 dark:bg-white dark:text-black shadow-sm"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
