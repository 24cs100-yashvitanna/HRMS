import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Info, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppCard } from "@/components/AppCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getApiErrorMessage } from "@/services/apiResponse";
import { usePeopleStore } from "@/store/peopleStore";
import { useAuthStore } from "@/store/authStore";
import { getManagerOptions } from "@/utils/hierarchy";

const schema = z.object({
  firstName: z.string().trim().min(2, "First name must be at least 2 characters"),
  lastName: z.string().trim().min(2, "Last name must be at least 2 characters"),
  email: z.string().trim().email("Enter a valid work email"),
  phone: z.string().trim().min(7, "Phone must be at least 7 characters"),
  department: z.string().min(1, "Select a department"),
  designation: z.string().trim().min(2, "Designation must be at least 2 characters"),
  designationId: z.string().optional(),
  role: z.string().min(1, "Select an access role"),
  employmentType: z.string().min(1, "Select employment type"),
  location: z.string().trim().min(2, "Location must be at least 2 characters"),
  startDate: z.string().min(4, "Select a start date"),
  salary: z.string().trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid salary")
    .refine((value) => Number(value) > 0, "Salary must be greater than zero"),
  avatar: z.string().trim().optional().refine((value) => !value || /^https?:\/\/\S+$/i.test(value), "Enter a valid avatar URL"),
  reportingManagerId: z.string().optional(),
});

function getErrorDescription(error) {
  return getApiErrorMessage(error, "Please try again after checking the backend connection.");
}

