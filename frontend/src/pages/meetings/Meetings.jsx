import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Plus,
  Search,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";

import { AppCard } from "@/components/AppCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthStore } from "@/store/authStore";
import { meetingService } from "@/services/meetingService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { cn } from "@/lib/utils";
import { formatMeetingDate, formatMeetingTime, MEETING_TYPES, STATUS_STYLES } from "./meetingUi";

const views = [
  ["all", "All visible"],
  ["my", "My meetings"],
  ["upcoming", "Upcoming"],
  ["today", "Today"],
  ["completed", "Completed"],
];

const isToday = (meeting) => {
  const start = new Date(meeting.startAt);
  const end = new Date(meeting.endAt);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  return start <= todayEnd && end >= todayStart && meeting.status !== "Cancelled";
};

export default function Meetings() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [meetings, setMeetings] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("all");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [type, setType] = useState("All");

  const load = async () => {
    setLoading(true);
    try {
      const result = await meetingService.fetchMeetings();
      setMeetings(result.meetings);
      setSummary(result.summary);
    } catch (error) {
      toast.error("Unable to load meetings", { description: getApiErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const now = new Date();
    return meetings.filter((meeting) => {
      const searchable = `${meeting.title} ${meeting.description || ""} ${meeting.organizer?.name || ""} ${meeting.meetingType}`.toLowerCase();
      if (search && !searchable.includes(search.toLowerCase())) return false;
      if (status !== "All" && meeting.status !== status) return false;
      if (type !== "All" && meeting.meetingType !== type) return false;
      if (view === "my" && meeting.organizerId !== user?.employeeId && !meeting.participants.some((participant) => participant.id === user?.employeeId)) return false;
      if (view === "upcoming" && (!["Scheduled", "Ongoing"].includes(meeting.status) || new Date(meeting.endAt) < now)) return false;
      if (view === "today" && !isToday(meeting)) return false;
      if (view === "completed" && meeting.status !== "Completed") return false;
      return true;
    });
  }, [meetings, search, status, type, user?.employeeId, view]);

  return (
    <div className="module-shell" data-testid="meetings-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="overline">Workplace - Collaboration</p>
          <h2 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">Meetings</h2>
          <p className="mt-1 text-sm text-muted-foreground">Schedule external calls, coordinate participants, and keep every meeting visible to the right people.</p>
        </div>
        <Button onClick={() => navigate("/meetings/new")} data-testid="create-meeting-btn">
          <Plus className="mr-1.5 h-4 w-4" /> Create meeting
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryItem icon={Video} label="Visible meetings" value={summary.visible || 0} />
        <SummaryItem icon={Clock3} label="Upcoming" value={summary.upcoming || 0} tone="primary" />
        <SummaryItem icon={CalendarDays} label="Today" value={summary.today || 0} tone="warning" />
        <SummaryItem icon={CheckCircle2} label="Completed" value={summary.completed || 0} tone="success" />
      </div>

      <div className="space-y-4">
        <Tabs value={view} onValueChange={setView}>
          <TabsList className="h-auto w-full justify-start overflow-x-auto bg-muted/50 p-1">
            {views.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
          </TabsList>
        </Tabs>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_180px_210px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search meetings..." className="pl-9" data-testid="meeting-search" />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger data-testid="meeting-status-filter"><SelectValue /></SelectTrigger>
            <SelectContent>{["All", "Scheduled", "Ongoing", "Completed", "Cancelled"].map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger data-testid="meeting-type-filter"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="All">All meeting types</SelectItem>{MEETING_TYPES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <AppCard className="overflow-hidden">
        <CardContent className="p-0">
          {loading && <div className="p-8 text-center text-sm text-muted-foreground">Loading meetings...</div>}
          {!loading && filtered.length === 0 && (
            <div className="p-10 text-center">
              <CalendarDays className="mx-auto h-9 w-9 text-muted-foreground" />
              <div className="mt-3 font-semibold">No meetings match this view</div>
              <div className="mt-1 text-sm text-muted-foreground">Create a meeting or adjust the filters.</div>
            </div>
          )}
          {!loading && filtered.map((meeting) => (
            <div key={meeting.id} className="grid gap-4 border-b border-border p-4 last:border-b-0 hover:bg-muted/25 sm:p-5 lg:grid-cols-[150px_minmax(0,1fr)_190px_150px] lg:items-center" data-testid={`meeting-row-${meeting.id}`}>
              <div>
                <div className="text-sm font-bold">{formatMeetingDate(meeting.startAt)}</div>
                <div className="mt-1 text-xs text-muted-foreground">{formatMeetingTime(meeting.startAt)} - {formatMeetingTime(meeting.endAt)}</div>
              </div>
              <div className="min-w-0">
                <Link to={`/meetings/${meeting.id}`} className="font-display text-base font-semibold text-foreground hover:text-primary">{meeting.title}</Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{meeting.meetingType}</span>
                  <span>-</span>
                  <span>Organized by {meeting.organizer?.name}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="h-4 w-4" />
                <span>{meeting.participantCount} participants</span>
              </div>
              <div className="flex items-center justify-between gap-2 lg:justify-end">
                <Badge variant="outline" className={cn(STATUS_STYLES[meeting.status])}>{meeting.status}</Badge>
                {["Scheduled", "Ongoing"].includes(meeting.status) && (
                  <Button variant="outline" size="icon" asChild title="Join meeting">
                    <a href={meeting.meetingLink} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </AppCard>
    </div>
  );
}

function SummaryItem({ icon: Icon, label, value, tone = "muted" }) {
  const tones = {
    muted: "bg-muted text-muted-foreground",
    primary: "bg-primary/10 text-primary",
    warning: "bg-warning/10 text-warning",
    success: "bg-success/10 text-success",
  };
  return (
    <div className="surface-card flex min-h-24 items-center gap-3 rounded-xl p-4">
      <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tones[tone])}><Icon className="h-5 w-5" /></div>
      <div className="min-w-0">
        <div className="text-2xl font-bold tabular-nums">{value}</div>
        <div className="truncate text-xs font-semibold uppercase text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}
