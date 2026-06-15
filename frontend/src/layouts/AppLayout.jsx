import { Outlet } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import ChatbotWidget from "@/components/chatbot/ChatbotWidget";
import { useUiStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { cn } from "@/lib/utils";

export default function AppLayout() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const user = useAuthStore((s) => s.user);
  const fetchEmployees = usePeopleStore((s) => s.fetchEmployees);
  const fetchOrganizationStructure = usePeopleStore((s) => s.fetchOrganizationStructure);
  const [chatbotDockWidth, setChatbotDockWidth] = useState(0);

  const handleChatbotLayoutChange = useCallback(({ isDocked, width }) => {
    setChatbotDockWidth(isDocked ? width : 0);
  }, []);

  useEffect(() => {
    if (!user) return;

    fetchOrganizationStructure();

    if (user.role === "admin" || user.role === "hr" || Number(user.directReportsCount || 0) > 0) {
      fetchEmployees();
    }
  }, [fetchEmployees, fetchOrganizationStructure, user]);

  return (
    <div className="app-shell min-h-screen flex text-foreground">
      <Sidebar />
      <div
        className={cn("flex-1 flex flex-col min-w-0 transition-[margin] duration-200",
          collapsed ? "lg:ml-[76px]" : "lg:ml-[260px]"
        )}
        style={{ marginRight: chatbotDockWidth }}
      >
        <Topbar />
        <main className="app-content flex-1 w-full max-w-[1600px] mx-auto px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8 xl:px-9 page-enter" data-testid="page-main">
          <Outlet />
        </main>
      </div>
      <ChatbotWidget onLayoutChange={handleChatbotLayoutChange} />
    </div>
  );
}
