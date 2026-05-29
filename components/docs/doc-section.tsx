import { ReactNode } from "react";

interface DocSectionProps {
  number: number;
  title: string;
  children: ReactNode;
}

export function DocSection({ number, title, children }: DocSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary border border-primary/20">
          {number}
        </div>
        <h2 className="text-xl font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}
