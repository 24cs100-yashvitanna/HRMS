import { Outlet } from "react-router-dom";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { useUiStore } from "@/store/uiStore";
import { cn } from "@/lib/utils";

export default function AppLayout() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <Sidebar />
      <div className={cn("flex-1 flex flex-col min-w-0 transition-[margin] duration-200",
        collapsed ? "lg:ml-[76px]" : "lg:ml-[260px]"
      )}>
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto animate-fade-in" data-testid="page-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
