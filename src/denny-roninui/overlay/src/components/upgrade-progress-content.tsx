import { useQuery } from "@tanstack/react-query";
import { Schema } from "effect";
import { copyText } from "@/lib/copy-text";

import { ArrowDown } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

const STATUS_ENDPOINT = "/api/upgrade-progress/status";
const LOGS_ENDPOINT = "/api/upgrade-progress/logs";
const LOGS_RECONNECT_DELAY_MS = 3000;

export function UpgradeProgressContent() {
  const logsTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const logsEventSourceRef = useRef<EventSource | null>(null);
  const logsReconnectTimeoutRef = useRef<number | null>(null);
  const resetLogsOnReconnectRef = useRef(false);
  const [showLogs, setShowLogs] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const status = useQuery({
    queryKey: ["progress-status", "upgrade"],
    queryFn: async () => {
      const response = await fetch(STATUS_ENDPOINT, { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to check progress");
      return Schema.decodeUnknownSync(
        Schema.Struct({ inProgress: Schema.Boolean }),
      )(await response.json());
    },
    refetchInterval: (query) =>
      query.state.data?.inProgress === false ? false : 3000,
  });

  useEffect(() => {
    if (status.data?.inProgress === false) {
      window.location.replace("/overview");
    }
  }, [status.data?.inProgress]);

  useEffect(() => {
    if (!showLogs) {
      return;
    }

    let isActive = true;

    const clearReconnectTimeout = () => {
      if (logsReconnectTimeoutRef.current === null) {
        return;
      }

      window.clearTimeout(logsReconnectTimeoutRef.current);
      logsReconnectTimeoutRef.current = null;
    };

    const connect = () => {
      if (!isActive) {
        return;
      }

      const source = new EventSource(LOGS_ENDPOINT);
      logsEventSourceRef.current = source;

      source.addEventListener("open", () => {
        if (!isActive || logsEventSourceRef.current !== source) {
          return;
        }

        clearReconnectTimeout();

        if (resetLogsOnReconnectRef.current) {
          setLogs([]);
          resetLogsOnReconnectRef.current = false;
        }
      });

      source.addEventListener("logs", (event) => {
        if (!isActive || logsEventSourceRef.current !== source) {
          return;
        }

        const message: unknown =
          event instanceof MessageEvent ? event.data : "";

        if (typeof message !== "string") {
          return;
        }

        setLogs((current) => [...current, message]);
      });

      source.addEventListener("error", () => {
        if (!isActive || logsEventSourceRef.current !== source) {
          return;
        }

        resetLogsOnReconnectRef.current = true;
        source.close();
        logsEventSourceRef.current = null;
        clearReconnectTimeout();
        logsReconnectTimeoutRef.current = window.setTimeout(
          connect,
          LOGS_RECONNECT_DELAY_MS,
        );
      });
    };

    connect();

    return () => {
      isActive = false;
      clearReconnectTimeout();
      logsEventSourceRef.current?.close();
      logsEventSourceRef.current = null;
      resetLogsOnReconnectRef.current = false;
    };
  }, [showLogs]);

  const renderedLogs = useMemo(() => logs.join("\n"), [logs]);

  const handleLogsScroll = useCallback(() => {
    if (!logsTextareaRef.current) {
      return;
    }

    const { scrollTop, scrollHeight, clientHeight } = logsTextareaRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
    setShowScrollButton(!isAtBottom);
  }, []);

  const scrollLogsToBottom = useCallback(() => {
    if (!logsTextareaRef.current) {
      return;
    }

    logsTextareaRef.current.scrollTop = logsTextareaRef.current.scrollHeight;
    setShowScrollButton(false);
  }, []);

  useEffect(() => {
    if (!showLogs || showScrollButton || logs.length === 0) {
      return;
    }

    const textarea = logsTextareaRef.current;

    if (!textarea) {
      return;
    }

    textarea.scrollTop = textarea.scrollHeight;
  }, [logs.length, showLogs, showScrollButton]);

  const handleLogsOpenChange = useCallback((open: boolean) => {
    setShowLogs(open);
    if (!open) {
      setShowScrollButton(false);
    }
  }, []);

  const handleCopyLogs = useCallback(async () => {
    try {
      await copyText(renderedLogs);
      toast.success("Logs copied to clipboard");
    } catch (error) {
      console.error("Failed to copy logs:", error);
      toast.error("Failed to copy logs");
    }
  }, [renderedLogs]);

  return (
    <div className="w-full max-w-4xl rounded-3xl border border-border/60 bg-card/85 p-8 text-card-foreground shadow-2xl backdrop-blur-md md:p-12">
      <div className="flex flex-col items-center text-center">
        <Spinner className="mb-8 size-20 text-primary" />
        <h2 className="font-heading text-3xl text-balance text-white md:text-4xl">
          RoninDojo is being upgraded
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
          We are applying the latest RoninDojo update and finalizing services.
          This can take a few minutes. Keep this page open and you will be
          redirected to your dashboard as soon as the upgrade is complete.
        </p>
      </div>

      <Dialog open={showLogs} onOpenChange={handleLogsOpenChange}>
        <DialogTrigger
          render={<Button type="button" variant="secondary" className="mt-8" />}
        >
          Show upgrade logs
        </DialogTrigger>
        <DialogContent className="border-border/60 bg-card/95 text-left shadow-2xl sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Live upgrade output</DialogTitle>
            <DialogDescription>
              Follow the current RoninDojo upgrade progress in real time.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCopyLogs}
              disabled={!renderedLogs}
            >
              Copy logs
            </Button>
          </div>
          <Textarea
            ref={logsTextareaRef}
            readOnly
            onScroll={handleLogsScroll}
            value={renderedLogs || "Waiting for upgrade logs..."}
            className="h-112 w-full resize-none overflow-auto border-border/60 bg-background/80 font-mono text-xs leading-5 text-muted-foreground shadow-inner focus-visible:ring-0"
          />
          {showScrollButton ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={scrollLogsToBottom}
              className="absolute bottom-8 right-8 flex items-center gap-2 rounded-full opacity-50 transition-opacity hover:opacity-100"
            >
              <ArrowDown className="size-4" />
              Jump to bottom
            </Button>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
