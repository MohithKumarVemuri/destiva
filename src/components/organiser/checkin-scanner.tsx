"use client";

import jsQR from "jsqr";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  ImageUp,
  Loader2,
  QrCode,
  Search,
  TicketCheck,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { OrganiserCheckInDashboardDto } from "@/server/modules/bookings/service";

interface ScanResultState {
  ok: boolean;
  outcome: string;
  message: string;
  checkedInAt: string | null;
  ticket: {
    ticketRef: string;
    seatIndex: number;
    holderName: string;
    bookingRef: string;
    quantity: number;
  } | null;
}

interface CheckInScannerProps {
  eventId: string;
  initialDashboard: OrganiserCheckInDashboardDto;
}

export function CheckInScanner({
  eventId,
  initialDashboard,
}: CheckInScannerProps) {
  const [dashboard, setDashboard] = useState(initialDashboard);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [scanResult, setScanResult] = useState<ScanResultState | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ value: string; ts: number }>({
    value: "",
    ts: 0,
  });

  const refreshDashboard = useCallback(
    async (q = searchQuery) => {
      try {
        const res = await fetch(
          `/api/organiser/events/${eventId}/checkin?q=${encodeURIComponent(q)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as OrganiserCheckInDashboardDto;
        setDashboard(data);
      } catch {
        // Keep current state on background refresh error
      }
    },
    [eventId, searchQuery],
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const submitCheckIn = useCallback(
    async (payload: {
      token?: string;
      ticketRef?: string;
      method: "qr" | "manual";
    }) => {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/organiser/events/${eventId}/checkin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          outcome?: string;
          message?: string;
          error?: string;
          code?: string;
          checkedInAt?: string | null;
          ticket?: ScanResultState["ticket"];
          stats?: OrganiserCheckInDashboardDto["stats"];
        };

        setScanResult({
          ok: Boolean(res.ok && data.ok),
          outcome: data.outcome ?? data.code ?? (res.ok ? "checked_in" : "error"),
          message:
            data.message ||
            data.error ||
            (res.ok ? "Attendee checked in." : "Ticket verification failed."),
          checkedInAt: data.checkedInAt ?? null,
          ticket: data.ticket ?? null,
        });

        if (data.stats) {
          setDashboard((prev) => ({ ...prev, stats: data.stats! }));
        }
        await refreshDashboard();
      } catch {
        setScanResult({
          ok: false,
          outcome: "network_error",
          message: "Network error while validating ticket with server.",
          checkedInAt: null,
          ticket: null,
        });
      } finally {
        setSubmitting(false);
      }
    },
    [eventId, refreshDashboard],
  );

  async function startCamera() {
    setCameraError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        "Camera scanning is unavailable in this browser. Use QR image upload or manual ticket lookup below.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        await videoEl.play();
      }

      const tick = () => {
        const v = videoRef.current;
        const c = canvasRef.current;
        if (!v || !c || !streamRef.current) return;

        if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, c.width, c.height);
            const imgData = ctx.getImageData(0, 0, c.width, c.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height);
            if (decoded?.data) {
              const now = Date.now();
              const isRepeat =
                lastScannedRef.current.value === decoded.data &&
                now - lastScannedRef.current.ts < 3500;
              if (!isRepeat) {
                lastScannedRef.current = { value: decoded.data, ts: now };
                void submitCheckIn({ token: decoded.data, method: "qr" });
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      stopCamera();
      const name = err instanceof Error ? err.name : "";
      setCameraError(
        name === "NotAllowedError"
          ? "Camera permission denied. Grant camera access or use QR image / manual ticket reference lookup."
          : "Could not access device camera. Use QR image upload or manual reference lookup.",
      );
    }
  }

  async function handleQrImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);

    const imgUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Invalid image"));
        img.src = imgUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(data.data, data.width, data.height);
      if (!decoded?.data) {
        setScanResult({
          ok: false,
          outcome: "invalid",
          message: "No readable QR code detected in the uploaded image.",
          checkedInAt: null,
          ticket: null,
        });
        return;
      }
      await submitCheckIn({ token: decoded.data, method: "qr" });
    } catch {
      setScanResult({
        ok: false,
        outcome: "invalid",
        message: "Could not decode QR image file.",
        checkedInAt: null,
        ticket: null,
      });
    } finally {
      URL.revokeObjectURL(imgUrl);
      e.target.value = "";
    }
  }

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const raw = manualInput.trim();
    if (!raw || submitting) return;

    if (raw.startsWith("DSTV1.")) {
      await submitCheckIn({ token: raw, method: "manual" });
    } else {
      await submitCheckIn({ ticketRef: raw.toUpperCase(), method: "manual" });
    }
    setManualInput("");
  }

  async function handleCancelParticipantBooking(bookingId: string, bookingRef: string) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cancelled by organiser operations" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setScanResult({
        ok: res.ok,
        outcome: res.ok ? "booking_cancelled" : "error",
        message: res.ok
          ? `Booking ${bookingRef} cancelled and pass voided.`
          : data.error || "Could not cancel booking.",
        checkedInAt: null,
        ticket: null,
      });
      await refreshDashboard();
    } finally {
      setSubmitting(false);
    }
  }

  function exportAttendeesCsv() {
    const header = [
      "Ticket Ref",
      "Booking Ref",
      "Attendee Name",
      "Seat",
      "Ticket Status",
      "Booking Status",
      "Checked In At",
    ];
    const lines = [
      header.join(","),
      ...dashboard.attendees.map((a) =>
        [
          a.ticketRef,
          a.bookingRef,
          `"${a.holderName.replace(/"/g, '""')}"`,
          `${a.seatIndex}/${a.quantity}`,
          a.status,
          a.bookingStatus,
          a.checkedInAt ? new Date(a.checkedInAt).toISOString() : "",
        ].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${dashboard.event.slug}-participants.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleAttendeeSearch(e: FormEvent) {
    e.preventDefault();
    await refreshDashboard(searchQuery);
  }

  return (
    <div className="space-y-6">
      {/* Midnight Scanner Header */}
      <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 text-[#F5F2EB] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
              Organiser Check-in Console
            </p>
            <h1 className="font-display text-2xl font-bold text-[#F5F2EB]">
              {dashboard.event.title}
            </h1>
            <p className="text-xs text-[var(--text-on-dark-muted)]">
              {dashboard.event.venueName}
            </p>
          </div>
          <Link
            href="/organiser"
            className="rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-4 py-2 text-xs font-semibold text-[#F5F2EB] hover:border-[var(--accent-lime)]"
          >
            Back to dashboard
          </Link>
        </div>

        {/* Live Attendance Stats */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-dark)] bg-[#171E25] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-on-dark-muted)]">
              Checked in
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[var(--accent-lime)] tabular-nums">
              {dashboard.stats.checkedInCount}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-dark)] bg-[#171E25] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-on-dark-muted)]">
              Pending arrival
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#F5F2EB] tabular-nums">
              {dashboard.stats.remainingToCheckIn}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-dark)] bg-[#171E25] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-on-dark-muted)]">
              Total active passes
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[#F5F2EB] tabular-nums">
              {dashboard.stats.totalIssued}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-dark)] bg-[#171E25] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-on-dark-muted)]">
              Cancelled passes
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[var(--accent-coral)] tabular-nums">
              {dashboard.stats.cancelledCount}
            </p>
          </div>
        </div>
      </div>

      {/* Verification Result Alert */}
      {scanResult ? (
        <div
          role="status"
          className={`rounded-2xl border p-5 ${
            scanResult.ok
              ? "border-[#153D32]/35 bg-[#E5EFE8] text-[#153D32]"
              : "border-[#ECC4B9] bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
          }`}
        >
          <div className="flex items-start gap-3">
            {scanResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            ) : scanResult.outcome === "already_checked_in" ? (
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            )}

            <div className="space-y-1">
              <p className="font-mono-tech text-xs font-bold uppercase tracking-[0.08em]">
                {scanResult.ok
                  ? "Entry Confirmed"
                  : `Rejected · ${scanResult.outcome.replace(/_/g, " ")}`}
              </p>
              <p className="text-sm font-bold">{scanResult.message}</p>

              {scanResult.ticket ? (
                <p className="font-mono-tech text-xs">
                  Attendee: {scanResult.ticket.holderName} · Pass{" "}
                  {scanResult.ticket.ticketRef} · Booking{" "}
                  {scanResult.ticket.bookingRef}
                </p>
              ) : null}

              {scanResult.checkedInAt ? (
                <p className="font-mono-tech text-xs">
                  Timestamp:{" "}
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "medium",
                    timeZone: "Asia/Kolkata",
                  }).format(new Date(scanResult.checkedInAt))}{" "}
                  IST
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Camera + Manual Scanner */}
        <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
              <QrCode className="h-4 w-4 text-[var(--accent-coral)]" aria-hidden="true" />
              QR Check-in Scanner
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#101317] px-4 py-1.5 text-xs font-bold text-[var(--accent-lime)] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Start Check-in Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--status-danger-fg)]"
                >
                  <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Stop Camera
                </button>
              )}

              <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]">
                <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
                Scan QR Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrImageUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {cameraError ? (
            <div
              role="alert"
              className="rounded-xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger-fg)]"
            >
              {cameraError}
            </div>
          ) : null}

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[var(--border-dark)] bg-[#101317]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`}
            />
            <canvas ref={canvasRef} className="hidden" />
            {!cameraActive ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-[#CBD3DA]">
                <QrCode className="h-10 w-10 text-[var(--accent-lime)]" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-[#F5F2EB]">
                  Ready to verify passes
                </p>
                <p className="mt-1 max-w-xs text-xs text-[var(--text-on-dark-muted)]">
                  Tap Start Check-in Camera, upload a pass QR image, or enter a
                  ticket reference manually.
                </p>
              </div>
            ) : null}
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-2 pt-1">
            <label
              htmlFor="manual-ticket-lookup"
              className="block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Manual ticket reference or opaque token
            </label>
            <div className="flex gap-2">
              <input
                id="manual-ticket-lookup"
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="DST-TK-XXXXXXXX"
                className="font-mono-tech min-h-[42px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="submit"
                disabled={submitting || !manualInput.trim()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#101317] px-4 text-xs font-bold text-[#F5F2EB] hover:bg-[var(--accent-coral)] hover:text-[#101317] disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <TicketCheck className="h-4 w-4" aria-hidden="true" />
                )}
                Verify
              </button>
            </div>
          </form>
        </section>

        {/* Searchable Attendee List & History */}
        <section className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
                <Users className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Attendee Passes &amp; Participant Roster
              </h2>

              {dashboard.attendees.length > 0 ? (
                <button
                  type="button"
                  onClick={exportAttendeesCsv}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  Export CSV
                </button>
              ) : null}
            </div>

            <form onSubmit={handleAttendeeSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search attendee name, ticket ref, or booking ref..."
                  className="min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pr-3 pl-9 text-xs text-[var(--text-primary)]"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
              >
                Search
              </button>
            </form>

            {dashboard.attendees.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                No matching passes found.
              </p>
            ) : (
              <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {dashboard.attendees.map((att) => (
                  <li
                    key={att.ticketId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[var(--text-primary)]">
                        {att.holderName}{" "}
                        <span className="font-normal text-[var(--text-muted)]">
                          (Pass {att.seatIndex}/{att.quantity})
                        </span>
                      </p>
                      <p className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                        {att.ticketRef} · {att.bookingRef}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono-tech rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          att.status === "checked_in"
                            ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                            : att.status === "cancelled"
                              ? "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                              : "bg-[#101317] text-[var(--accent-lime)]"
                        }`}
                      >
                        {att.status.replace("_", " ")}
                      </span>

                      {att.status === "issued" ? (
                        <>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              void submitCheckIn({
                                ticketRef: att.ticketRef,
                                method: "manual",
                              })
                            }
                            className="rounded-full bg-[var(--accent-coral)] px-3 py-1 text-[11px] font-bold text-[#101317] hover:bg-[var(--accent-coral-hover)] disabled:opacity-50"
                          >
                            Check in
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              void handleCancelParticipantBooking(
                                att.bookingId,
                                att.bookingRef,
                              )
                            }
                            className="rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--status-danger-fg)] hover:opacity-90 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
              Check-in History
            </h3>
            {dashboard.history.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No scan attempts recorded yet.
              </p>
            ) : (
              <ul className="max-h-52 space-y-1.5 overflow-y-auto text-xs">
                {dashboard.history.map((h) => (
                  <li
                    key={h.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span
                        className={`font-mono-tech font-bold uppercase ${
                          h.outcome === "checked_in"
                            ? "text-[#153D32]"
                            : "text-[var(--status-danger-fg)]"
                        }`}
                      >
                        {h.outcome.replace(/_/g, " ")}
                      </span>
                      {h.detail ? (
                        <p className="truncate text-[11px] text-[var(--text-secondary)]">
                          {h.detail}
                        </p>
                      ) : null}
                    </div>
                    <span className="font-mono-tech shrink-0 text-[10px] text-[var(--text-muted)]">
                      {new Intl.DateTimeFormat("en-IN", {
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      }).format(new Date(h.scannedAt))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
