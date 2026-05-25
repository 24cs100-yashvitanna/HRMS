import { Outlet, Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";

export default function AuthLayout() {
  const isAuth = useAuthStore((s) => s.isAuthenticated);
  const isAuthLoading = useAuthStore((s) => s.isAuthLoading);
  if (isAuthLoading) return null;
  if (isAuth) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-background">
      {/* Left: hero / brand */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-primary text-primary-foreground overflow-hidden">
        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-md bg-accent flex items-center justify-center font-display font-bold text-accent-foreground text-lg">F</div>
          <div>
            <div className="font-display text-xl font-semibold">Futurrizon HR</div>
            <div className="text-xs uppercase tracking-[0.22em] text-primary-foreground/60">Enterprise HRMS</div>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <p className="overline text-primary-foreground/60">A modern operating system</p>
          <h1 className="font-display text-4xl lg:text-5xl font-semibold tracking-tight leading-tight mt-3">
            Run your people<br/>operations with calm clarity.
          </h1>
          <p className="text-primary-foreground/70 mt-5 text-base leading-relaxed">
            Futurrizon brings hiring, payroll, attendance and performance into one
            grounded, human-centered workspace.
          </p>
        </div>

        <div className="relative z-10 text-xs text-primary-foreground/50">
          © 2026 Futurrizon Labs · Demo UI · Light theme only
        </div>

        {/* decorative grain */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.4) 0, transparent 40%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.3) 0, transparent 35%)",
          }}
        />
      </div>

      {/* Right: form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
