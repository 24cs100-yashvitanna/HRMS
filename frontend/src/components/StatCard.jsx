import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";

export function StatCard({ label, value, hint, trend, icon: Icon, accent, testId }) {
  const positive = trend && trend > 0;
  return (
    <div
      className="rounded-xl border border-border bg-card p-5 sm:p-6 transition-all hover:-translate-y-0.5 hover:shadow-sm"
      data-testid={testId}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="overline">{label}</div>
          <div className="kpi-number mt-2">{value}</div>
          {hint && <div className="text-xs text-muted-foreground mt-1.5">{hint}</div>}
        </div>
        {Icon && (
          <div className={cn(
            "h-10 w-10 rounded-md flex items-center justify-center shrink-0",
            accent === "accent" ? "bg-accent/10 text-accent" :
            accent === "success" ? "bg-success/10 text-success" :
            accent === "warning" ? "bg-warning/10 text-warning" :
            "bg-primary/10 text-primary"
          )}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {trend !== undefined && trend !== null && (
        <div className={cn("flex items-center gap-1 mt-4 text-xs font-medium",
          positive ? "text-success" : "text-destructive"
        )}>
          {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          <span>{positive ? "+" : ""}{trend}%</span>
          <span className="text-muted-foreground font-normal">vs last month</span>
        </div>
      )}
    </div>
  );
}
