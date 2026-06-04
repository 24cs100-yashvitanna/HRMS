import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function AppCard({ className, ...props }) {
  return (
    <Card
      className={cn("surface-card rounded-xl transition-all duration-300 hover:shadow-[0_18px_40px_hsl(222_47%_11%/0.08)]", className)}
      {...props}
    />
  );
}
