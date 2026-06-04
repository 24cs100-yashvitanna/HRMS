import { Link } from "react-router-dom";
import { Mail, MapPin, Briefcase } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/StatusBadge";
import { initials } from "@/utils/format";

function avatarSrc(avatar) {
  return typeof avatar === "string" && avatar.trim() ? avatar : undefined;
}

export function EmployeeCard({ employee: e }) {
  return (
    <Link
      to={`/employees/${e.id}`}
      className="group block surface-card rounded-xl p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_hsl(222_47%_11%/0.10)]"
      data-testid={`employee-card-${e.id}`}
    >
      <div className="flex items-start gap-3">
        <Avatar className="h-12 w-12 ring-4 ring-primary/10 transition-transform duration-300 group-hover:scale-105">
          <AvatarImage src={avatarSrc(e.avatar)} />
          <AvatarFallback>{initials(e.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="font-display font-semibold truncate">{e.name}</div>
          <div className="text-xs text-muted-foreground truncate">{e.title}</div>
        </div>
        <StatusBadge status={e.status} />
      </div>
      <div className="mt-4 space-y-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5 truncate"><Briefcase className="h-3.5 w-3.5" /> {e.department}</div>
        <div className="flex items-center gap-1.5 truncate"><MapPin className="h-3.5 w-3.5" /> {e.location}</div>
        <div className="flex items-center gap-1.5 truncate"><Mail className="h-3.5 w-3.5" /> {e.email}</div>
      </div>
    </Link>
  );
}
