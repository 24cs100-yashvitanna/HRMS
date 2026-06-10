import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  ExternalLink,
  Link2,
  Pencil,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { AppCard } from "@/components/AppCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { meetingService } from "@/services/meetingService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { initials } from "@/utils/format";
import { cn } from "@/lib/utils";
import { formatMeetingDate, formatMeetingTime, STATUS_STYLES } from "./meetingUi";

export default function MeetingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setMeeting(await meetingService.fetchMeeting(id));
    } catch (error) {
      toast.error("Unable to load meeting", { description: getApiErrorMessage(error) });
      navigate("/meetings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const cancel = async () => {
    if (!window.confirm(`Cancel "${meeting.title}"? Participants will be notified.`)) return;
    setCancelling(true);
    try {
      setMeeting(await meetingService.cancelMeeting(id));
      toast.success("Meeting cancelled");
    } catch (error) {
      toast.error("Unable to cancel meeting", { description: getApiErrorMessage(error) });
    } finally {
      setCancelling(false);
    }
  };

  if (loading || !meeting) return <div className="py-16 text-center text-sm text-muted-foreground">Loading meeting...</div>;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6" data-testid="meeting-details-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/meetings" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" /> Meetings</Link>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={cn(STATUS_STYLES[meeting.status])}>{meeting.status}</Badge>
            <span className="text-xs font-semibold text-muted-foreground">{meeting.meetingType}</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{meeting.title}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {meeting.canEdit && <Button variant="outline" onClick={() => navigate(`/meetings/${meeting.id}/edit`)}><Pencil className="mr-1.5 h-4 w-4" /> Edit</Button>}
          {meeting.canCancel && <Button variant="outline" className="text-destructive" onClick={cancel} disabled={cancelling}><XCircle className="mr-1.5 h-4 w-4" /> {cancelling ? "Cancelling..." : "Cancel"}</Button>}
          {["Scheduled", "Ongoing"].includes(meeting.status) && (
            <Button asChild><a href={meeting.meetingLink} target="_blank" rel="noreferrer"><ExternalLink className="mr-1.5 h-4 w-4" /> Join meeting</a></Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <AppCard>
            <CardContent className="grid gap-x-10 gap-y-7 !p-6 sm:grid-cols-2 sm:!p-7">
              <Detail icon={CalendarDays} label="Date" value={formatMeetingDate(meeting.startAt)} />
              <Detail icon={Clock3} label="Time" value={`${formatMeetingTime(meeting.startAt)} - ${formatMeetingTime(meeting.endAt)}`} />
              <Detail icon={UserRound} label="Organizer" value={meeting.organizer?.name} />
              <Detail icon={Users} label="Participants" value={`${meeting.participantCount} employees`} />
              <div className="sm:col-span-2">
                <Detail icon={Link2} label="Meeting link" value={meeting.meetingLink} link />
              </div>
            </CardContent>
          </AppCard>

          <AppCard>
            <CardHeader><CardTitle className="font-display text-base">Description</CardTitle></CardHeader>
            <CardContent><p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{meeting.description || "No description provided."}</p></CardContent>
          </AppCard>

          <AppCard>
            <CardHeader><CardTitle className="font-display text-base">Participants</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {meeting.participants.map((participant) => (
                <div key={participant.id} className="flex items-center gap-3 px-5 py-3">
                  <Avatar className="h-9 w-9"><AvatarFallback>{initials(participant.name)}</AvatarFallback></Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{participant.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{participant.designation || "Employee"} - {participant.department || "No department"}</div>
                  </div>
                  <Badge variant="secondary">{participant.source}</Badge>
                </div>
              ))}
            </CardContent>
          </AppCard>
        </div>

        <AppCard className="self-start">
          <CardHeader><CardTitle className="font-display text-base">Audit history</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {meeting.auditLogs.map((entry) => (
              <div key={entry.id} className="relative border-l-2 border-primary/20 pl-4">
                <div className="text-sm font-semibold">{entry.action.replaceAll("_", " ")}</div>
                <div className="mt-1 text-xs text-muted-foreground">{entry.actorName} - {new Date(entry.createdAt).toLocaleString("en-IN")}</div>
              </div>
            ))}
          </CardContent>
        </AppCard>
      </div>
    </div>
  );
}

function Detail({ icon: Icon, label, value, link = false }) {
  return (
    <div className="flex min-w-0 items-start gap-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold uppercase leading-5 text-muted-foreground">{label}</div>
        {link
          ? <a href={value} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm font-semibold leading-6 text-primary hover:underline">{value}</a>
          : <div className="mt-1 break-words text-sm font-semibold leading-6">{value}</div>}
      </div>
    </div>
  );
}
