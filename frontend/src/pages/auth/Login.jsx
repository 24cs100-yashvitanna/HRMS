import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Mail, Lock, Eye, EyeOff, Shield, User, UserCog } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getApiErrorMessage } from "@/services/apiResponse";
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
    blurb: "Full company system control â€” manage everything across the organization.",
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

  const onSubmit = async (data) => {
    setLoading(true);

    try {
      const accountKey = role === "employee" && useManagerAccount ? "manager" : role;
      await login({ email: data.email, password: data.password, role, accountKey });
      toast.success(`Welcome, ${account.name}`, { description: `Signed in as ${ROLE_META[role].title}` });
      navigate("/dashboard");
    } catch (error) {
      toast.error("Unable to sign in", {
        description: getApiErrorMessage(error, "Check your email and password, then try again."),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = (val) => {
    setRole(val);
    setUseManagerAccount(false);
    const acc = DEMO_ACCOUNTS[val];
    reset({ email: acc.email, password: "demo1234" });
  };

  const Icon = ROLE_META[role].icon;

  return (
    <div className="rounded-[24px] border border-[#E2E8F0] bg-white px-6 py-7 shadow-[0_24px_70px_rgba(15,23,42,0.10),0_2px_8px_rgba(15,23,42,0.04)] sm:px-8 sm:py-8">
      <div className="lg:hidden mb-7 flex items-center gap-3">
        <div className="h-11 w-11 rounded-2xl bg-[#2563EB] flex items-center justify-center font-bold text-white shadow-[0_14px_32px_rgba(37,99,235,0.24)]">F</div>
        <div>
          <div className="text-lg font-bold tracking-[-0.01em] text-[#0F172A]">Futurrizon HR</div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Enterprise HRMS</div>
        </div>
      </div>

      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#2563EB]">Sign in Â· Role-based access</p>
      <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#0F172A] sm:text-[34px]">Welcome to Futurrizon.</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">Choose your role to sign in to the demo workspace.</p>

      <Tabs value={role} onValueChange={handleRoleChange} className="mt-7">
        <TabsList className="grid h-12 w-full grid-cols-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 shadow-inner shadow-slate-200/60">
          <TabsTrigger
            value="admin"
            data-testid="role-tab-admin"
            className="rounded-xl text-slate-600 transition-all data-[state=active]:bg-white data-[state=active]:text-[#2563EB] data-[state=active]:shadow-[0_8px_20px_rgba(15,23,42,0.08)]"
          >
            <Shield className="h-3.5 w-3.5 mr-1.5" /> Admin
          </TabsTrigger>
          <TabsTrigger
            value="hr"
            data-testid="role-tab-hr"
            className="rounded-xl text-slate-600 transition-all data-[state=active]:bg-white data-[state=active]:text-[#2563EB] data-[state=active]:shadow-[0_8px_20px_rgba(15,23,42,0.08)]"
          >
            <UserCog className="h-3.5 w-3.5 mr-1.5" /> HR
          </TabsTrigger>
          <TabsTrigger
            value="employee"
            data-testid="role-tab-employee"
            className="rounded-xl text-slate-600 transition-all data-[state=active]:bg-white data-[state=active]:text-[#2563EB] data-[state=active]:shadow-[0_8px_20px_rgba(15,23,42,0.08)]"
          >
            <User className="h-3.5 w-3.5 mr-1.5" /> Employee
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
        <div className={cn(
          "h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 shadow-sm",
          role === "admin" ? "bg-[#2563EB] text-white" :
          role === "hr" ? "bg-violet-600 text-white" :
          "bg-sky-100 text-sky-700"
        )}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#0F172A]">{ROLE_META[role].title}</span>
            <span className="rounded-full border border-[#E2E8F0] bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{ROLE_META[role].pill}</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">{ROLE_META[role].blurb}</p>
          {role === "employee" && (
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs leading-5 text-slate-500" data-testid="manager-toggle">
              <Checkbox checked={useManagerAccount} onCheckedChange={(v) => setUseManagerAccount(!!v)} />
              <span>Sign in as a <span className="font-semibold text-[#0F172A]">Manager-designation employee</span> (shows Team tab)</span>
            </label>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Work email</label>
          <div className="relative">
            <Mail className="h-4 w-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              type="email"
              placeholder="you@company.com"
              className="h-12 rounded-2xl border-[#E2E8F0] bg-white pl-11 text-[#0F172A] shadow-sm placeholder:text-slate-400 focus-visible:ring-[#2563EB]"
              data-testid="login-email-input"
              {...register("email")}
            />
          </div>
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Password</label>
            <Link to="/forgot-password" className="text-xs font-semibold text-[#2563EB] hover:underline" data-testid="login-forgot-link">Forgot password?</Link>
          </div>
          <div className="relative">
            <Lock className="h-4 w-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              type={showPass ? "text" : "password"}
              placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
              className="h-12 rounded-2xl border-[#E2E8F0] bg-white pl-11 pr-11 text-[#0F172A] shadow-sm placeholder:text-slate-400 focus-visible:ring-[#2563EB]"
              data-testid="login-password-input"
              {...register("password")}
            />
            <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F172A]">
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-500">
          <Checkbox defaultChecked data-testid="login-remember-check" /> Keep me signed in for 30 days
        </label>

        <Button
          type="submit"
          className="h-12 w-full rounded-2xl bg-[#2563EB] font-semibold text-white shadow-[0_14px_30px_rgba(37,99,235,0.24)] transition-all hover:-translate-y-0.5 hover:bg-[#1D4ED8] hover:shadow-[0_18px_34px_rgba(37,99,235,0.30)]"
          disabled={loading}
          data-testid="login-submit-btn"
        >
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Signing inâ€¦</> : `Sign in as ${ROLE_META[role].title}`}
        </Button>
      </form>
    </div>
  );
}
