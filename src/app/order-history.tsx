import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import BuyerBottomNav from "../components/BuyerBottomNav";
import { useAuth } from "../contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "../services/supabase";

type Order = {
  id: string;
  order_code: string | null;
  customer_name: string | null;
  table_number: string | null;
  payment_method: string | null;
  payment_status: string | null;
  order_status: string | null;
  total_amount: number | null;
  created_at: string;
};

type OrderItem = {
  id: string;
  order_id: string;
  menu_name: string | null;
  menu_emoji: string | null;
  quantity: number | null;
  line_total: number | null;
};

type OrderReview = {
  order_id: string;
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
  warning: "#C29458",
};

function currency(value: number | null) {
  return `Rp ${(value ?? 0).toLocaleString("id-ID")}`;
}

function statusLabel(status: string | null) {
  switch (status) {
    case "awaiting_cashier_payment":
    case "awaiting_payment":
      return "Menunggu Pembayaran";
    case "preparing":
      return "Sedang Diproses";
    case "ready":
      return "Siap Diantar";
    case "completed":
      return "Selesai";
    case "cancelled":
      return "Dibatalkan";
    default:
      return status || "Belum diketahui";
  }
}

function paymentLabel(status: string | null) {
  switch (status) {
    case "paid":
      return "Sudah Dibayar";
    case "pending":
      return "Menunggu Pembayaran";
    case "unpaid":
      return "Belum Dibayar";
    case "failed":
      return "Pembayaran Gagal";
    case "expired":
      return "Kedaluwarsa";
    default:
      return status || "-";
  }
}

function statusColor(status: string | null) {
  if (status === "completed") return COLORS.success;
  if (status === "cancelled") return "#DC6262";
  if (status === "ready") return COLORS.success;
  return COLORS.warning;
}

