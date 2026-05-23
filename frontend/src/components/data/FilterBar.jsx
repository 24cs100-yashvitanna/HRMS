import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

export function FilterBar({ children, className = "" }) {
  return (
    <div className={`bg-card border border-border rounded-xl p-3 flex flex-wrap gap-3 items-center ${className}`}>
      {children}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, testId, className = "w-full sm:flex-1 sm:min-w-[220px]" }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="pl-9"
        data-testid={testId}
      />
    </div>
  );
}
