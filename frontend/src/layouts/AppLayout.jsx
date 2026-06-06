import { Outlet } from "react-router-dom";
import { useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { useUiStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { cn } from "@/lib/utils";

export default function AppLayout() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const user = useAuthStore((s) => s.user);
  const fetchEmployees = usePeopleStore((s) => s.fetchEmployees);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);

  useEffect(() => {
    if (!user) return;

    fetchOrganizationStructure();

    if (user.role === "admin" || user.role === "hr" || Number(user.directReportsCount || 0) > 0) {
      fetchEmployees();
    }
  }, [fetchEmployees, fetchOrganizationStructure, user]);

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <Sidebar />
      <div className={cn("flex-1 flex flex-col min-w-0 transition-[margin] duration-200",
        collapsed ? "lg:ml-[76px]" : "lg:ml-[260px]"
      )}>
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto page-enter" data-testid="page-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
