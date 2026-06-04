import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

function useAnimatedValue(value) {
  const numericValue = useMemo(() => {
    if (typeof value === "number") return value;
    if (typeof value !== "string") return null;
    const cleaned = value.replace(/[^\d.-]/g, "");
    if (!cleaned || Number.isNaN(Number(cleaned))) return null;
    return Number(cleaned);
  }, [value]);

  const [display, setDisplay] = useState(numericValue ?? value);

  useEffect(() => {
    if (numericValue === null) {
      setDisplay(value);
      return;
    }

    const duration = 520;
    const start = performance.now();
    const from = 0;
    let frame;

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (numericValue - from) * eased;
      setDisplay(Number.isInteger(numericValue) ? Math.round(next) : Number(next.toFixed(1)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [numericValue, value]);

  if (numericValue === null || typeof value === "number") return display;
  return String(value).replace(String(numericValue), String(display));
}

export function StatCard({ label, value, hint, trend, icon: Icon, accent, testId }) {
  const positive = trend && trend > 0;
  const animatedValue = useAnimatedValue(value);
  return (
    <div
      className="group rounded-xl surface-card p-5 sm:p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_hsl(222_47%_11%/0.10)]"
      data-testid={testId}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="overline">{label}</div>
          <div className="kpi-number mt-2 tabular-nums">{animatedValue}</div>
          {hint && <div className="text-xs text-muted-foreground mt-1.5">{hint}</div>}
        </div>
        {Icon && (
          <div className={cn(
            "h-10 w-10 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105",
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
        <div className={cn("flex items-center gap-1 mt-4 text-xs font-semibold",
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
