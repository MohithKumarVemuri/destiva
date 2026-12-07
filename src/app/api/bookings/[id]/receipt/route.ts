import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { handleApiError } from "@/server/modules/http/security";
import { getBookingReceiptDto } from "@/server/modules/payments/ledger";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const session = assertAuthenticated(await getCurrentSession());
    const { id } = await context.params;
    const db = await getDb();
    await ensureSeeded(db);

    const receipt = await getBookingReceiptDto(db, {
      actorUserId: session.user.userId,
      isAdmin: session.user.roles.includes("admin"),
      bookingId: id,
    });

    if (!receipt) {
      return NextResponse.json(
        { error: "Receipt not found or access denied." },
        { status: 404 },
      );
    }

    const format = request.nextUrl.searchParams.get("format");
    if (format !== "html") {
      return NextResponse.json({ receipt }, { status: 200 });
    }

    const issuedDate = receipt.issuedAt.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>DESTIVA Receipt ${escapeHtml(receipt.receiptNumber)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #101317; background: #f5f2eb; padding: 32px; }
    .card { max-width: 680px; margin: 0 auto; background: #fff; border: 1px solid #d7d2c8; border-radius: 16px; padding: 28px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e5e1d8; padding-bottom: 16px; }
    .badge { font-family: monospace; font-size: 11px; padding: 4px 10px; border-radius: 999px; background: #101317; color: #c9f36a; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 13px; }
    th, td { padding: 8px 0; border-bottom: 1px solid #efeae1; text-align: left; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }
    .total { font-weight: 700; font-size: 15px; border-top: 2px solid #101317; }
    @media print { body { background: #fff; padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div>
        <div style="font-weight:800;letter-spacing:0.08em;font-size:13px;">DESTIVA · PAYMENT RECEIPT</div>
        <h1 style="margin:6px 0 4px;font-size:20px;">${escapeHtml(receipt.eventTitle)}</h1>
        <div style="font-size:12px;color:#55606d;">Organiser: ${escapeHtml(receipt.organizerName)} · ${escapeHtml(receipt.venueName)}</div>
      </div>
      <span class="badge">${escapeHtml(receipt.paymentStatus.replace(/_/g, " "))}</span>
    </div>
    <p style="font-size:12px;color:#55606d;margin-top:14px;">
      Receipt: <strong>${escapeHtml(receipt.receiptNumber)}</strong> · Booking Ref: <strong>${escapeHtml(receipt.bookingRef)}</strong><br/>
      Attendee: ${escapeHtml(receipt.attendeeName)} (${escapeHtml(receipt.attendeeEmail)})<br/>
      Issued: ${escapeHtml(issuedDate)} IST
      ${receipt.transaction?.gatewayPaymentId ? `<br/>Gateway Payment ID: ${escapeHtml(receipt.transaction.gatewayPaymentId)}` : ""}
    </p>
    <table>
      <tbody>
        <tr><td>${receipt.quantity} x Pass (₹${receipt.unitPriceInr})</td><td class="num">₹${receipt.baseAmountInr}</td></tr>
        <tr><td>Platform fee</td><td class="num">₹${receipt.platformFeeInr}</td></tr>
        <tr><td>Tax on fee</td><td class="num">₹${receipt.taxInr}</td></tr>
        ${receipt.discountInr > 0 ? `<tr><td>Discount</td><td class="num">-₹${receipt.discountInr}</td></tr>` : ""}
        <tr class="total"><td>Total Paid (INR)</td><td class="num">₹${receipt.totalAmountInr}</td></tr>
      </tbody>
    </table>
    <p class="no-print" style="margin-top:20px;font-size:12px;color:#55606d;">
      <button onclick="window.print()" style="padding:8px 16px;border-radius:999px;border:0;background:#101317;color:#c9f36a;font-weight:700;cursor:pointer;">Print / Save PDF</button>
    </p>
  </div>
</body>
</html>`;

    return new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
