import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
};

export default function OrderReceiptScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    orderId?: string;
    orderCode?: string;
    customerName?: string;
    customerPhone?: string;
    tableNumber?: string;
    totalAmount?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    orderStatus?: string;
    items?: string;
  }>();

  const orderId = Array.isArray(params.orderId)
    ? params.orderId[0]
    : params.orderId;

  const [order, setOrder] = useState<OrderData | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Memuat pesanan dari Supabase berdasarkan ID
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
            "id, order_code, customer_name, customer_phone, table_number, payment_method, payment_status, order_status, total_amount",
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
            id: item.id,
            name: item.menu_name,
            emoji: item.menu_emoji || "🍽️",
            price: Number(item.unit_price),
            quantity: item.quantity,
          })),
        );
      } catch (error) {
        console.error("Gagal memuat struk:", error);

        if (mounted) {
          setErrorMessage(
            "Struk pesanan gagal dimuat. Periksa koneksi internet atau akses pesanan.",
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadReceipt();

    return () => {
      mounted = false;
    };
  }, [orderId]);

  // Tetap mendukung data dari checkout lama
  const fallbackItems: OrderItem[] = useMemo(() => {
    try {
      return JSON.parse(params.items || "[]");
    } catch {
      return [];
    }
  }, [params.items]);

  const displayedItems = order ? items : fallbackItems;

  const orderCode = order?.order_code || params.orderCode || "-";
  const customerName = order?.customer_name || params.customerName || "-";
  const tableNumber = order?.table_number || params.tableNumber || "-";
  const paymentMethod = order?.payment_method || params.paymentMethod || "cash";
  const paymentStatus =
    order?.payment_status || params.paymentStatus || "unpaid";
  const total = order
    ? Number(order.total_amount)
    : Number(params.totalAmount || 0);

  const qrValue = JSON.stringify({
    app: "TapEat",
    orderId: order?.id || orderId || "",
    orderCode,
  });

  const formatRupiah = (value: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(value);

  const formatStatus = (status: string) => {
    const statuses: Record<string, string> = {
      unpaid: "Menunggu Pembayaran di Kasir",
      paid: "Sudah Dibayar",
      pending: "Menunggu Pembayaran",
      awaiting_cashier_payment: "Menunggu Pembayaran di Kasir",
      processing: "Sedang Diproses",
      completed: "Selesai",
      cancelled: "Dibatalkan",
    };

    return statuses[status] || status;
  };

  const handleBackHome = () => {
    router.replace("/");
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#E56B27" />
        <Text style={styles.loadingText}>Memuat struk pesanan...</Text>
      </View>
    );
  }

  if (errorMessage && orderId) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorTitle}>Struk tidak tersedia</Text>
        <Text style={styles.errorText}>{errorMessage}</Text>

        <TouchableOpacity style={styles.homeButton} onPress={handleBackHome}>
          <Text style={styles.homeButtonText}>Kembali ke Beranda</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.successIcon}>
        <Text style={styles.check}>✓</Text>
      </View>

      <Text style={styles.title}>Pesanan Berhasil Dibuat!</Text>

      <Text style={styles.subtitle}>
        Pesanan kamu sudah tercatat. Silakan lakukan pembayaran di kasir.
      </Text>

      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>STATUS PEMBAYARAN</Text>

        <Text style={styles.statusValue}>{formatStatus(paymentStatus)}</Text>

        <Text style={styles.statusDescription}>
          {paymentStatus === "paid"
            ? "Pembayaran pesanan sudah dikonfirmasi."
            : "Pesanan belum lunas. Tunjukkan kode atau QR pesanan kepada kasir."}
        </Text>
      </View>

      <View style={styles.qrCard}>
        <Text style={styles.sectionTitle}>QR Code Pesanan</Text>

        <Text style={styles.qrDescription}>
          Tunjukkan QR Code ini kepada kasir untuk membantu menemukan pesanan
          kamu.
        </Text>

        <View style={styles.qrContainer}>
          <QRCode
            value={qrValue}
            size={190}
            backgroundColor="#FFFFFF"
            color="#172033"
          />
        </View>

        <Text style={styles.orderCodeLabel}>KODE PESANAN</Text>

        <Text style={styles.orderCode}>{orderCode}</Text>

        <Text style={styles.qrNote}>
          QR ini merupakan identitas pesanan, bukan bukti pembayaran lunas.
        </Text>
      </View>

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

        <View style={styles.infoRow}>
          <Text style={styles.label}>Metode Pembayaran</Text>
          <Text style={styles.value}>
            {paymentMethod.toLowerCase() === "cash" ? "Tunai" : paymentMethod}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Detail Pesanan</Text>

        {displayedItems.length > 0 ? (
          displayedItems.map((item, index) => (
            <View key={`${item.id}-${index}`} style={styles.itemRow}>
              <Text style={styles.itemEmoji}>{item.emoji || "🍽️"}</Text>

              <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.name}</Text>

                <Text style={styles.itemQuantity}>
                  {item.quantity} x {formatRupiah(item.price)}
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
          <Text style={styles.totalLabel}>Total Pembayaran</Text>
          <Text style={styles.totalValue}>{formatRupiah(total)}</Text>
        </View>
      </View>

      <View style={styles.noteCard}>
        <Text style={styles.noteTitle}>Informasi Pembayaran</Text>

        <Text style={styles.noteText}>
          Simpan QR Code dan kode pesanan ini. Tunjukkan kepada kasir untuk
          melakukan pembayaran. Setelah pembayaran dikonfirmasi, pesanan dapat
          diproses oleh pihak kantin.
        </Text>
      </View>

      <TouchableOpacity style={styles.homeButton} onPress={handleBackHome}>
        <Text style={styles.homeButtonText}>Kembali ke Beranda</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    color: "#687386",
    marginTop: 12,
    fontSize: 14,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#172033",
    marginBottom: 10,
  },
  errorText: {
    color: "#687386",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 20,
  },
  successIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#DCFCE7",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 16,
  },
  check: {
    color: "#16A34A",
    fontSize: 42,
    fontWeight: "bold",
  },
  title: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#172033",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#687386",
    textAlign: "center",
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 22,
  },
  statusCard: {
    backgroundColor: "#FFF7E6",
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FDE4A8",
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#9A6700",
    letterSpacing: 1,
  },
  statusValue: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#8A5700",
    marginTop: 8,
  },
  statusDescription: {
    color: "#946B20",
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  qrCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ECEFF3",
  },
  qrDescription: {
    color: "#687386",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  qrContainer: {
    padding: 15,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ECEFF3",
  },
  orderCodeLabel: {
    color: "#818A99",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 1,
    marginTop: 18,
  },
  orderCode: {
    color: "#172033",
    fontSize: 19,
    fontWeight: "bold",
    marginTop: 6,
  },
  qrNote: {
    color: "#818A99",
    fontSize: 11,
    textAlign: "center",
    marginTop: 12,
    lineHeight: 17,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#ECEFF3",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#172033",
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
    gap: 12,
  },
  label: {
    fontSize: 13,
    color: "#7B8494",
    flex: 1,
  },
  value: {
    fontSize: 13,
    color: "#202A3B",
    fontWeight: "600",
    textAlign: "right",
    flex: 1,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 10,
  },
  itemEmoji: {
    fontSize: 29,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    color: "#202A3B",
    fontWeight: "600",
  },
  itemQuantity: {
    fontSize: 12,
    color: "#818A99",
    marginTop: 4,
  },
  itemPrice: {
    fontSize: 13,
    color: "#202A3B",
    fontWeight: "600",
  },
  emptyText: {
    fontSize: 13,
    color: "#818A99",
  },
  divider: {
    height: 1,
    backgroundColor: "#ECEFF3",
    marginVertical: 8,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  totalLabel: {
    fontSize: 14,
    color: "#202A3B",
    fontWeight: "600",
  },
  totalValue: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#E56B27",
  },
  noteCard: {
    backgroundColor: "#EEF5FF",
    padding: 16,
    borderRadius: 14,
    marginBottom: 20,
  },
  noteTitle: {
    color: "#2459A6",
    fontWeight: "bold",
    fontSize: 14,
    marginBottom: 6,
  },
  noteText: {
    color: "#47658C",
    fontSize: 13,
    lineHeight: 20,
  },
  homeButton: {
    backgroundColor: "#E56B27",
    padding: 16,
    borderRadius: 13,
    alignItems: "center",
  },
  homeButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
});
