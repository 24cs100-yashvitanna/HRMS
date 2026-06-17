import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Lock, ArrowLeft, ShieldCheck } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { authApiService } from "@/services/authApiService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { PASSWORD_POLICY_MESSAGE, isStrongPassword, passwordRequirements } from "@/utils/passwordPolicy";

const schema = z.object({
  password: z.string().refine(isStrongPassword, PASSWORD_POLICY_MESSAGE),
  confirm: z.string(),
}).refine(d => d.password === d.confirm, { message: "Passwords do not match", path: ["confirm"] });

export default function ResetPassword() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const type = searchParams.get("type") === "invite" ? "invite" : "reset";
  const { register, handleSubmit, watch, formState: { errors } } = useForm({ resolver: zodResolver(schema) });

  const pw = watch("password") || "";
  const requirementState = passwordRequirements.map((requirement) => ({
    ...requirement,
    met: requirement.test(pw),
  }));
  const strength = requirementState.filter((requirement) => requirement.met).length;

  const onSubmit = async ({ password }) => {
    if (!token) {
      toast.error("Invalid password link", { description: "Request a new password link and try again." });
      return;
    }
    setLoading(true);
    try {
      await authApiService.setPassword({ token, type, password });
      toast.success("Password updated", { description: "You can now sign in with your new password" });
      navigate("/login");
    } catch (error) {
      toast.error("Password was not updated", { description: getApiErrorMessage(error) });
      setLoading(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <Link to="/login" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5 mb-6">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </Link>
      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-5">
        <ShieldCheck className="h-6 w-6 text-primary" />
      </div>
      <h1 className="font-display text-3xl font-semibold">Set a new password.</h1>
      <p className="text-sm text-muted-foreground mt-2">Choose a strong password you haven't used before.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">New password</label>
          <div className="relative">
            <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input type="password" placeholder="••••••••" className="pl-9 h-11" data-testid="reset-password-input" {...register("password")} />
          </div>
          {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
          <div className="flex gap-1 mt-2">
            {[0,1,2,3,4].map(i => (
              <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${
                i < strength ? (strength <= 2 ? "bg-destructive" : strength <= 4 ? "bg-warning" : "bg-success") : "bg-muted"
              }`} />
            ))}
          </div>
          <div className="mt-3 grid gap-1.5 text-xs">
            {requirementState.map((requirement) => (
              <div key={requirement.id} className={requirement.met ? "text-success" : "text-muted-foreground"}>
                {requirement.met ? "OK" : "-"} {requirement.label}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Confirm password</label>
          <div className="relative">
            <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input type="password" placeholder="••••••••" className="pl-9 h-11" data-testid="reset-confirm-input" {...register("confirm")} />
          </div>
          {errors.confirm && <p className="text-xs text-destructive">{errors.confirm.message}</p>}
        </div>

        <Button type="submit" className="w-full h-11" disabled={loading} data-testid="reset-submit-btn">
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Updating…</> : "Update password"}
        </Button>
      </form>
    </div>
  );
}
