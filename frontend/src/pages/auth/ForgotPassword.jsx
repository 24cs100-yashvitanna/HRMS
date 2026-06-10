import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { authApiService } from "@/services/authApiService";
import { getApiErrorMessage } from "@/services/apiResponse";

const schema = z.object({ email: z.string().email("Enter a valid email") });

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors }, getValues } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async ({ email }) => {
    setLoading(true);
    try {
      await authApiService.forgotPassword(email);
      setLoading(false);
      setSent(true);
      toast.success("Reset link sent", { description: "Check your inbox for instructions" });
    } catch (error) {
      setLoading(false);
      toast.error("Could not request a reset", { description: getApiErrorMessage(error) });
    }
  };

  return (
    <div className="animate-fade-in">
      <Link to="/login" className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground gap-1.5 mb-6">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </Link>
      {sent ? (
        <div>
          <div className="h-12 w-12 rounded-full bg-success/10 flex items-center justify-center mb-5">
            <CheckCircle2 className="h-6 w-6 text-success" />
          </div>
          <h1 className="font-display text-3xl font-semibold">Check your inbox.</h1>
          <p className="text-sm text-muted-foreground mt-2">
            We've sent a password reset link to <span className="text-foreground font-medium">{getValues("email")}</span>.
            The link expires in 30 minutes.
          </p>
          <Button asChild className="w-full h-11 mt-8">
            <Link to="/login" data-testid="forgot-continue-btn">Back to sign in</Link>
          </Button>
        </div>
      ) : (
        <>
          <p className="overline mb-2">Reset password</p>
          <h1 className="font-display text-3xl font-semibold">Forgot your password?</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Enter the email associated with your account. We'll send you a secure link to reset it.
          </p>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Work email</label>
              <div className="relative">
                <Mail className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input type="email" placeholder="you@company.com" className="pl-9 h-11" data-testid="forgot-email-input" {...register("email")} />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <Button type="submit" className="w-full h-11" disabled={loading} data-testid="forgot-submit-btn">
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Sending…</> : "Send reset link"}
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
