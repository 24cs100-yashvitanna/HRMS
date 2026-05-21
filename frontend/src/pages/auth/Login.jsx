import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Mail, Lock, Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuthStore } from "@/store/authStore";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export default function Login() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "maya.okonkwo@northwind.co", password: "demo1234" },
  });

  const onSubmit = (data) => {
    setLoading(true);
    setTimeout(() => {
      login(data.email);
      toast.success("Welcome back, Maya", { description: "Signed in to Northwind HR" });
      navigate("/dashboard");
    }, 700);
  };

  return (
    <div className="animate-fade-in">
      <div className="lg:hidden mb-8 flex items-center gap-3">
        <div className="h-10 w-10 rounded-md bg-primary flex items-center justify-center font-display font-bold text-primary-foreground">N</div>
        <div>
          <div className="font-display text-lg font-semibold">Northwind HR</div>
          <div className="overline">Enterprise HRMS</div>
        </div>
      </div>

      <p className="overline mb-2">Sign in</p>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">Welcome back.</h1>
      <p className="text-sm text-muted-foreground mt-2">Enter your credentials to access your workspace.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Work email</label>
          <div className="relative">
            <Mail className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="email"
              placeholder="you@company.com"
              className="pl-9 h-11"
              data-testid="login-email-input"
              {...register("email")}
            />
          </div>
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Password</label>
            <Link to="/forgot-password" className="text-xs text-accent hover:underline" data-testid="login-forgot-link">Forgot password?</Link>
          </div>
          <div className="relative">
            <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type={showPass ? "text" : "password"}
              placeholder="••••••••"
              className="pl-9 pr-10 h-11"
              data-testid="login-password-input"
              {...register("password")}
            />
            <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
        </div>

        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <Checkbox defaultChecked data-testid="login-remember-check" /> Keep me signed in for 30 days
        </label>

        <Button type="submit" className="w-full h-11" disabled={loading} data-testid="login-submit-btn">
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Signing in…</> : "Sign in"}
        </Button>

        <div className="text-xs text-center text-muted-foreground bg-muted/50 border border-border rounded-md p-3">
          <span className="font-semibold text-foreground">Demo:</span> any valid email + 6+ char password
        </div>
      </form>

      <p className="text-sm text-muted-foreground mt-8 text-center">
        Don't have a workspace?{" "}
        <Link to="/login" className="text-accent font-medium hover:underline">Request access</Link>
      </p>
    </div>
  );
}