export default function OrderHistory() {
  const router = useRouter();
  const { user } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [reviewedOrderIds, setReviewedOrderIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadHistory = useCallback(async () => {
    if (!user?.id) {
      setOrders([]);
      setItems([]);
      setReviewedOrderIds([]);
      setLoading(false);
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setErrorMessage("Supabase belum dikonfigurasi.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const { data, error } = await supabase
        .from("tapeat_orders")
        .select(
          "id, order_code, customer_name, table_number, payment_method, payment_status, order_status, total_amount, created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const orderData = (data ?? []) as Order[];
      setOrders(orderData);

      if (orderData.length === 0) {
        setItems([]);
        setReviewedOrderIds([]);
        return;
      }

      const orderIds = orderData.map((order) => order.id);

      const { data: itemData, error: itemError } = await supabase
        .from("tapeat_order_items")
        .select("id, order_id, menu_name, menu_emoji, quantity, line_total")
        .in("order_id", orderIds);

      if (itemError) throw itemError;

      setItems((itemData ?? []) as OrderItem[]);

      const { data: reviewData, error: reviewError } = await supabase
        .from("tapeat_order_reviews")
        .select("order_id")
        .eq("user_id", user.id)
        .in("order_id", orderIds);

      if (reviewError) throw reviewError;

      const reviews = (reviewData ?? []) as OrderReview[];
      setReviewedOrderIds(reviews.map((review) => review.order_id));
    } catch (error) {
      console.error("Gagal mengambil riwayat pesanan:", error);
      setErrorMessage(
        "Riwayat pesanan gagal dimuat. Periksa koneksi internet.",
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory]),
  );

  function openRating(orderId: string) {
    router.push({
      pathname: "/rate-order",
      params: { orderId },
    });
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>← Kembali</Text>
        </Pressable>

        <Text style={styles.title}>Riwayat Pesanan</Text>
        <Text style={styles.subtitle}>
          Lihat semua pesanan yang pernah kamu buat di TapEat.
        </Text>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.mutedText}>Memuat riwayat pesanan...</Text>
          </View>
        ) : errorMessage !== "" ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>⚠️</Text>
            <Text style={styles.emptyTitle}>Gagal Memuat Riwayat</Text>
            <Text style={styles.mutedText}>{errorMessage}</Text>

            <Pressable style={styles.primaryButton} onPress={loadHistory}>
              <Text style={styles.primaryButtonText}>Coba Lagi</Text>
            </Pressable>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🧾</Text>
            <Text style={styles.emptyTitle}>Belum Ada Pesanan</Text>
            <Text style={styles.mutedText}>
              Pesanan yang kamu buat nantinya akan muncul di sini.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={() => router.replace("/")}
            >
              <Text style={styles.primaryButtonText}>Mulai Pesan</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.summary}>
              <Text style={styles.summaryLabel}>Total pesanan</Text>
              <Text style={styles.summaryValue}>{orders.length} Pesanan</Text>
            </View>

            {orders.map((order) => {
              const orderItems = items.filter(
                (item) => item.order_id === order.id,
              );

              const isCompleted = order.order_status === "completed";
              const isReviewed = reviewedOrderIds.includes(order.id);

              return (
                <View key={order.id} style={styles.orderCard}>
                  <View style={styles.orderHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.orderCode}>
                        {order.order_code || order.id}
                      </Text>

                      <Text style={styles.dateText}>
                        {new Date(order.created_at).toLocaleString("id-ID", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            statusColor(order.order_status) + "20",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          { color: statusColor(order.order_status) },
                        ]}
                      >
                        {statusLabel(order.order_status)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Nomor meja</Text>
                    <Text style={styles.infoValue}>
                      {order.table_number || "-"}
                    </Text>
                  </View>

                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Pembayaran</Text>
                    <Text style={styles.infoValue}>
                      {paymentLabel(order.payment_status)}
                    </Text>
                  </View>

                  <Text style={styles.sectionTitle}>Detail Makanan</Text>

                  {orderItems.length === 0 ? (
                    <Text style={styles.mutedText}>
                      Detail makanan tidak tersedia.
                    </Text>
                  ) : (
                    orderItems.map((item) => (
                      <View key={item.id} style={styles.itemRow}>
                        <Text style={styles.itemName}>
                          {item.menu_emoji || "🍽️"} {item.menu_name || "Menu"} x
                          {item.quantity ?? 0}
                        </Text>

                        <Text style={styles.itemPrice}>
                          {currency(item.line_total)}
                        </Text>
                      </View>
                    ))
                  )}

                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total Pembayaran</Text>
                    <Text style={styles.totalValue}>
                      {currency(order.total_amount)}
                    </Text>
                  </View>

                  {isCompleted && (
                    <Pressable
                      style={[
                        styles.ratingButton,
                        isReviewed && styles.reviewedButton,
                      ]}
                      onPress={() => openRating(order.id)}
                      disabled={isReviewed}
                    >
                      <Text
                        style={[
                          styles.ratingButtonText,
                          isReviewed && styles.reviewedButtonText,
                        ]}
                      >
                        {isReviewed ? "✓ Sudah Dinilai" : "⭐ Beri Rating"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      <BuyerBottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 20,
    paddingBottom: 25,
  },
  backButton: {
    marginBottom: 22,
  },
  backText: {
    fontSize: 14,
    color: COLORS.primaryDark,
    fontWeight: "700",
  },
  title: {
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.muted,
    marginTop: 7,
    marginBottom: 20,
  },
  center: {
    alignItems: "center",
    padding: 35,
  },
  mutedText: {
    fontSize: 12,
    color: COLORS.muted,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 25,
    alignItems: "center",
    marginTop: 15,
  },
  emptyIcon: {
    fontSize: 42,
    marginBottom: 12,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  primaryButton: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 13,
    paddingHorizontal: 22,
    borderRadius: 12,
    marginTop: 18,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 12,
  },
  summary: {
    backgroundColor: COLORS.primaryLight,
    padding: 15,
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  summaryLabel: {
    color: COLORS.text,
    fontSize: 12,
  },
  summaryValue: {
    color: COLORS.primaryDark,
    fontWeight: "800",
    fontSize: 13,
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 15,
  },
  orderHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  orderCode: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: "800",
  },
  dateText: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "800",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 13,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  infoLabel: {
    color: COLORS.muted,
    fontSize: 11,
  },
  infoValue: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
  },
  sectionTitle: {
    color: COLORS.text,
    fontWeight: "800",
    fontSize: 12,
    marginTop: 12,
    marginBottom: 11,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 9,
  },
  itemName: {
    flex: 1,
    color: COLORS.text,
    fontSize: 11,
  },
  itemPrice: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "600",
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 13,
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalLabel: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
  },
  totalValue: {
    color: COLORS.primaryDark,
    fontWeight: "800",
    fontSize: 14,
  },
  ratingButton: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 15,
  },
  reviewedButton: {
    backgroundColor: "#E8F1EB",
    borderWidth: 1,
    borderColor: "#D2E5D8",
  },
  ratingButtonText: {
    color: COLORS.surface,
    fontSize: 12,
    fontWeight: "800",
  },
  reviewedButtonText: {
    color: COLORS.success,
  },
});
