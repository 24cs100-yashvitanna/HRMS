import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Building2, CalendarDays, Save, Users, UsersRound } from "lucide-react";
import { toast } from "sonner";

import { AppCard } from "@/components/AppCard";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { meetingService } from "@/services/meetingService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { MEETING_TYPES, localDateValue, localTimeValue } from "./meetingUi";

const createEmptyForm = () => {
  const start = new Date();
  const minutesUntilNextSlot = 30 - (start.getMinutes() % 30);
  start.setMinutes(start.getMinutes() + minutesUntilNextSlot, 0, 0);
  const end = new Date(start.getTime() + 30 * 60 * 1000);

  return {
    title: "",
    description: "",
    meetingType: "Team Meeting",
    date: localDateValue(start),
    startTime: localTimeValue(start),
    endTime: localTimeValue(end),
    meetingLink: "",
    participantIds: [],
    departmentIds: [],
    teamIds: [],
  };
};

const toggleId = (items, id, checked) => (
  checked ? [...new Set([...items, id])] : items.filter((item) => item !== id)
);

export default function MeetingForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const [form, setForm] = useState(createEmptyForm);
  const [options, setOptions] = useState({ employees: [], departments: [], teams: [] });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [participantOptions, meeting] = await Promise.all([
          meetingService.fetchOptions(),
          editing ? meetingService.fetchMeeting(id) : Promise.resolve(null),
        ]);
        setOptions(participantOptions);
        if (meeting) {
          const summary = Array.isArray(meeting.selectionSummary) ? meeting.selectionSummary : [];
          setForm({
            title: meeting.title,
            description: meeting.description || "",
            meetingType: meeting.meetingType,
            date: localDateValue(meeting.startAt),
            startTime: localTimeValue(meeting.startAt),
            endTime: localTimeValue(meeting.endAt),
            meetingLink: meeting.meetingLink,
            participantIds: summary.filter((item) => item.type === "employee").map((item) => item.id),
            departmentIds: summary.filter((item) => item.type === "department").map((item) => item.id),
            teamIds: summary.filter((item) => item.type === "team").map((item) => item.id),
          });
        }
      } catch (error) {
        toast.error("Unable to load meeting form", { description: getApiErrorMessage(error) });
        navigate("/meetings");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [editing, id, navigate]);

  const filteredEmployees = useMemo(() => options.employees.filter((employee) => (
    `${employee.name} ${employee.email} ${employee.department || ""} ${employee.designation || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )), [options.employees, search]);

  const submit = async () => {
    const start = new Date(`${form.date}T${form.startTime}`);
    const end = new Date(`${form.date}T${form.endTime}`);
    if (!form.title.trim() || !form.meetingLink.trim()) {
      const message = "Meeting title and link are required";
      setFormError(message);
      toast.error(message);
      return;
    }
    if (end <= start) {
      const message = "End time must be after start time";
      setFormError(message);
      toast.error(message);
      return;
    }
    if (!form.participantIds.length && !form.departmentIds.length && !form.teamIds.length) {
      const message = "Select at least one employee, team, or department";
      setFormError(message);
      toast.error(message);
      return;
    }

    setFormError("");
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        meetingType: form.meetingType,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        meetingLink: form.meetingLink.trim(),
        participantIds: form.participantIds,
        departmentIds: form.departmentIds,
        teamIds: form.teamIds,
      };
      const meeting = editing
        ? await meetingService.updateMeeting(id, payload)
        : await meetingService.createMeeting(payload);
      toast.success(editing ? "Meeting updated" : "Meeting created", { description: meeting.title });
      navigate(`/meetings/${meeting.id}`);
    } catch (error) {
      const message = getApiErrorMessage(error);
      setFormError(message);
      toast.error(editing ? "Unable to update meeting" : "Unable to create meeting", {
        description: message,
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-16 text-center text-sm text-muted-foreground">Loading meeting form...</div>;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6" data-testid="meeting-form-page">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to={editing ? `/meetings/${id}` : "/meetings"} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
          <p className="overline mt-4">Meetings - Schedule</p>
          <h2 className="mt-1 font-display text-2xl font-semibold sm:text-3xl">{editing ? "Edit meeting" : "Create meeting"}</h2>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate(editing ? `/meetings/${id}` : "/meetings")}>Cancel</Button>
          <Button onClick={submit} disabled={saving} data-testid="save-meeting-btn"><Save className="mr-1.5 h-4 w-4" /> {saving ? "Saving..." : "Save meeting"}</Button>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          data-testid="meeting-form-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="font-medium">{formError}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.8fr)]">
        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Meeting information</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <Field label="Title"><Input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Weekly delivery review" data-testid="meeting-title-input" /></Field>
            <Field label="Description"><Textarea rows={5} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Agenda and context for participants" data-testid="meeting-description-input" /></Field>
            <Field label="Meeting type">
              <Select value={form.meetingType} onValueChange={(meetingType) => setForm({ ...form, meetingType })}>
                <SelectTrigger data-testid="meeting-type-input"><SelectValue /></SelectTrigger>
                <SelectContent>{MEETING_TYPES.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Date"><Input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} data-testid="meeting-date-input" /></Field>
              <Field label="Start time"><Input type="time" value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} data-testid="meeting-start-input" /></Field>
              <Field label="End time"><Input type="time" value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })} data-testid="meeting-end-input" /></Field>
            </div>
            <Field label="External meeting link">
              <Input type="url" value={form.meetingLink} onChange={(event) => setForm({ ...form, meetingLink: event.target.value })} placeholder="https://meet.google.com/..." data-testid="meeting-link-input" />
            </Field>
          </CardContent>
        </AppCard>

        <AppCard>
          <CardHeader>
            <CardTitle className="font-display text-base">Participants</CardTitle>
            <div className="text-sm text-muted-foreground">Select individuals, reporting teams, or full departments.</div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="employees">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="employees"><Users className="mr-1.5 h-3.5 w-3.5" /> People</TabsTrigger>
                <TabsTrigger value="teams"><UsersRound className="mr-1.5 h-3.5 w-3.5" /> Teams</TabsTrigger>
                <TabsTrigger value="departments"><Building2 className="mr-1.5 h-3.5 w-3.5" /> Departments</TabsTrigger>
              </TabsList>
              <TabsContent value="employees" className="mt-4">
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search employees..." className="mb-3" />
                <SelectionList>
                  {filteredEmployees.map((employee) => (
                    <SelectionRow
                      key={employee.id}
                      checked={form.participantIds.includes(employee.id)}
                      onCheckedChange={(checked) => setForm({ ...form, participantIds: toggleId(form.participantIds, employee.id, checked) })}
                      title={employee.name}
                      detail={`${employee.designation || "Employee"} - ${employee.department || "No department"}`}
                    />
                  ))}
                </SelectionList>
              </TabsContent>
              <TabsContent value="teams" className="mt-4">
                <SelectionList>
                  {options.teams.map((team) => (
                    <SelectionRow
                      key={team.id}
                      checked={form.teamIds.includes(team.id)}
                      onCheckedChange={(checked) => setForm({ ...form, teamIds: toggleId(form.teamIds, team.id, checked) })}
                      title={team.name}
                      detail={`${team.count} team members`}
                    />
                  ))}
                  {!options.teams.length && <EmptySelection text="No reporting teams are configured." />}
                </SelectionList>
              </TabsContent>
              <TabsContent value="departments" className="mt-4">
                <SelectionList>
                  {options.departments.map((department) => (
                    <SelectionRow
                      key={department.id}
                      checked={form.departmentIds.includes(department.id)}
                      onCheckedChange={(checked) => setForm({ ...form, departmentIds: toggleId(form.departmentIds, department.id, checked) })}
                      title={department.name}
                      detail={`${department.count} employees`}
                    />
                  ))}
                </SelectionList>
              </TabsContent>
            </Tabs>
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-muted/55 px-3 py-2 text-xs font-semibold text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              {form.participantIds.length} people, {form.teamIds.length} teams, {form.departmentIds.length} departments selected
            </div>
          </CardContent>
        </AppCard>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return <div className="space-y-1.5"><label className="text-xs font-semibold uppercase text-muted-foreground">{label}</label>{children}</div>;
}

function SelectionList({ children }) {
  return <div className="max-h-[360px] space-y-1 overflow-y-auto pr-1">{children}</div>;
}

function SelectionRow({ checked, onCheckedChange, title, detail }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/55">
      <Checkbox checked={checked} onCheckedChange={onCheckedChange} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{detail}</span>
      </span>
    </label>
  );
}

function EmptySelection({ text }) {
  return <div className="py-8 text-center text-sm text-muted-foreground">{text}</div>;
}
