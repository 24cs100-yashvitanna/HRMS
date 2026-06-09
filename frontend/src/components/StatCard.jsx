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
  const valueText = String(animatedValue ?? "");
  const textValue = valueText.length > 0 && !/\d/.test(valueText);
  const compactValue = valueText.length > 7;
  const iconTone =
    accent === "accent" ? "bg-gradient-to-br from-accent/16 to-accent/7 text-accent ring-1 ring-accent/10" :
    accent === "success" ? "bg-gradient-to-br from-success/16 to-success/7 text-success ring-1 ring-success/10" :
    accent === "warning" ? "bg-gradient-to-br from-warning/18 to-warning/7 text-warning ring-1 ring-warning/10" :
    "bg-gradient-to-br from-primary/16 to-primary/7 text-primary ring-1 ring-primary/10";

  return (
    <div
      className="group flex min-h-[10.5rem] min-w-0 flex-col justify-between rounded-xl surface-card p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_48px_hsl(222_47%_11%/0.11)] sm:p-5 lg:min-h-[11rem] lg:p-6"
      data-testid={testId}
    >
      <div className="min-w-0">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="overline max-w-[11rem] leading-[1.35]">{label}</div>
          {Icon && (
            <div className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 sm:h-10 sm:w-10",
              iconTone
            )}>
              <Icon className="h-5 w-5" />
            </div>
          )}
        </div>
        <div className="mt-3 min-w-0 pr-0 sm:pr-1">
          <div className={cn(
            "kpi-number tabular-nums",
            textValue ? "whitespace-normal text-[2rem] leading-[1.05] sm:text-[2.2rem] lg:text-[2.35rem]" : "whitespace-nowrap",
            !textValue && compactValue && "text-[1.9rem] sm:text-[2.05rem] lg:text-[2.2rem]"
          )}>
            {animatedValue}
          </div>
          {hint && <div className="mt-2 text-sm font-medium leading-6 text-muted-foreground line-clamp-2">{hint}</div>}
        </div>
      </div>
      {trend !== undefined && trend !== null && (
        <div className={cn("mt-5 flex items-center gap-1.5 text-xs font-bold",
          positive ? "text-success" : "text-destructive"
        )}>
          {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          <span>{positive ? "+" : ""}{trend}%</span>
          <span className="font-semibold text-muted-foreground">vs last month</span>
        </div>
      )}
    </div>
  );
}
