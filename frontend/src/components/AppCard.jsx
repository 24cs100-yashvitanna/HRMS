import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function AppCard({ className, ...props }) {
  return (
    <Card
      className={cn("border-border rounded-xl shadow-none", className)}
      {...props}
    />
  );
}
