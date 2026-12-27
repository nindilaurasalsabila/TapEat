import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";

import { supabase } from "../services/supabase";

type OrderItem = {
  id: string;
  name: string;
  emoji: string;
  price: number;
  quantity: number;
};

type OrderData = {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string | null;
  table_number: string;
  payment_method: string;
  payment_status: string;
  order_status: string;
  total_amount: number;
  payment_qr_url: string | null;
  payment_reference: string | null;
  payment_bank: string | null;
  payment_expiry: string | null;
};

const COLORS = {
  background: "#FBF7F8",
  surface: "#FFFFFF",
  primary: "#C9829E",
  primaryDark: "#AD7188",
  primaryLight: "#F5E7ED",
  border: "#EBD5DE",
  text: "#563F4B",
  muted: "#947D88",
  success: "#6E9B83",
  successLight: "#EAF3ED",
  warning: "#C29458",
  warningLight: "#F8F0E5",
  danger: "#C56F78",
  dangerLight: "#F8EDEF",
};

function getParam(value?: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatExpiry(value: string | null): string {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });
}

export default function OrderReceiptScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    orderId?: string | string[];
    orderCode?: string | string[];
    customerName?: string | string[];
    customerPhone?: string | string[];
    tableNumber?: string | string[];
    totalAmount?: string | string[];
    paymentMethod?: string | string[];
    paymentStatus?: string | string[];
    orderStatus?: string | string[];
    items?: string | string[];
    paymentQrUrl?: string | string[];
    paymentReference?: string | string[];
    paymentBank?: string | string[];
    paymentExpiry?: string | string[];
    billerCode?: string | string[];
  }>();

  const orderId = getParam(params.orderId);

  const [order, setOrder] = useState<OrderData | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // MEMUAT DATA PESANAN DAN INFORMASI PEMBAYARAN
  useEffect(() => {
    if (!orderId) return;

    let mounted = true;

    async function loadReceipt() {
      if (!supabase) {
        setErrorMessage("Koneksi database belum tersedia.");
        return;
      }

      try {
        setLoading(true);
        setErrorMessage("");

        const { data: orderData, error: orderError } = await supabase
          .from("tapeat_orders")
          .select(
            "id, order_code, customer_name, customer_phone, table_number, payment_method, payment_status, order_status, total_amount, payment_qr_url, payment_reference, payment_bank, payment_expiry",
          )
          .eq("id", orderId)
          .single();

        if (orderError) throw orderError;

        const { data: itemData, error: itemError } = await supabase
          .from("tapeat_order_items")
          .select("id, menu_name, menu_emoji, unit_price, quantity, line_total")
          .eq("order_id", orderId);

        if (itemError) throw itemError;

        if (!mounted) return;

        setOrder(orderData as OrderData);

        setItems(
          (itemData || []).map((item) => ({
            id: String(item.id),
            name: item.menu_name,
            emoji: item.menu_emoji || "🍽️",
            price: Number(item.unit_price),
            quantity: Number(item.quantity),
          })),
        );
      } catch (error) {
        console.error("Gagal memuat struk:", error);

        if (mounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Struk pesanan gagal dimuat.",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadReceipt();

    return () => {
      mounted = false;
    };
  }, [orderId]);

  // DATA ITEM CADANGAN DARI PARAMETER CHECKOUT
  const fallbackItems: OrderItem[] = useMemo(() => {
    try {
      const parsed = JSON.parse(getParam(params.items));

      if (!Array.isArray(parsed)) return [];

      return parsed.map((item: any) => ({
        id: String(item.id),
        name: String(item.name ?? "Menu"),
        emoji: String(item.emoji ?? "🍽️"),
        price: Number(item.price ?? 0),
        quantity: Number(item.quantity ?? 1),
      }));
    } catch {
      return [];
    }
  }, [params.items]);

  const displayedItems = order ? items : fallbackItems;

  // INFORMASI PESANAN
  const orderCode = order?.order_code || getParam(params.orderCode) || "-";
  const customerName =
    order?.customer_name || getParam(params.customerName) || "-";
  const tableNumber =
    order?.table_number || getParam(params.tableNumber) || "-";

  const paymentMethod =
    order?.payment_method || getParam(params.paymentMethod) || "cash";

  const paymentStatus =
    order?.payment_status || getParam(params.paymentStatus) || "pending";

  const total = order
    ? Number(order.total_amount)
    : Number(getParam(params.totalAmount) || 0);

  // DATA QR PEMBAYARAN MIDTRANS
  const paymentQrUrl =
    order?.payment_qr_url || getParam(params.paymentQrUrl) || "";

  const paymentReference =
    order?.payment_reference || getParam(params.paymentReference) || "";

  const paymentBank = order?.payment_bank || getParam(params.paymentBank) || "";

  const paymentExpiry =
    order?.payment_expiry || getParam(params.paymentExpiry) || "";

  const billerCode = getParam(params.billerCode);

  const normalizedMethod = paymentMethod.toLowerCase();
  const normalizedStatus = paymentStatus.toLowerCase();

  const isPaid = ["paid", "settlement", "capture"].includes(normalizedStatus);
  const isCash = normalizedMethod === "cash";
  const isQris = normalizedMethod === "qris";

  const isVirtualAccount =
    normalizedMethod === "bank_transfer" || normalizedMethod === "echannel";

  // NAMA BANK
  const bankNames: Record<string, string> = {
    bca: "BCA",
    bni: "BNI",
    bri: "BRI",
    mandiri: "Mandiri",
  };

  const bankName = bankNames[paymentBank.toLowerCase()] || paymentBank || "-";

  // QR IDENTITAS PESANAN UNTUK KASIR
  const orderQrValue = JSON.stringify({
    app: "TapEat",
    orderId: order?.id || orderId || "",
    orderCode,
  });

  const formatStatus = (status: string) => {
    const statuses: Record<string, string> = {
      unpaid: "Menunggu Pembayaran",
      paid: "Pembayaran Berhasil",
      pending: "Menunggu Pembayaran",
      settlement: "Pembayaran Berhasil",
      capture: "Pembayaran Berhasil",
      awaiting_cashier_payment: "Menunggu Pembayaran di Kasir",
      awaiting_payment: "Menunggu Pembayaran",
      processing: "Sedang Diproses",
      preparing: "Sedang Diproses",
      ready: "Siap Diantar",
      completed: "Pesanan Selesai",
      cancelled: "Pesanan Dibatalkan",
      failed: "Pembayaran Gagal",
      payment_failed: "Pembayaran Gagal",
      expire: "Pembayaran Kedaluwarsa",
      deny: "Pembayaran Ditolak",
    };

    return statuses[status.toLowerCase()] || status;
  };

  const formatPaymentMethod = (method: string) => {
    const methods: Record<string, string> = {
      cash: "Tunai di Kasir",
      qris: "QRIS Midtrans",
      bank_transfer: "Virtual Account",
      echannel: "Virtual Account Mandiri",
    };

    return methods[method.toLowerCase()] || method;
  };

  const getStatusTheme = () => {
    if (isPaid) {
      return {
        background: COLORS.successLight,
        text: COLORS.success,
        label: "Lunas",
        symbol: "✓",
      };
    }

    if (
      ["failed", "deny", "expire", "cancelled", "payment_failed"].includes(
        normalizedStatus,
      )
    ) {
      return {
        background: COLORS.dangerLight,
        text: COLORS.danger,
        label: "Gagal",
        symbol: "!",
      };
    }

    return {
      background: COLORS.warningLight,
      text: COLORS.warning,
      label: "Belum",
      symbol: "◷",
    };
  };

  const statusTheme = getStatusTheme();

  const handleBackHome = () => {
    router.replace("/");
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primaryDark} />
        <Text style={styles.loadingText}>Memuat struk pesanan...</Text>
      </View>
    );
  }

  if (errorMessage && orderId && !order) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.errorIcon}>
          <Text style={styles.errorIconText}>!</Text>
        </View>

        <Text style={styles.errorTitle}>Struk tidak tersedia</Text>
        <Text style={styles.errorText}>{errorMessage}</Text>

        <TouchableOpacity
          style={styles.homeButton}
          onPress={handleBackHome}
          activeOpacity={0.85}
        >
          <Text style={styles.homeButtonText}>Kembali ke Beranda</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.successIcon}>
          <Text style={styles.check}>✓</Text>
        </View>

        <Text style={styles.title}>Pesanan Berhasil Dibuat!</Text>

        <Text style={styles.subtitle}>
          Pesanan kamu sudah tercatat di TapEat. Simpan kode pesanan ini untuk
          memudahkan proses pengambilan pesanan.
        </Text>
      </View>

      {/* STATUS PEMBAYARAN */}
      <View style={styles.statusCard}>
        <View style={styles.statusTop}>
          <View style={styles.statusIcon}>
            <Text style={styles.statusIconText}>{statusTheme.symbol}</Text>
          </View>

          <View style={styles.statusInfo}>
            <Text style={styles.statusLabel}>STATUS PEMBAYARAN</Text>
            <Text style={styles.statusValue}>
              {formatStatus(paymentStatus)}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusTheme.background },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: statusTheme.text }]}>
              {statusTheme.label}
            </Text>
          </View>
        </View>

        <View style={styles.statusDivider} />

        <Text style={styles.statusDescription}>
          {isPaid
            ? "Pembayaran sudah dikonfirmasi. Pesanan dapat diproses oleh pihak kantin."
            : isCash
              ? "Silakan tunjukkan QR identitas pesanan kepada kasir. Pembayaran dilakukan secara tunai."
              : isQris
                ? "Selesaikan pembayaran dengan QRIS Midtrans. QR pembayaran berbeda dari QR identitas pesanan di bawah."
                : "Selesaikan pembayaran menggunakan informasi Virtual Account di bawah."}
        </Text>
      </View>

      {/* QRIS PEMBAYARAN MIDTRANS */}
      {isQris && (
        <View style={styles.paymentCard}>
          <View style={styles.paymentHeader}>
            <Text style={styles.sectionTitle}>QRIS Pembayaran</Text>
            <Text style={styles.paymentTag}>MIDTRANS</Text>
          </View>

          <Text style={styles.paymentDescription}>
            Pindai QR ini untuk membayar pesanan melalui aplikasi pembayaran
            yang mendukung QRIS.
          </Text>

          {paymentQrUrl ? (
            <View style={styles.paymentQrContainer}>
              <Image
                source={{ uri: paymentQrUrl }}
                style={styles.paymentQrImage}
                resizeMode="contain"
              />
            </View>
          ) : (
            <View style={styles.paymentMissing}>
              <Text style={styles.paymentMissingTitle}>
                QR pembayaran belum tersedia
              </Text>
              <Text style={styles.paymentMissingText}>
                URL QR dari Midtrans tidak ditemukan. Silakan hubungi admin
                kantin dan jangan melakukan pembayaran sebelum QR tersedia.
              </Text>
            </View>
          )}

          <View style={styles.paymentAmountBox}>
            <Text style={styles.paymentAmountLabel}>
              TOTAL YANG HARUS DIBAYAR
            </Text>
            <Text style={styles.paymentAmount}>{formatRupiah(total)}</Text>
          </View>

          {paymentExpiry ? (
            <Text style={styles.expiryText}>
              Batas pembayaran: {formatExpiry(paymentExpiry)}
            </Text>
          ) : null}

          <View style={styles.sandboxNotice}>
            <Text style={styles.sandboxNoticeTitle}>
              Catatan pengujian Sandbox
            </Text>
            <Text style={styles.sandboxNoticeText}>
              Transaksi Sandbox tidak dapat dibayar langsung melalui m-banking
              sungguhan. Gunakan Midtrans QRIS Simulator untuk menyelesaikan
              transaksi pengujian.
            </Text>
          </View>
        </View>
      )}

      {/* VIRTUAL ACCOUNT PEMBAYARAN */}
      {isVirtualAccount && (
        <View style={styles.paymentCard}>
          <View style={styles.paymentHeader}>
            <Text style={styles.sectionTitle}>Pembayaran Virtual Account</Text>
            <Text style={styles.paymentTag}>MIDTRANS</Text>
          </View>

          <Text style={styles.paymentDescription}>
            Gunakan informasi berikut untuk melakukan pembayaran melalui bank
            yang dipilih.
          </Text>

          <View style={styles.vaDetailBox}>
            <Text style={styles.vaLabel}>BANK TUJUAN</Text>
            <Text style={styles.vaBank}>{bankName}</Text>

            {normalizedMethod === "echannel" ||
            paymentBank.toLowerCase() === "mandiri" ? (
              <>
                <View style={styles.vaDivider} />

                <Text style={styles.vaLabel}>BILLER CODE</Text>
                <Text style={styles.vaNumber}>{billerCode || "-"}</Text>

                <View style={styles.vaDivider} />

                <Text style={styles.vaLabel}>KODE PEMBAYARAN</Text>
                <Text style={styles.vaNumber}>{paymentReference || "-"}</Text>
              </>
            ) : (
              <>
                <View style={styles.vaDivider} />

                <Text style={styles.vaLabel}>NOMOR VIRTUAL ACCOUNT</Text>
                <Text style={styles.vaNumber}>
                  {paymentReference || "Nomor VA belum tersedia"}
                </Text>
              </>
            )}
          </View>

          <View style={styles.paymentAmountBox}>
            <Text style={styles.paymentAmountLabel}>
              TOTAL YANG HARUS DIBAYAR
            </Text>
            <Text style={styles.paymentAmount}>{formatRupiah(total)}</Text>
          </View>

          {paymentExpiry ? (
            <Text style={styles.expiryText}>
              Batas pembayaran: {formatExpiry(paymentExpiry)}
            </Text>
          ) : null}

          {!paymentReference && (
            <View style={styles.paymentMissing}>
              <Text style={styles.paymentMissingText}>
                Informasi nomor pembayaran belum tersedia. Silakan hubungi admin
                kantin sebelum melakukan transfer.
              </Text>
            </View>
          )}
        </View>
      )}

      {/* QR IDENTITAS PESANAN UNTUK KASIR */}
      <View style={styles.qrCard}>
        <View style={styles.qrHeader}>
          <Text style={styles.sectionTitle}>QR Identitas Pesanan</Text>
          <Text style={styles.qrTag}>UNTUK KASIR</Text>
        </View>

        <Text style={styles.qrDescription}>
          QR ini digunakan kasir untuk menemukan pesanan TapEat kamu. QR ini
          bukan QR pembayaran dan tidak digunakan untuk memindai atau membayar
          melalui m-banking.
        </Text>

        <View style={styles.qrContainer}>
          <QRCode
            value={orderQrValue}
            size={190}
            backgroundColor="#FFFFFF"
            color="#29212A"
          />
        </View>

        <Text style={styles.orderCodeLabel}>KODE PESANAN</Text>
        <Text style={styles.orderCode}>{orderCode}</Text>

        <Text style={styles.qrNote}>
          Tunjukkan QR identitas ini kepada kasir saat mengambil pesanan.
        </Text>
      </View>

      {/* INFORMASI PESANAN */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Informasi Pesanan</Text>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Kode Pesanan</Text>
          <Text style={styles.value}>{orderCode}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Nama Pelanggan</Text>
          <Text style={styles.value}>{customerName}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Nomor Meja</Text>
          <Text style={styles.value}>{tableNumber}</Text>
        </View>

        <View style={[styles.infoRow, styles.lastInfoRow]}>
          <Text style={styles.label}>Metode Pembayaran</Text>
          <Text style={styles.value}>{formatPaymentMethod(paymentMethod)}</Text>
        </View>
      </View>

      {/* DETAIL PESANAN */}
      <View style={styles.card}>
        <View style={styles.detailHeader}>
          <Text style={styles.sectionTitle}>Detail Pesanan</Text>
          <Text style={styles.itemCount}>{displayedItems.length} item</Text>
        </View>

        {displayedItems.length > 0 ? (
          displayedItems.map((item, index) => (
            <View key={`${item.id}-${index}`} style={styles.itemRow}>
              <View style={styles.itemEmojiBox}>
                <Text style={styles.itemEmoji}>{item.emoji}</Text>
              </View>

              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemQuantity}>
                  {item.quantity} × {formatRupiah(item.price)}
                </Text>
              </View>

              <Text style={styles.itemPrice}>
                {formatRupiah(item.price * item.quantity)}
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>Detail menu tidak tersedia.</Text>
        )}

        <View style={styles.divider} />

        <View style={styles.totalRow}>
          <View>
            <Text style={styles.totalLabel}>Total Pembayaran</Text>
            <Text style={styles.totalCaption}>
              Termasuk seluruh item pesanan
            </Text>
          </View>

          <Text style={styles.totalValue}>{formatRupiah(total)}</Text>
        </View>
      </View>

      {/* CATATAN */}
      <View style={styles.noteCard}>
        <View style={styles.noteIcon}>
          <Text style={styles.noteIconText}>i</Text>
        </View>

        <View style={styles.noteContent}>
          <Text style={styles.noteTitle}>Informasi Pesanan</Text>

          <Text style={styles.noteText}>
            {isCash
              ? "Tunjukkan QR identitas pesanan kepada kasir saat melakukan pembayaran tunai atau mengambil pesanan."
              : isQris
                ? "QRIS pada bagian pembayaran digunakan untuk membayar. QR identitas pesanan yang terpisah digunakan kasir untuk menemukan pesanan."
                : "Gunakan nomor Virtual Account atau kode pembayaran untuk menyelesaikan pembayaran. QR identitas pesanan terpisah digunakan oleh kasir."}
          </Text>
        </View>
      </View>

      {/* KEMBALI */}
      <TouchableOpacity
        style={styles.homeButton}
        onPress={handleBackHome}
        activeOpacity={0.85}
      >
        <Text style={styles.homeButtonText}>Kembali ke Beranda</Text>
        <Text style={styles.homeButtonArrow}>→</Text>
      </TouchableOpacity>

      <Text style={styles.footerText}>
        Terima kasih sudah memesan di TapEat ♡
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 40,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
    fontSize: 14,
  },

  errorIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: COLORS.dangerLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  errorIconText: {
    color: COLORS.danger,
    fontSize: 30,
    fontWeight: "800",
  },

  errorTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 10,
  },

  errorText: {
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 20,
  },

  header: {
    alignItems: "center",
    marginBottom: 26,
  },

  successIcon: {
    width: 76,
    height: 76,
    borderRadius: 23,
    backgroundColor: COLORS.successLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  check: {
    color: COLORS.success,
    fontSize: 39,
    fontWeight: "800",
  },

  title: {
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
    letterSpacing: -0.5,
  },

  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 21,
    marginTop: 9,
    paddingHorizontal: 8,
  },

  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    padding: 17,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  statusTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  statusIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  statusIconText: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.primaryDark,
  },

  statusInfo: {
    flex: 1,
  },

  statusLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },

  statusValue: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    marginTop: 5,
  },

  statusBadge: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
  },

  statusDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 14,
  },

  statusDescription: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
  },

  paymentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  paymentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  paymentTag: {
    color: COLORS.primaryDark,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  paymentDescription: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
    marginBottom: 17,
  },

  paymentQrContainer: {
    width: "100%",
    minHeight: 240,
    backgroundColor: COLORS.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },

  paymentQrImage: {
    width: 240,
    height: 240,
  },

  paymentMissing: {
    backgroundColor: COLORS.warningLight,
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  paymentMissingTitle: {
    color: COLORS.warning,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 5,
  },

  paymentMissingText: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 18,
  },

  paymentAmountBox: {
    marginTop: 17,
    padding: 15,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    alignItems: "center",
  },

  paymentAmountLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },

  paymentAmount: {
    color: COLORS.primaryDark,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 6,
  },

  expiryText: {
    color: COLORS.warning,
    fontSize: 10,
    textAlign: "center",
    marginTop: 12,
  },

  sandboxNotice: {
    backgroundColor: COLORS.warningLight,
    padding: 13,
    borderRadius: 12,
    marginTop: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  sandboxNoticeTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.warning,
    marginBottom: 5,
  },

  sandboxNoticeText: {
    fontSize: 10,
    lineHeight: 17,
    color: COLORS.text,
  },

  vaDetailBox: {
    padding: 17,
    backgroundColor: COLORS.background,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  vaLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },

  vaBank: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "900",
    marginTop: 6,
  },

  vaDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 14,
  },

  vaNumber: {
    color: COLORS.primaryDark,
    fontSize: 19,
    fontWeight: "900",
    marginTop: 7,
    letterSpacing: 0.5,
  },

  qrCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    padding: 20,
    marginBottom: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  qrHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 15,
  },

  qrTag: {
    color: COLORS.primaryDark,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },

  qrDescription: {
    width: "100%",
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 20,
  },

  qrContainer: {
    padding: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  orderCodeLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginTop: 18,
  },

  orderCode: {
    color: COLORS.primaryDark,
    fontSize: 20,
    fontWeight: "900",
    marginTop: 7,
    letterSpacing: 0.5,
  },

  qrNote: {
    color: COLORS.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 17,
  },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
    gap: 12,
  },

  lastInfoRow: {
    marginBottom: 0,
  },

  label: {
    fontSize: 12,
    color: COLORS.muted,
    flex: 1,
  },

  value: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: "700",
    textAlign: "right",
    flex: 1,
  },

  detailHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  itemCount: {
    color: COLORS.primaryDark,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    fontSize: 10,
    fontWeight: "800",
    marginBottom: 15,
  },

  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 17,
    gap: 11,
  },

  itemEmojiBox: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  itemEmoji: {
    fontSize: 24,
  },

  itemInfo: {
    flex: 1,
  },

  itemName: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "700",
  },

  itemQuantity: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 5,
  },

  itemPrice: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: "700",
  },

  emptyText: {
    fontSize: 12,
    color: COLORS.muted,
    paddingVertical: 10,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 13,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  totalLabel: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "800",
  },

  totalCaption: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },

  totalValue: {
    fontSize: 17,
    fontWeight: "900",
    color: COLORS.primaryDark,
  },

  noteCard: {
    backgroundColor: COLORS.primaryLight,
    padding: 16,
    borderRadius: 15,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  noteIcon: {
    width: 25,
    height: 25,
    borderRadius: 9,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  noteIconText: {
    color: COLORS.primaryDark,
    fontWeight: "900",
    fontSize: 14,
  },

  noteContent: {
    flex: 1,
  },

  noteTitle: {
    color: COLORS.text,
    fontWeight: "800",
    fontSize: 13,
    marginBottom: 6,
  },

  noteText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 19,
  },

  homeButton: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },

  homeButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },

  homeButtonArrow: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "700",
    marginLeft: 9,
  },

  footerText: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 18,
  },
});
