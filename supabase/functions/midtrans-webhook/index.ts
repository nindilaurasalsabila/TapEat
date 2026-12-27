
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

// ==========================================
// SIGNATURE VERIFICATION
// Menggunakan Signature Secret Key Midtrans.
// ==========================================

async function createSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  signatureSecretKey: string,
): Promise<string> {
  const raw = `${orderId}${statusCode}${grossAmount}${signatureSecretKey}`;

  const hash = await crypto.subtle.digest(
    "SHA-512",
    new TextEncoder().encode(raw),
  );

  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// ==========================================
// TYPE DATA MIDTRANS
// ==========================================

type MidtransNotification = {
  order_id?: string;
  status_code?: string;
  gross_amount?: string | number;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
};

type MidtransTransaction = {
  order_id?: string;
  transaction_id?: string;
  transaction_status?: string;
  fraud_status?: string;
  gross_amount?: string | number;
};

export default {
  fetch: withSupabase({ auth: "none" }, async (req, ctx) => {
    // ==========================================
    // 1. VALIDASI METHOD
    // ==========================================

    if (req.method !== "POST") {
      return json({
        error: "Method not allowed.",
      }, 405);
    }

    try {
      // ==========================================
      // 2. BACA BODY NOTIFIKASI
      // ==========================================

      let notification: MidtransNotification;

      try {
        notification = await req.json();
      } catch {
        return json({
          error: "Format notifikasi tidak valid.",
        }, 400);
      }

      const orderId = String(notification.order_id ?? "");
      const statusCode = String(notification.status_code ?? "");
      const grossAmount = String(notification.gross_amount ?? "");
      const signatureKey = String(notification.signature_key ?? "");

      // ==========================================
      // 3. HANDLE TEST NOTIFICATION MIDTRANS
      // ==========================================

      /*
       * Midtrans menggunakan Order ID khusus untuk
       * menguji Notification URL:
       *
       * payment_notif_test_...
       *
       * Ini bukan pesanan TapEat yang sesungguhnya.
       * Tidak perlu mencari transaksi di database.
       * Tidak perlu mengubah status pesanan.
       *
       * Respons HTTP 200 menandakan endpoint dapat
       * menerima test notification.
       */

      if (orderId.startsWith("payment_notif_test_")) {
        console.log(
          "Midtrans test notification received:",
          orderId,
        );

        return json({
          success: true,
          message: "Midtrans test notification received.",
        }, 200);
      }

      // ==========================================
      // 4. VALIDASI NOTIFIKASI ASLI
      // ==========================================

      if (
        !orderId ||
        !statusCode ||
        !grossAmount ||
        !signatureKey
      ) {
        return json({
          error: "Data notifikasi belum lengkap.",
        }, 400);
      }

      // ==========================================
      // 5. AMBIL SECRET DARI SUPABASE
      // ==========================================

      const serverKey = Deno.env.get("MIDTRANS_SERVER_KEY");

      const signatureSecretKey =
        Deno.env.get("MIDTRANS_SIGNATURE_SECRET_KEY") ??
        Deno.env.get("Signature Secret Key");

      if (!serverKey) {
        console.error("MIDTRANS_SERVER_KEY belum tersedia.");

        return json({
          error: "Server Key belum dikonfigurasi.",
        }, 500);
      }

      if (!signatureSecretKey) {
        console.error("Signature Secret Key belum tersedia.");

        return json({
          error: "Signature Secret Key belum dikonfigurasi.",
        }, 500);
      }

      // ==========================================
      // 6. VERIFIKASI SIGNATURE
      // ==========================================

      const expectedSignature = await createSignature(
        orderId,
        statusCode,
        grossAmount,
        signatureSecretKey,
      );

      if (
        signatureKey.toLowerCase() !==
        expectedSignature.toLowerCase()
      ) {
        console.error("Signature Midtrans tidak valid:", orderId);

        return json({
          error: "Signature tidak valid.",
        }, 401);
      }

      // ==========================================
      // 7. PILIH ENVIRONMENT MIDTRANS
      // ==========================================

      const isProduction =
        Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true";

      const statusBaseUrl = isProduction
        ? "https://api.midtrans.com/v2"
        : "https://api.sandbox.midtrans.com/v2";

      const statusUrl =
        `${statusBaseUrl}/${encodeURIComponent(orderId)}/status`;

      // ==========================================
      // 8. VERIFIKASI STATUS LANGSUNG KE MIDTRANS
      // ==========================================

      const statusResponse = await fetch(statusUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${btoa(`${serverKey}:`)}`,
        },
      });

      const statusText = await statusResponse.text();

      let transaction: MidtransTransaction;

      try {
        transaction = JSON.parse(statusText);
      } catch {
        console.error("Respons Midtrans bukan JSON:", orderId);

        return json({
          error: "Respons status transaksi tidak valid.",
        }, 502);
      }

      if (!statusResponse.ok) {
        console.error("Midtrans status API error:", {
          orderId,
          status: statusResponse.status,
        });

        return json({
          error: "Gagal memeriksa status transaksi Midtrans.",
        }, 502);
      }

      // ==========================================
      // 9. VALIDASI ORDER ID DAN NOMINAL
      // ==========================================

      if (String(transaction.order_id ?? "") !== orderId) {
        return json({
          error: "Order ID transaksi tidak cocok.",
        }, 400);
      }

      const notificationAmount = Number(grossAmount);
      const transactionAmount = Number(transaction.gross_amount);

      if (
        !Number.isFinite(notificationAmount) ||
        !Number.isFinite(transactionAmount) ||
        notificationAmount !== transactionAmount
      ) {
        return json({
          error: "Nominal transaksi Midtrans tidak cocok.",
        }, 400);
      }

      // ==========================================
      // 10. CARI PESANAN DI DATABASE TAPEAT
      // ==========================================

      const { data: order, error: findError } =
        await ctx.supabaseAdmin
          .from("tapeat_orders")
          .select(
            "id, total_amount, payment_status, order_status",
          )
          .eq("midtrans_order_id", orderId)
          .maybeSingle();

      if (findError) {
        console.error("Find order error:", findError);

        return json({
          error: "Gagal mencari pesanan TapEat.",
        }, 500);
      }

      if (!order) {
        console.error("Pesanan tidak ditemukan:", orderId);

        return json({
          error: "Pesanan TapEat tidak ditemukan.",
        }, 404);
      }

      // Memastikan nominal sama dengan pesanan TapEat.
      if (
        Number(order.total_amount) !== notificationAmount
      ) {
        return json({
          error: "Nominal tidak cocok dengan pesanan TapEat.",
        }, 400);
      }

      // ==========================================
      // 11. TENTUKAN STATUS PEMBAYARAN
      // ==========================================

      const transactionStatus = String(
        transaction.transaction_status ?? "",
      ).toLowerCase();

      const fraudStatus = String(
        transaction.fraud_status ??
          notification.fraud_status ??
          "",
      ).toLowerCase();

      let paymentStatus = "pending";
      let orderStatus = "awaiting_payment";

      /*
       * Pembayaran berhasil apabila:
       * - Notification status_code = 200
       * - Transaction status = settlement / capture
       * - Fraud status = accept
       */

      if (
        statusCode === "200" &&
        fraudStatus === "accept" &&
        ["settlement", "capture"].includes(transactionStatus)
      ) {
        paymentStatus = "paid";
        orderStatus = "processing";
      } else if (
        ["expire", "cancel", "deny", "failure"].includes(
          transactionStatus,
        ) ||
        fraudStatus === "deny"
      ) {
        paymentStatus = "failed";
        orderStatus = "payment_failed";
      }

      // ==========================================
      // 12. CEGAH STATUS LUNAS BERUBAH KEMBALI
      // ==========================================

      if (
        String(order.payment_status).toLowerCase() === "paid" &&
        paymentStatus !== "paid"
      ) {
        return json({
          success: true,
          order_id: order.id,
          payment_status: "paid",
          message: "Pesanan sudah dibayar sebelumnya.",
        }, 200);
      }

      // ==========================================
      // 13. UPDATE STATUS PESANAN DI SUPABASE
      // ==========================================

      const { error: updateError } =
        await ctx.supabaseAdmin
          .from("tapeat_orders")
          .update({
            payment_status: paymentStatus,
            order_status: orderStatus,
            midtrans_transaction_id:
              transaction.transaction_id ?? null,
            midtrans_transaction_status: transactionStatus,
          })
          .eq("id", order.id);

      if (updateError) {
        console.error("Update order status failed:", updateError);

        return json({
          error: "Gagal memperbarui status pembayaran.",
        }, 500);
      }

      // ==========================================
      // 14. LOG DAN RESPONS BERHASIL
      // ==========================================

      console.log("Midtrans notification processed:", {
        orderId,
        transactionStatus,
        paymentStatus,
      });

      return json({
        success: true,
        order_id: order.id,
        payment_status: paymentStatus,
        order_status: orderStatus,
        transaction_status: transactionStatus,
      }, 200);
    } catch (error) {
      console.error("Midtrans webhook error:", error);

      return json({
        error: "Terjadi kesalahan saat memproses notifikasi.",
        detail:
          error instanceof Error
            ? error.message
            : "Unknown error",
      }, 500);
    }
  }),
};
