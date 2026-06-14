import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function FilterBar({ children, className = "" }) {
  return (
    <div className={cn("soft-panel flex flex-wrap items-stretch gap-3 rounded-xl p-3.5 sm:items-center sm:p-4", className)}>
      {children}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, testId, className = "w-full sm:flex-1 sm:min-w-[240px]" }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
      <Input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="bg-card pl-9 shadow-sm"
        data-testid={testId}
      />
    </div>
  );
}
