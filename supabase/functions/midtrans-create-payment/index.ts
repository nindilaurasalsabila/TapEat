
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

type PaymentMethod = "qris" | "bank_transfer";
type Bank = "bca" | "bni" | "bri" | "mandiri";

type RequestItem = {
  id: string | number;
  quantity: number;
};

type NormalizedItem = {
  id: number;
  quantity: number;
};

type OrderItem = {
  menu_id: number;
  menu_name: string;
  menu_emoji: string;
  unit_price: number;
  quantity: number;
  line_total: number;
};

type MidtransAction = {
  name?: string;
  method?: string;
  url?: string;
};

type MidtransChargeResponse = {
  status_code?: string;
  status_message?: string;
  transaction_id?: string;
  order_id?: string;
  transaction_status?: string;
  transaction_time?: string;
  payment_type?: string;
  expiry_time?: string;
  actions?: MidtransAction[];
  va_numbers?: {
    bank?: string;
    va_number?: string;
  }[];
  permata_va_number?: string;
  bill_key?: string;
  biller_code?: string;
};

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

function makeOrderCode() {
  return `TE${Date.now()}${crypto.randomUUID()
    .slice(0, 8)
    .toUpperCase()}`;
}

function getExpiry(value?: string): string | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return json({ error: "Method not allowed." }, 405);
    }

    let createdOrderId: string | number | null = null;

    try {
      // ==========================================
      // 1. VALIDASI LOGIN DAN DATA CHECKOUT
      // ==========================================

      const userId = ctx.userClaims?.id;

      if (!userId) {
        return json({
          error: "Pengguna belum login.",
        }, 401);
      }

      const body = await req.json();

      const customerName = String(body.customer_name ?? "").trim();
      const customerPhone = String(body.customer_phone ?? "").trim();
      const tableNumber = String(body.table_number ?? "").trim();

      const paymentMethod = body.payment_method as PaymentMethod;
      const bank = body.bank as Bank | undefined;
      const items = body.items as RequestItem[];

      if (
        customerName.length < 2 ||
        !tableNumber ||
        !Array.isArray(items)
      ) {
        return json({
          error: "Data checkout belum lengkap.",
        }, 400);
      }

      if (items.length < 1 || items.length > 50) {
        return json({
          error: "Jumlah item tidak valid.",
        }, 400);
      }

      if (
        paymentMethod !== "qris" &&
        paymentMethod !== "bank_transfer"
      ) {
        return json({
          error: "Metode pembayaran tidak valid.",
        }, 400);
      }

      if (
        paymentMethod === "bank_transfer" &&
        !["bca", "bni", "bri", "mandiri"].includes(bank ?? "")
      ) {
        return json({
          error: "Bank Virtual Account tidak valid.",
        }, 400);
      }

      // ==========================================
      // 2. VALIDASI ID MENU DAN JUMLAH
      // ==========================================

      const normalizedItems: NormalizedItem[] = items.map((item) => ({
        id: Number(item.id),
        quantity: Number(item.quantity),
      }));

      if (
        normalizedItems.some(
          (item) =>
            !Number.isSafeInteger(item.id) ||
            item.id < 1 ||
            !Number.isInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 99,
        )
      ) {
        return json({
          error: "ID menu atau jumlah pesanan tidak valid.",
        }, 400);
      }

      const uniqueIds = [
        ...new Set(normalizedItems.map((item) => item.id)),
      ];

      // ==========================================
      // 3. AMBIL MENU DARI DATABASE SUPABASE
      // ==========================================

      const { data: menus, error: menuError } =
        await ctx.supabaseAdmin
          .from("tapeat_menu_items")
          .select("id, name, price, emoji, is_available")
          .in("id", uniqueIds);

      if (menuError) {
        console.error("Menu database error:", menuError);

        return json({
          error: "Gagal memeriksa menu dari database.",
          detail: menuError.message,
        }, 500);
      }

      if (!menus || menus.length !== uniqueIds.length) {
        const foundIds = new Set(
          (menus ?? []).map((menu) => Number(menu.id)),
        );

        const missingIds = uniqueIds.filter(
          (id) => !foundIds.has(id),
        );

        console.error("Menu ID tidak ditemukan:", missingIds);

        return json({
          error: "Ada menu yang tidak ditemukan di database.",
          missing_menu_ids: missingIds,
        }, 400);
      }

      const menuMap = new Map(
        menus.map((menu) => [Number(menu.id), menu]),
      );

      const orderItems: OrderItem[] = [];
      let totalAmount = 0;

      for (const item of normalizedItems) {
        const menu = menuMap.get(item.id);

        if (!menu || menu.is_available !== true) {
          return json({
            error: `Menu ${menu?.name ?? item.id} sedang tidak tersedia.`,
          }, 400);
        }

        const price = Number(menu.price);

        if (!Number.isSafeInteger(price) || price < 1) {
          return json({
            error: `Harga menu ${menu.name} tidak valid.`,
          }, 400);
        }

        const lineTotal = price * item.quantity;

        if (!Number.isSafeInteger(lineTotal)) {
          return json({
            error: "Total harga menu tidak valid.",
          }, 400);
        }

        totalAmount += lineTotal;

        orderItems.push({
          menu_id: Number(menu.id),
          menu_name: menu.name,
          menu_emoji: menu.emoji ?? "🍽️",
          unit_price: price,
          quantity: item.quantity,
          line_total: lineTotal,
        });
      }

      if (
        !Number.isSafeInteger(totalAmount) ||
        totalAmount < 1
      ) {
        return json({
          error: "Total pembayaran tidak valid.",
        }, 400);
      }

      // ==========================================
      // 4. KONFIGURASI MIDTRANS
      // ==========================================

      const serverKey = Deno.env.get("MIDTRANS_SERVER_KEY");

      if (!serverKey) {
        return json({
          error: "MIDTRANS_SERVER_KEY belum dikonfigurasi.",
        }, 500);
      }

      const isProduction =
        Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true";

      const midtransUrl = isProduction
        ? "https://api.midtrans.com/v2/charge"
        : "https://api.sandbox.midtrans.com/v2/charge";

      const orderCode = makeOrderCode();

      // ==========================================
      // 5. SIMPAN PESANAN KE SUPABASE
      // ==========================================

      const { data: order, error: orderError } =
        await ctx.supabaseAdmin
          .from("tapeat_orders")
          .insert({
            order_code: orderCode,
            user_id: userId,
            customer_name: customerName,
            customer_phone: customerPhone || null,
            table_number: tableNumber,
            payment_method: paymentMethod,
            payment_status: "pending",
            order_status: "awaiting_payment",
            total_amount: totalAmount,
            midtrans_order_id: orderCode,
          })
          .select("id")
          .single();

      if (orderError || !order) {
        console.error("Create order error:", orderError);

        return json({
          error: "Gagal membuat pesanan.",
          detail: orderError?.message,
        }, 500);
      }

      createdOrderId = order.id;

      const savedItems = orderItems.map((item) => ({
        ...item,
        order_id: order.id,
      }));

      const { error: itemsError } =
        await ctx.supabaseAdmin
          .from("tapeat_order_items")
          .insert(savedItems);

      if (itemsError) {
        console.error("Save order items error:", itemsError);

        await ctx.supabaseAdmin
          .from("tapeat_orders")
          .delete()
          .eq("id", order.id);

        return json({
          error: "Gagal menyimpan detail pesanan.",
          detail: itemsError.message,
        }, 500);
      }

      // ==========================================
      // 6. MEMBUAT REQUEST PEMBAYARAN MIDTRANS
      // ==========================================

      const midtransBody: Record<string, unknown> = {
        payment_type: paymentMethod,
        transaction_details: {
          order_id: orderCode,
          gross_amount: totalAmount,
        },
        customer_details: {
          first_name: customerName,
          phone: customerPhone || undefined,
        },
        item_details: orderItems.map((item) => ({
          id: String(item.menu_id),
          price: item.unit_price,
          quantity: item.quantity,
          name: String(item.menu_name).slice(0, 50),
        })),
      };

      if (paymentMethod === "qris") {
        midtransBody.qris = {
          acquirer: "gopay",
        };
      } else if (bank === "mandiri") {
        // Mandiri menggunakan E-Channel.
        midtransBody.payment_type = "echannel";

        midtransBody.echannel = {
          bill_info1: "TapEat",
          bill_info2: orderCode.slice(0, 30),
        };
      } else {
        midtransBody.bank_transfer = {
          bank,
        };
      }

      // ==========================================
      // 7. KIRIM REQUEST KE MIDTRANS
      // ==========================================

      const midtransResponse = await fetch(midtransUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Basic ${btoa(`${serverKey}:`)}`,
        },
        body: JSON.stringify(midtransBody),
      });

      const responseText = await midtransResponse.text();

      let midtransData: MidtransChargeResponse;

      try {
        midtransData = JSON.parse(responseText);
      } catch {
        console.error(
          "Midtrans returned invalid JSON:",
          midtransResponse.status,
        );

        await ctx.supabaseAdmin
          .from("tapeat_orders")
          .update({
            payment_status: "failed",
            order_status: "payment_failed",
            midtrans_transaction_status: "deny",
          })
          .eq("id", order.id);

        return json({
          error: "Respons pembayaran Midtrans tidak valid.",
        }, 502);
      }

      if (!midtransResponse.ok) {
        console.error("Midtrans charge error:", {
          status: midtransResponse.status,
          message: midtransData.status_message,
        });

        await ctx.supabaseAdmin
          .from("tapeat_orders")
          .update({
            payment_status: "failed",
            order_status: "payment_failed",
            midtrans_transaction_status: "deny",
          })
          .eq("id", order.id);

        return json({
          error: "Midtrans gagal membuat transaksi pembayaran.",
          detail:
            midtransData.status_message ?? "Charge API error",
        }, 502);
      }

      // ==========================================
      // 8. AMBIL ACTION QRIS ATAU DATA VA
      // ==========================================

      const actions = Array.isArray(midtransData.actions)
        ? midtransData.actions
        : [];

      /*
       * Sandbox:
       * Gunakan generate-qr-code yang menghasilkan QR
       * standar pada endpoint /v2/qris/.../qr-code.
       *
       * Production:
       * Prioritaskan generate-qr-code-v2 untuk format ASPI.
       */

      const requiredQrAction = isProduction
        ? "generate-qr-code-v2"
        : "generate-qr-code";

      let qrAction = actions.find(
        (action) => action.name === requiredQrAction,
      );

      // Production boleh menggunakan QR standar jika action
      // ASPI tidak tersedia pada respons Midtrans.
      if (isProduction && !qrAction) {
        qrAction = actions.find(
          (action) => action.name === "generate-qr-code",
        );
      }

      const paymentQrUrl =
        paymentMethod === "qris"
          ? qrAction?.url ?? null
          : null;

      // Jangan menggunakan URL QR v4 sebagai pengganti
      // QR standar untuk pengujian Sandbox.
      if (paymentMethod === "qris" && !paymentQrUrl) {
        console.error("QRIS action tidak ditemukan:", {
          expected: requiredQrAction,
          available: actions.map((action) => action.name),
        });

        return json({
          error:
            `Midtrans tidak mengembalikan action ${requiredQrAction}.`,
          order_code: orderCode,
        }, 502);
      }

      // ==========================================
      // 9. AMBIL DATA VIRTUAL ACCOUNT
      // ==========================================

      const vaNumber =
        midtransData.va_numbers?.[0]?.va_number ??
        midtransData.permata_va_number ??
        midtransData.bill_key ??
        null;

      const paymentBank =
        midtransData.va_numbers?.[0]?.bank ??
        (bank === "mandiri" || midtransData.bill_key
          ? "mandiri"
          : bank ?? null);

      const expiry = getExpiry(midtransData.expiry_time);

      // ==========================================
      // 10. SIMPAN RESPONS MIDTRANS KE SUPABASE
      // ==========================================

      const { error: updateError } =
        await ctx.supabaseAdmin
          .from("tapeat_orders")
          .update({
            midtrans_transaction_id:
              midtransData.transaction_id ?? null,

            midtrans_payment_type:
              midtransData.payment_type ??
              (bank === "mandiri" ? "echannel" : paymentMethod),

            midtrans_transaction_status:
              midtransData.transaction_status ?? "pending",

            payment_reference: vaNumber,
            payment_qr_url: paymentQrUrl,
            payment_expiry: expiry,
            payment_bank: paymentBank,
          })
          .eq("id", order.id);

      if (updateError) {
        console.error("Save Midtrans response error:", updateError);

        return json({
          error:
            "Transaksi dibuat, tetapi detail pembayaran gagal disimpan. Hubungi admin.",
          order_code: orderCode,
        }, 500);
      }

      // ==========================================
      // 11. RESPONS KE APLIKASI TAPEAT
      // ==========================================

      return json({
        success: true,
        order_id: order.id,
        order_code: orderCode,
        total_amount: totalAmount,

        payment_method:
          midtransData.payment_type ??
          (bank === "mandiri" ? "echannel" : paymentMethod),

        payment_status:
          midtransData.transaction_status ?? "pending",

        payment_bank: paymentBank,
        payment_reference: vaNumber,
        payment_qr_url: paymentQrUrl,
        payment_expiry: expiry,
        biller_code: midtransData.biller_code ?? null,
      });
    } catch (error) {
      console.error("Create payment error:", error);

      return json({
        error: "Terjadi kesalahan saat membuat pembayaran.",
        detail:
          error instanceof Error
            ? error.message
            : "Unknown error",
      }, 500);
    }
  }),
};
