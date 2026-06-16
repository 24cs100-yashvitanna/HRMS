import { Outlet, Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";

export function PublicAuthLayout() {
  return (
    <div
      className="auth-shell min-h-screen text-[#0F172A]"
      style={{ fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif' }}
    >
      <div className="mx-auto grid min-h-screen w-full max-w-7xl lg:grid-cols-[0.92fr_1fr]">
        <div className="relative hidden lg:flex flex-col justify-between px-10 py-10">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center font-bold text-white text-lg shadow-[0_14px_32px_rgba(37,99,235,0.24)]">
              F
            </div>
            <div>
              <div className="text-xl font-bold tracking-[-0.01em]">Futurrizon HRMS</div>
              <div className="text-xs uppercase tracking-[0.22em] text-slate-500">Enterprise HRMS Platform</div>
            </div>
          </div>

          <div className="max-w-md">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#2563EB]">A modern operating system</p>
            <h1 className="mt-4 text-5xl font-bold leading-[1.04] tracking-[-0.03em] text-[#0F172A]">
              Run your people<br />operations with calm clarity.
            </h1>
            <p className="mt-5 text-base leading-7 text-slate-600">
              Futurrizon brings hiring, payroll, attendance and performance into one
              grounded, human-centered workspace.
            </p>
          </div>

          <div className="text-xs text-slate-500">
            Copyright 2026 Futurrizon Labs - Demo UI - Light theme only
          </div>
        </div>

        <div className="flex items-center justify-center px-4 py-8 sm:px-8 lg:px-12">
          <div className="w-full max-w-[468px]">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function GuestOnlyAuthLayout() {
  const isAuth = useAuthStore((s) => s.isAuthenticated);
  const isAuthLoading = useAuthStore((s) => s.isAuthLoading);
  const hasRestoredSession = useAuthStore((s) => s.hasRestoredSession);

  if (isAuthLoading || !hasRestoredSession) {
    return (
      <div className="auth-shell min-h-screen flex items-center justify-center text-sm text-slate-500">
        <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-[#2563EB]" />
        </div>
      </div>
    );
  }

  if (isAuth) return <Navigate to="/dashboard" replace />;

  return <PublicAuthLayout />;
}
