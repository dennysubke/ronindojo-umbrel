import { Chunk } from "effect";
import { ArrowDown, Copy, TerminalSquare } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { copyText } from "@/lib/copy-text";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { getDockerContainerLabel } from "@/lib/docker-container-labels";
import { cn } from "@/lib/utils";

interface LogViewerProps {
  container: string;
}

const MAX_LOG_ENTRIES = 5000;
const INITIAL_LOG_QUIET_MS = 150;
const INITIAL_LOG_MAX_WAIT_MS = 1000;

export function LogViewer({ container }: LogViewerProps) {
  return <ContainerLogViewer key={container} container={container} />;
}

function ContainerLogViewer({ container }: LogViewerProps) {
  const [logs, setLogs] = useState<Chunk.Chunk<string>>(Chunk.empty());
  const scrollRef = useRef<HTMLTextAreaElement>(null);
  const followLogsRef = useRef(true);
  const [isConnected, setIsConnected] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);

  useEffect(() => {
    const eventSource = new EventSource(`/api/logs?container=${container}`);
    let initialLogs = Chunk.empty<string>();
    let bufferingInitialLogs = true;
    let quietTimer: ReturnType<typeof setTimeout> | undefined;
    let maxWaitTimer: ReturnType<typeof setTimeout> | undefined;

    const clearTimers = () => {
      clearTimeout(quietTimer);
      clearTimeout(maxWaitTimer);
    };

    const flushInitialLogs = () => {
      clearTimers();
      bufferingInitialLogs = false;
      if (!Chunk.isEmpty(initialLogs)) {
        setLogs(initialLogs);
        initialLogs = Chunk.empty();
      }
    };

    eventSource.addEventListener("open", () => {
      setIsConnected(true);
    });

    eventSource.addEventListener("logs", (event) => {
      const log: unknown = event.data;
      if (typeof log !== "string") {
        return;
      }

      if (bufferingInitialLogs) {
        initialLogs = Chunk.takeRight(
          Chunk.append(initialLogs, log),
          MAX_LOG_ENTRIES,
        );

        // Only the quiet timer resets, so busy streams still finish buffering.
        clearTimeout(quietTimer);
        quietTimer = setTimeout(flushInitialLogs, INITIAL_LOG_QUIET_MS);
        maxWaitTimer ??= setTimeout(flushInitialLogs, INITIAL_LOG_MAX_WAIT_MS);
        return;
      }

      setLogs((currentLogs) => {
        return Chunk.takeRight(Chunk.append(currentLogs, log), MAX_LOG_ENTRIES);
      });
    });

    eventSource.addEventListener("error", (error) => {
      console.error("SSE error:", error);
      flushInitialLogs();
      setIsConnected(false);
      eventSource.close();
    });

    return () => {
      clearTimers();
      eventSource.close();
    };
  }, [container]);

  // Follow content changes before paint, before their scroll events can pause it.
  useLayoutEffect(() => {
    if (scrollRef.current && followLogsRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  });

  const handleScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
      // Show button if we are more than 100px from the bottom
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
      followLogsRef.current = isAtBottom;
      setShowScrollButton(!isAtBottom);
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      followLogsRef.current = true;
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      setShowScrollButton(false);
    }
  }, []);

  const logContent = useMemo(() => Chunk.join(logs, "\n"), [logs]);
  const lineCount = logs.length;
  const serviceLabel = getDockerContainerLabel(container);

  const copyToClipboard = useCallback(async () => {
    try {
      await copyText(logContent);
      toast.success("Logs copied to clipboard");
    } catch (err) {
      console.error("Failed to copy logs: ", err);
      toast.error("Failed to copy logs");
    }
  }, [logContent]);

  return (
    <Card className="relative flex h-[min(42rem,calc(100dvh-21rem))] min-h-[28rem] flex-col gap-0 py-0 overflow-hidden border-sidebar-border/80 bg-card/[0.96] shadow-[0_24px_80px_-60px_rgba(0,0,0,0.9)]">
      <CardHeader className="pt-6 shrink-0 border-b border-sidebar-border/80 bg-background/25">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary">
              <TerminalSquare className="size-5" />
            </div>
            <div>
              <CardTitle className="font-heading text-lg text-foreground">
                {serviceLabel}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Follow runtime output for this service in real time.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={cn(
                "border-sidebar-border/80 bg-background/40 text-[11px]",
                isConnected ? "text-emerald-500" : "text-destructive",
              )}
            >
              <div
                className={cn(
                  "mr-1.5 h-1.5 w-1.5 rounded-full",
                  isConnected
                    ? "bg-emerald-500 animate-pulse"
                    : "bg-destructive",
                )}
              />
              {isConnected ? "Connected" : "Disconnected"}
            </Badge>
            <Badge
              variant="outline"
              className="border-sidebar-border/80 bg-background/40 text-[11px]"
            >
              {lineCount} lines
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={copyToClipboard}
              className="gap-1.5"
              title="Copy logs"
            >
              <Copy className="h-3.5 w-3.5" />
              <span className="text-xs">Copy logs</span>
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="relative flex-1 overflow-hidden p-0">
        <Textarea
          ref={scrollRef}
          readOnly
          onScroll={handleScroll}
          className="h-full w-full resize-none border-none bg-[#171312] px-5 py-4 font-mono text-xs leading-6 text-[#f0d7cf] focus-visible:ring-0"
          value={
            logs.length === 0
              ? isConnected
                ? "Waiting for runtime output..."
                : "Disconnected from log stream. Reopen the page if the stream does not recover."
              : logContent
          }
        />
        {showScrollButton && (
          <Button
            variant="secondary"
            size="sm"
            onClick={scrollToBottom}
            className="absolute bottom-4 right-6 gap-2 rounded-full border border-sidebar-border/80 bg-background/90 shadow-lg"
          >
            <ArrowDown className="size-4" />
            Jump to bottom
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