export default function AddEmployee() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);
  const employees = usePeopleStore((s) => s.employees);
  const departments = usePeopleStore((s) => s.departments);
  const designations = usePeopleStore((s) => s.designations);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);
  const addEmployee = usePeopleStore((s) => s.addEmployee);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { employmentType: "Full-time", department: "", role: "employee", reportingManagerId: "" },
  });

  const selectedDepartment = watch("department");
  const managerOptions = useMemo(() => getManagerOptions(employees, selectedDepartment || null), [employees, selectedDepartment]);
  const designationOptions = useMemo(
    () => designations.filter((designation) => !designation.departmentId || designation.departmentId === selectedDepartment),
    [designations, selectedDepartment]
  );

  useEffect(() => {
    fetchOrganizationStructure();
  }, [fetchOrganizationStructure]);

  const onSubmit = async (data) => {
    setIsSubmitting(true);

    try {
      const created = await addEmployee({
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        departmentId: data.department,
        designation: data.designation.trim(),
        role: data.role,
        employmentType: data.employmentType,
        location: data.location.trim(),
        joinedAt: data.startDate,
        salary: data.salary,
        avatar: data.avatar?.trim() || undefined,
        designationId: data.designationId || null,
        reportingManagerId: data.reportingManagerId === "__none__" ? null : data.reportingManagerId || null,
      });

      toast.success("Employee added", { description: `${created.name} was added to ${created.department}.` });
      setCreatedCredentials(created);
    } catch (error) {
      toast.error("Unable to add employee", {
        description: getErrorDescription(error),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const fld = (label, name, type = "text", placeholder = "") => (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
      <Input type={type} placeholder={placeholder} {...register(name)} data-testid={`new-${name}`} />
      {errors[name] && <p className="text-xs text-destructive">{errors[name].message}</p>}
    </div>
  );

  return (
    <>
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 sm:px-6 lg:px-8" data-testid="add-employee-page">
      <Link to="/employees" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </Link>
      <div>
        <p className="overline">New hire</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1">Add employee</h2>
        <p className="text-sm text-muted-foreground mt-1">Fill in the essentials to add a new team member.</p>
      </div>

      <AppCard className="bg-muted/35">
        <div className="flex min-h-14 items-center gap-3 px-4 sm:px-5 text-sm text-muted-foreground">
          <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="m-0 leading-5">
            Create employee profiles, assign roles and managers, and keep team hierarchy views updated instantly.
          </p>
        </div>
      </AppCard>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Personal information</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {fld("First name", "firstName", "text", "e.g. Avery")}
            {fld("Last name", "lastName", "text", "e.g. Vela")}
            {fld("Work email", "email", "email", "name@futurrizon.co")}
            {fld("Phone", "phone", "tel", "+1 (555) 123-4567")}
            {fld("Avatar URL", "avatar", "url", "https://example.com/avatar.jpg")}
          </CardContent>
        </AppCard>

        <AppCard>
          <CardHeader><CardTitle className="font-display text-base">Role & employment</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Department</label>
              <Select value={watch("department")} onValueChange={(v) => setValue("department", v, { shouldValidate: true })}>
                <SelectTrigger data-testid="new-department"><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
              </Select>
              {errors.department && <p className="text-xs text-destructive">{errors.department.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Designation</label>
              <Select
                value={watch("designationId") || ""}
                onValueChange={(v) => {
                  const selected = designationOptions.find((designation) => designation.id === v);
                  setValue("designationId", v, { shouldValidate: true });
                  setValue("designation", selected?.name || "", { shouldValidate: true });
                }}
              >
                <SelectTrigger data-testid="new-designation"><SelectValue placeholder="Select designation" /></SelectTrigger>
                <SelectContent>
                  {designationOptions.map((designation) => (
                    <SelectItem key={designation.id} value={designation.id}>{designation.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.designation && <p className="text-xs text-destructive">{errors.designation.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Access role</label>
              <Select value={watch("role")} onValueChange={(v) => setValue("role", v, { shouldValidate: true })}>
                <SelectTrigger data-testid="new-role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="employee">Employee</SelectItem>
                  <SelectItem value="hr">HR</SelectItem>
                  {currentUser?.role === "admin" && <SelectItem value="admin">Admin</SelectItem>}
                </SelectContent>
              </Select>
              {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Employment type</label>
              <Select value={watch("employmentType")} onValueChange={(v) => setValue("employmentType", v, { shouldValidate: true })}>
                <SelectTrigger data-testid="new-emp-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Full-time">Full-time</SelectItem>
                  <SelectItem value="Part-time">Part-time</SelectItem>
                  <SelectItem value="Contract">Contract</SelectItem>
                  <SelectItem value="Intern">Intern</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reporting manager</label>
              <Select value={watch("reportingManagerId")} onValueChange={(v) => setValue("reportingManagerId", v, { shouldValidate: true })}>
                <SelectTrigger data-testid="new-reporting-manager"><SelectValue placeholder="Select manager" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No manager / top level</SelectItem>
                  {managerOptions.map((manager) => (
                    <SelectItem key={manager.value} value={manager.value}>
                      {manager.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">Choose the reporting manager for hierarchy-based approvals and team visibility.</p>
            </div>
            {fld("Location", "location", "text", "e.g. Berlin, DE")}
            {fld("Start date", "startDate", "date")}
            {fld("Annual salary (INR)", "salary", "number", "850000")}
          </CardContent>
        </AppCard>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate("/employees")} disabled={isSubmitting} data-testid="add-cancel-btn">Cancel</Button>
          <Button type="submit" disabled={isSubmitting} data-testid="add-submit-btn"><UserPlus className="h-4 w-4 mr-1.5" /> {isSubmitting ? "Adding..." : "Add Employee"}</Button>
        </div>
      </form>
    </div>
    <Dialog open={Boolean(createdCredentials)} onOpenChange={() => {}}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Employee account created</DialogTitle>
          <DialogDescription>
            Share this temporary password securely. It is shown only once.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border bg-muted/40 p-4">
          <div className="text-sm font-medium">{createdCredentials?.email}</div>
          <div className="mt-2 font-mono text-lg" data-testid="created-temporary-password">
            {createdCredentials?.temporaryPassword}
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            data-testid="created-employee-continue"
            onClick={() => navigate(`/employees/${createdCredentials.id}`)}
          >
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
