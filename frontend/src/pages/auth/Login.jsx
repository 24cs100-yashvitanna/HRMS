import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Mail, Lock, Eye, EyeOff, Shield, Users, User, UserCog } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useAuthStore, DEMO_ACCOUNTS } from "@/store/authStore";
import { cn } from "@/lib/utils";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const ROLE_META = {
  admin: {
    icon: Shield,
    title: "Administrator",
    blurb: "Full company system control — manage everything across the organization.",
    pill: "Full access",
  },
  hr: {
    icon: UserCog,
    title: "HR Operations",
    blurb: "Manage employees, payroll, leave approvals and onboarding.",
    pill: "HR scope",
  },
  employee: {
    icon: User,
    title: "Employee",
    blurb: "Self-service: attendance, leave, payslips and policies.",
    pill: "Self-service",
  },
};

export default function Login() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState("admin");
  const [useManagerAccount, setUseManagerAccount] = useState(false);

  const account = role === "employee" && useManagerAccount ? DEMO_ACCOUNTS.manager : DEMO_ACCOUNTS[role];

  const { register, handleSubmit, formState: { errors }, reset } = useForm({
    resolver: zodResolver(schema),
    values: { email: account.email, password: "demo1234" },
  });

  const onSubmit = (data) => {
    setLoading(true);
    setTimeout(() => {
      const accountKey = role === "employee" && useManagerAccount ? "manager" : role;
      login({ role, email: data.email, accountKey });
      toast.success(`Welcome, ${account.name}`, { description: `Signed in as ${ROLE_META[role].title}` });
      navigate("/dashboard");
    }, 600);
  };

  const handleRoleChange = (val) => {
    setRole(val);
    setUseManagerAccount(false);
    const acc = DEMO_ACCOUNTS[val];
    reset({ email: acc.email, password: "demo1234" });
  };

  const Icon = ROLE_META[role].icon;

  return (
    <div className="animate-fade-in">
      <div className="lg:hidden mb-6 flex items-center gap-3">
        <div className="h-10 w-10 rounded-md bg-primary flex items-center justify-center font-display font-bold text-primary-foreground">N</div>
        <div>
          <div className="font-display text-lg font-semibold">Northwind HR</div>
          <div className="overline">Enterprise HRMS</div>
        </div>
      </div>

      <p className="overline mb-2">Sign in · Role-based access</p>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">Welcome to Northwind.</h1>
      <p className="text-sm text-muted-foreground mt-2">Choose your role to sign in to the demo workspace.</p>

      <Tabs value={role} onValueChange={handleRoleChange} className="mt-6">
        <TabsList className="bg-muted/60 w-full grid grid-cols-3 h-11">
          <TabsTrigger value="admin" data-testid="role-tab-admin" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Shield className="h-3.5 w-3.5 mr-1.5" /> Admin
          </TabsTrigger>
          <TabsTrigger value="hr" data-testid="role-tab-hr" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <UserCog className="h-3.5 w-3.5 mr-1.5" /> HR
          </TabsTrigger>
          <TabsTrigger value="employee" data-testid="role-tab-employee" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <User className="h-3.5 w-3.5 mr-1.5" /> Employee
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* role hero card */}
      <div className="mt-4 border border-border rounded-xl p-4 bg-muted/30 flex items-start gap-3">
        <div className={cn("h-10 w-10 rounded-md flex items-center justify-center shrink-0",
          role === "admin" ? "bg-primary text-primary-foreground" :
          role === "hr" ? "bg-accent text-accent-foreground" :
          "bg-info/20 text-info"
        )}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{ROLE_META[role].title}</span>
            <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-card border border-border rounded-full px-1.5 py-0.5">{ROLE_META[role].pill}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{ROLE_META[role].blurb}</p>
          {role === "employee" && (
            <label className="flex items-center gap-2 mt-3 text-xs text-muted-foreground cursor-pointer" data-testid="manager-toggle">
              <Checkbox checked={useManagerAccount} onCheckedChange={(v) => setUseManagerAccount(!!v)} />
              <span>Sign in as a <span className="font-medium text-foreground">Manager-designation employee</span> (shows Team tab)</span>
            </label>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Work email</label>
          <div className="relative">
            <Mail className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input type="email" placeholder="you@company.com" className="pl-9 h-11" data-testid="login-email-input" {...register("email")} />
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
            <Input type={showPass ? "text" : "password"} placeholder="••••••••" className="pl-9 pr-10 h-11" data-testid="login-password-input" {...register("password")} />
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
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Signing in…</> : `Sign in as ${ROLE_META[role].title}`}
        </Button>

        <div className="text-xs text-center text-muted-foreground bg-muted/50 border border-border rounded-md p-3">
          <span className="font-semibold text-foreground">Demo:</span> pre-filled credentials change per role · password is <span className="font-mono">demo1234</span>
        </div>
      </form>
    </div>
  );
}
