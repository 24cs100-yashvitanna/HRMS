import { useEffect, useRef, useState } from "react";
import {
  Bot,
  CalendarCheck,
  CalendarDays,
  LoaderCircle,
  MessageCircle,
  Send,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { chatbotService } from "@/services/chatbotService";
import { useAuthStore } from "@/store/authStore";

const DEFAULT_DOCK_WIDTH = 380;
const MIN_DOCK_WIDTH = 320;
const MAX_DOCK_WIDTH = 720;

const capabilityIcons = {
  getMyProfile: UserRound,
  getMyAttendance: CalendarCheck,
  getMyLeaves: CalendarDays,
  getMyPayroll: Wallet,
};

const initialMessage = {
  role: "assistant",
  content: "Hi. I can help with the HRMS data available to your role.",
};

const getErrorMessage = (error) => (
  error?.response?.data?.message
  || error?.message
  || "The HRMS assistant is unavailable right now."
);

export default function ChatbotWidget({ onLayoutChange }) {
  const user = useAuthStore((state) => state.user);
  const [isOpen, setIsOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() => (
    typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches
  ));
  const [dockWidth, setDockWidth] = useState(DEFAULT_DOCK_WIDTH);
  const [capabilities, setCapabilities] = useState([]);
  const [messages, setMessages] = useState([initialMessage]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 768px)");
    const updateViewport = (event) => setIsDesktop(event.matches);

    setIsDesktop(mediaQuery.matches);
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    onLayoutChange?.({
      isDocked: isOpen && isDesktop,
      width: dockWidth,
    });
  }, [dockWidth, isDesktop, isOpen, onLayoutChange]);

  useEffect(() => (
    () => onLayoutChange?.({ isDocked: false, width: 0 })
  ), [onLayoutChange]);

  useEffect(() => {
    if (!isOpen || capabilities.length) return;

    chatbotService.getCapabilities()
      .then((result) => setCapabilities(result.capabilities || []))
      .catch(() => setCapabilities([]));
  }, [capabilities.length, isOpen]);

  useEffect(() => {
    if (isOpen) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [isOpen, messages]);

  const sendMessage = async (text) => {
    const message = text.trim();
    if (!message || isSending) return;

    const nextMessages = [...messages, { role: "user", content: message }];
    setMessages(nextMessages);
    setInput("");
    setIsSending(true);

    try {
      const result = await chatbotService.sendMessage({
        message,
        history: messages.slice(-8),
      });
      setMessages([...nextMessages, {
        role: "assistant",
        content: result.answer,
      }]);
    } catch (error) {
      setMessages([...nextMessages, {
        role: "assistant",
        content: getErrorMessage(error),
        isError: true,
      }]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  const startResize = (event) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = dockWidth;

    const resize = (moveEvent) => {
      const viewportLimit = Math.max(MIN_DOCK_WIDTH, Math.floor(window.innerWidth * 0.6));
      const nextWidth = startWidth + startX - moveEvent.clientX;
      setDockWidth(Math.min(Math.max(nextWidth, MIN_DOCK_WIDTH), Math.min(MAX_DOCK_WIDTH, viewportLimit)));
    };

    const stopResize = () => {
      window.removeEventListener("pointermove", resize);
      window.removeEventListener("pointerup", stopResize);
    };

    window.addEventListener("pointermove", resize);
    window.addEventListener("pointerup", stopResize);
  };

  return (
    <>
      {isOpen && (
        <section
          aria-label="HRMS AI assistant"
          className="fixed inset-0 z-50 isolate box-border flex flex-col overflow-hidden border border-border/90 bg-background shadow-[0_0_40px_hsl(224_40%_14%/0.16)] md:left-auto md:rounded-l-2xl md:border-y-0 md:border-r-0"
          style={isDesktop ? { width: dockWidth } : undefined}
          data-testid="chatbot-popup"
        >
          {isDesktop && (
            <div
              className="absolute inset-y-0 left-0 z-10 w-2 -translate-x-1/2 cursor-col-resize touch-none"
              onPointerDown={startResize}
              role="separator"
              aria-label="Resize HRMS assistant"
              aria-orientation="vertical"
            />
          )}

          <header className="flex w-full shrink-0 items-center justify-between border-b border-primary-foreground/15 bg-primary px-4 py-3.5 text-primary-foreground shadow-[0_8px_24px_hsl(var(--primary)/0.18)]">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary-foreground/20 bg-primary-foreground/15 shadow-sm">
                <Bot className="h-[21px] w-[21px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-[15px] font-semibold leading-5">HRMS Assistant</h2>
                <p className="truncate text-xs leading-4 opacity-80">{user?.name || "Signed-in employee"}</p>
              </div>
            </div>
            <button
              type="button"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg transition hover:bg-primary-foreground/15 focus:outline-none focus:ring-2 focus:ring-primary-foreground/60"
              onClick={() => setIsOpen(false)}
              aria-label="Close HRMS assistant"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          <div className="w-full flex-1 overflow-y-auto bg-background px-4 py-4" data-testid="chatbot-messages">
            <div className="mb-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-border/80" />
              <span className="text-[11px] font-semibold text-muted-foreground">Today</span>
              <span className="h-px flex-1 bg-border/80" />
            </div>

            <div className="space-y-5">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex items-start gap-2.5 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.role !== "user" && (
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <div
                  className={[
                    "max-w-[82%] whitespace-pre-wrap px-3.5 py-3 text-sm leading-6 shadow-sm",
                    message.role === "user"
                      ? "rounded-2xl rounded-br-sm bg-primary/10 text-foreground"
                      : "rounded-2xl rounded-tl-sm border border-border/90 bg-background text-foreground",
                    message.isError ? "border-destructive/40 text-destructive" : "",
                  ].join(" ")}
                >
                  {message.content}
                </div>
              </div>
            ))}
            {isSending && (
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="rounded-2xl rounded-tl-sm border border-border/90 bg-background px-3.5 py-3 shadow-sm">
                  <LoaderCircle className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Assistant is responding" />
                </div>
              </div>
            )}
            <div ref={endRef} />
            </div>
          </div>

          {capabilities.length > 0 && messages.length === 1 && (
            <div className="w-full shrink-0 border-t border-border/80 bg-muted/20 px-3 py-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4">
                {capabilities.slice(0, 4).map((capability) => {
                  const Icon = capabilityIcons[capability.name] || Bot;
                  return (
                    <button
                      key={capability.name}
                      type="button"
                      className="flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-border/90 bg-background px-2 py-2.5 text-center text-[11px] font-semibold leading-4 text-primary shadow-sm transition hover:border-primary/30 hover:bg-primary/[0.035]"
                      onClick={() => sendMessage(capability.prompt)}
                      disabled={isSending}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      <span className="line-clamp-2">{capability.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="w-full shrink-0 border-t border-border/80 bg-background px-3.5 pb-3 pt-3">
            <form className="flex items-end gap-2 rounded-xl border border-input bg-background p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-ring" onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="hrms-chat-input">Ask the HRMS assistant</label>
              <textarea
                id="hrms-chat-input"
                rows={1}
                maxLength={1000}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    handleSubmit(event);
                  }
                }}
                placeholder="Ask about your HR data..."
                className="max-h-28 min-h-9 flex-1 resize-none border-0 bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground focus:ring-0"
                disabled={isSending}
                data-testid="chatbot-input"
              />
              <button
                type="submit"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!input.trim() || isSending}
                aria-label="Send message"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
            <p className="mt-2 text-center text-[10px] leading-4 text-muted-foreground">
              HRMS Assistant can make mistakes. Please verify important information.
            </p>
          </div>
        </section>
      )}

      {!isOpen && (
        <button
          type="button"
          className="fixed bottom-5 right-4 z-50 grid h-[52px] w-[52px] place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105 hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 sm:right-6"
          onClick={() => setIsOpen(true)}
          aria-label="Open HRMS assistant"
          aria-expanded={false}
          data-testid="chatbot-toggle"
        >
          <MessageCircle className="h-6 w-6" aria-hidden="true" />
        </button>
      )}
    </>
  );
}
