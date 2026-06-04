import {
  BadgeCheck,
  CalendarCheck,
  ClipboardList,
  FileText,
  Megaphone,
  UserPlus,
  Wallet,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { initials, timeAgo } from "@/utils/format";

const moduleIcons = {
  announcements: Megaphone,
  employees: UserPlus,
  leave: CalendarCheck,
  lifecycle: ClipboardList,
  payroll: Wallet,
  policies: FileText,
};

const moduleAccent = {
  announcements: "bg-accent/15 text-accent",
  employees: "bg-primary/15 text-primary",
  leave: "bg-warning/15 text-warning",
  lifecycle: "bg-info/15 text-info",
  payroll: "bg-success/15 text-success",
  policies: "bg-muted text-muted-foreground",
};

export function ActivityTimeline({ items = [], limit = 6, onOpen }) {
  const visibleItems = items.slice(0, limit);

  if (!visibleItems.length) {
    return (
      <div className="text-sm text-muted-foreground py-8 text-center" data-testid="activity-feed-empty">
        No recent activity yet.
      </div>
    );
  }

  return (
    <ul className="space-y-4" data-testid="activity-feed">
      {visibleItems.map((item) => {
        const Icon = moduleIcons[item.module] || BadgeCheck;
        const accent = moduleAccent[item.module] || "bg-muted text-muted-foreground";
        const actorLabel = item.actorName || item.employeeName || "HRMS";

        return (
          <li key={item.id} className="flex items-start gap-3" data-testid={`activity-${item.module}-${item.type}`}>
            <div className={`h-8 w-8 rounded-md flex items-center justify-center shrink-0 ${accent}`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{item.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.description}</div>
                </div>
                {item.employeeName && (
                  <Avatar className="h-7 w-7 shrink-0">
                    <AvatarFallback className="text-[10px]">{initials(item.employeeName)}</AvatarFallback>
                  </Avatar>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span>{actorLabel}</span>
                <span>·</span>
                <span>{timeAgo(item.occurredAt)}</span>
                <span>·</span>
                <span className="capitalize">{item.module}</span>
              </div>
              {onOpen && item.href && (
                <Button variant="ghost" size="sm" className="h-7 px-0 text-xs" onClick={() => onOpen(item.href)}>
                  Open
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
