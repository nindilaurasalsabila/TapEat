import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    Pressable,
    RefreshControl,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import AdminOrderScanner from "../components/AdminOrderScanner";
import { useAuth } from "../contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "../services/supabase";

type Tab = "home" | "orders" | "scan" | "profile";
type Filter = "all" | "waiting" | "processing" | "ready" | "completed";
type PaymentFilter = "all" | "paid" | "unpaid";

type Order = {
  id: string;
  order_code: string | null;
  customer_name: string | null;
  table_number: string | number | null;
  payment_method: string | null;
  payment_status: string | null;
  order_status: string | null;
  total_amount: number | null;
  created_at: string | null;
};

type OrderItem = {
  id: string;
  menu_name: string | null;
  menu_emoji: string | null;
  quantity: number | null;
  unit_price: number | null;
  line_total: number | null;
};

type SalesOrder = {
  id: string;
  total_amount: number | null;
  created_at: string | null;
};

type SalesItem = {
  order_id: string;
  menu_name: string | null;
  quantity: number | null;
  unit_price: number | null;
  line_total: number | null;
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

const FILTERS: { label: string; value: Filter }[] = [
  { label: "Semua", value: "all" },
  { label: "Menunggu", value: "waiting" },
  { label: "Diproses", value: "processing" },
  { label: "Siap Diantar", value: "ready" },
  { label: "Selesai", value: "completed" },
];

const PAYMENT_FILTERS: { label: string; value: PaymentFilter }[] = [
  { label: "Semua", value: "all" },
  { label: "Lunas", value: "paid" },
  { label: "Belum Lunas", value: "unpaid" },
];

const ORDER_SELECT =
  "id, order_code, customer_name, table_number, payment_method, payment_status, order_status, total_amount, created_at";

function normalizeStatus(status: string | null): string {
  return (status ?? "").toLowerCase().trim();
}

function getStatusLabel(status: string | null): string {
  const value = normalizeStatus(status);

  switch (value) {
    case "awaiting_cashier_payment":
    case "awaiting_payment":
      return "Menunggu Pembayaran";
    case "preparing":
      return "Sedang Disiapkan";
    case "ready":
      return "Siap Diantar";
    case "completed":
      return "Selesai";
    case "cancelled":
      return "Dibatalkan";
    default:
      return status || "Belum ada status";
  }
}

function getStatusColor(status: string | null) {
  const value = normalizeStatus(status);

  if (value === "completed") {
    return { background: COLORS.successLight, text: COLORS.success };
  }

  if (value === "awaiting_cashier_payment" || value === "awaiting_payment") {
    return { background: COLORS.warningLight, text: COLORS.warning };
  }

  if (value === "cancelled") {
    return { background: COLORS.dangerLight, text: COLORS.danger };
  }

  return { background: COLORS.primaryLight, text: COLORS.primaryDark };
}

function getFilterStatus(status: string | null): Filter | "other" {
  const value = normalizeStatus(status);

  if (value === "awaiting_cashier_payment" || value === "awaiting_payment") {
    return "waiting";
  }

  if (value === "preparing") return "processing";
  if (value === "ready") return "ready";
  if (value === "completed") return "completed";

  return "other";
}

function isPaid(status: string | null): boolean {
  return normalizeStatus(status) === "paid";
}

function getPaymentLabel(status: string | null): string {
  const value = normalizeStatus(status);

  if (value === "paid") return "Lunas";

  if (
    value === "pending" ||
    value === "unpaid" ||
    value === "awaiting_payment" ||
    value === "awaiting_cashier_payment"
  ) {
    return "Belum Lunas";
  }

  if (value === "failed") return "Gagal";
  if (value === "refunded") return "Dikembalikan";

  return status || "Belum diketahui";
}

function getPaymentColor(status: string | null) {
  const value = normalizeStatus(status);

  if (value === "paid") {
    return { background: COLORS.successLight, text: COLORS.success };
  }

  if (value === "failed" || value === "refunded") {
    return { background: COLORS.dangerLight, text: COLORS.danger };
  }

  return { background: COLORS.warningLight, text: COLORS.warning };
}

function formatCurrency(amount: number | null): string {
  return `Rp ${(amount ?? 0).toLocaleString("id-ID")}`;
}

function formatDate(date: string | null): string {
  if (!date) return "-";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "-";

  return parsed.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStartOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export default function AdminScreen() {
  const router = useRouter();
  const { session, role, roleLoading, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [salesItems, setSalesItems] = useState<SalesItem[]>([]);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState<OrderItem[]>([]);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [analyticsError, setAnalyticsError] = useState("");

  const loadOrders = useCallback(async () => {
    const client = supabase;

    if (!isSupabaseConfigured || !client) {
      setErrorMessage("Konfigurasi Supabase belum tersedia.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setErrorMessage("");

      const { data, error } = await client
        .from("tapeat_orders")
        .select(ORDER_SELECT)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      setOrders((data ?? []) as Order[]);
    } catch (error) {
      console.error("Gagal mengambil pesanan:", error);
      setErrorMessage("Data pesanan belum berhasil dimuat. Silakan coba lagi.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    const client = supabase;

    if (!isSupabaseConfigured || !client) return;

    try {
      setAnalyticsError("");

      const startDate = getStartOfDay(new Date());
      startDate.setDate(startDate.getDate() - 6);

      const { data, error } = await client
        .from("tapeat_orders")
        .select("id, total_amount, created_at")
        .eq("order_status", "completed")
        .eq("payment_status", "paid")
        .gte("created_at", startDate.toISOString())
        .order("created_at", { ascending: true });

      if (error) throw error;

      const validOrders = (data ?? []) as SalesOrder[];
      setSalesOrders(validOrders);

      if (validOrders.length === 0) {
        setSalesItems([]);
        return;
      }

      const orderIds = validOrders.map((order) => order.id);

      const { data: itemData, error: itemError } = await client
        .from("tapeat_order_items")
        .select("order_id, menu_name, quantity, unit_price, line_total")
        .in("order_id", orderIds);

      if (itemError) throw itemError;

      setSalesItems((itemData ?? []) as SalesItem[]);
    } catch (error) {
      console.error("Gagal mengambil analitik:", error);
      setAnalyticsError(
        "Analitik belum berhasil dimuat. Periksa akses data Supabase.",
      );
      setSalesOrders([]);
      setSalesItems([]);
    }
  }, []);

  const refreshDashboard = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadOrders(), loadAnalytics()]);
    setRefreshing(false);
  }, [loadOrders, loadAnalytics]);

  const openOrderDetail = useCallback(async (order: Order) => {
    const client = supabase;

    setSelectedOrder(order);
    setSelectedOrderItems([]);
    setDetailError("");
    setDetailVisible(true);

    if (!isSupabaseConfigured || !client) {
      setDetailError("Konfigurasi Supabase belum tersedia.");
      return;
    }

    setDetailLoading(true);

    try {
      const { data, error } = await client
        .from("tapeat_order_items")
        .select("id, menu_name, menu_emoji, quantity, unit_price, line_total")
        .eq("order_id", order.id);

      if (error) throw error;

      setSelectedOrderItems((data ?? []) as OrderItem[]);
    } catch (error) {
      console.error("Gagal mengambil detail pesanan:", error);
      setDetailError(
        "Detail pesanan belum berhasil dimuat. Silakan coba lagi.",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const updateOrderStatus = useCallback(
    async (action: string, confirmation: string) => {
      const client = supabase;

      if (!client || !selectedOrder || updatingStatus) return;

      Alert.alert("Konfirmasi", confirmation, [
        { text: "Batal", style: "cancel" },
        {
          text: "Ya, lanjutkan",
          onPress: async () => {
            try {
              setUpdatingStatus(true);

              const { error } = await client.rpc("admin_update_tapeat_order", {
                p_order_id: selectedOrder.id,
                p_action: action,
              });

              if (error) throw error;

              const { data, error: fetchError } = await client
                .from("tapeat_orders")
                .select(ORDER_SELECT)
                .eq("id", selectedOrder.id)
                .single();

              if (fetchError) throw fetchError;

              setSelectedOrder(data as Order);

              await Promise.all([loadOrders(), loadAnalytics()]);

              Alert.alert("Berhasil", "Status pesanan berhasil diperbarui.");
            } catch (error) {
              console.error("Gagal memperbarui status:", error);
              Alert.alert(
                "Gagal",
                "Status pesanan belum berhasil diperbarui. Periksa fungsi RPC Supabase dan izin akses admin.",
              );
            } finally {
              setUpdatingStatus(false);
            }
          },
        },
      ]);
    },
    [selectedOrder, updatingStatus, loadOrders, loadAnalytics],
  );

  const statistics = useMemo(() => {
    const waiting = orders.filter(
      (order) => getFilterStatus(order.order_status) === "waiting",
    ).length;

    const processing = orders.filter(
      (order) => getFilterStatus(order.order_status) === "processing",
    ).length;

    const ready = orders.filter(
      (order) => getFilterStatus(order.order_status) === "ready",
    ).length;

    const completed = orders.filter(
      (order) => getFilterStatus(order.order_status) === "completed",
    ).length;

    const paid = orders.filter((order) => isPaid(order.payment_status)).length;
    const unpaid = orders.length - paid;

    return {
      total: orders.length,
      waiting,
      processing,
      ready,
      completed,
      paid,
      unpaid,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const keyword = searchQuery.toLowerCase().trim();

    return orders.filter((order) => {
      const matchesStatus =
        activeFilter === "all" ||
        getFilterStatus(order.order_status) === activeFilter;

      const matchesPayment =
        paymentFilter === "all" ||
        (paymentFilter === "paid" && isPaid(order.payment_status)) ||
        (paymentFilter === "unpaid" && !isPaid(order.payment_status));

      const matchesSearch =
        !keyword ||
        (order.order_code ?? "").toLowerCase().includes(keyword) ||
        (order.customer_name ?? "").toLowerCase().includes(keyword) ||
        String(order.table_number ?? "")
          .toLowerCase()
          .includes(keyword);

      return matchesStatus && matchesPayment && matchesSearch;
    });
  }, [orders, activeFilter, paymentFilter, searchQuery]);

  const salesAnalytics = useMemo(() => {
    const totalRevenue = salesOrders.reduce(
      (sum, order) => sum + (order.total_amount ?? 0),
      0,
    );

    const totalTransactions = salesOrders.length;
    const menuMap = new Map<string, { quantity: number; revenue: number }>();

    salesItems.forEach((item) => {
      const name = item.menu_name || "Menu";
      const quantity = item.quantity ?? 0;

      const current = menuMap.get(name) ?? {
        quantity: 0,
        revenue: 0,
      };

      current.quantity += quantity;
      current.revenue += item.line_total ?? (item.unit_price ?? 0) * quantity;

      menuMap.set(name, current);
    });

    const topMenus = Array.from(menuMap.entries())
      .map(([name, value]) => ({ name, ...value }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const dailySales = Array.from({ length: 7 }, (_, index) => {
      const date = getStartOfDay(new Date());
      date.setDate(date.getDate() - (6 - index));

      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const revenue = salesOrders
        .filter((order) => {
          if (!order.created_at) return false;

          const created = new Date(order.created_at);
          return created >= date && created < nextDate;
        })
        .reduce((sum, order) => sum + (order.total_amount ?? 0), 0);

      return {
        label: date.toLocaleDateString("id-ID", {
          weekday: "short",
        }),
        revenue,
      };
    });

    return {
      totalRevenue,
      totalTransactions,
      averageTransaction:
        totalTransactions > 0 ? totalRevenue / totalTransactions : 0,
      topMenus,
      dailySales,
    };
  }, [salesOrders, salesItems]);

  const maxDailyRevenue = Math.max(
    ...salesAnalytics.dailySales.map((day) => day.revenue),
    1,
  );

  useEffect(() => {
    if (roleLoading) return;

    if (!session) {
      router.replace("/auth");
      return;
    }

    if (role !== "admin") {
      router.replace("/");
      return;
    }

    loadOrders();
    loadAnalytics();
  }, [session, role, roleLoading, router, loadOrders, loadAnalytics]);

  const handleLogout = async () => {
    const performLogout = async () => {
      try {
        const error = await signOut();

        if (error) {
          console.error("Gagal logout:", error);

          if (Platform.OS === "web") {
            window.alert(`Gagal logout: ${error}`);
          } else {
            Alert.alert("Gagal Logout", error);
          }

          return;
        }

        router.replace("/auth");
      } catch (error) {
        console.error("Terjadi kesalahan saat logout:", error);

        if (Platform.OS === "web") {
          window.alert("Tidak dapat keluar dari akun.");
        } else {
          Alert.alert("Gagal", "Tidak dapat keluar dari akun.");
        }
      }
    };

    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        "Apakah kamu yakin ingin keluar dari akun admin?",
      );

      if (confirmed) {
        await performLogout();
      }

      return;
    }

    Alert.alert(
      "Keluar dari akun?",
      "Apakah kamu yakin ingin keluar dari akun admin?",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Keluar",
          style: "destructive",
          onPress: () => {
            void performLogout();
          },
        },
      ],
    );
  };

  if (roleLoading || (loading && !session)) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <StatusBar barStyle="dark-content" />
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Memuat halaman admin...</Text>
      </SafeAreaView>
    );
  }

  if (!session || role !== "admin") {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Memeriksa akses...</Text>
      </SafeAreaView>
    );
  }

  const renderOrderCard = (order: Order) => {
    const statusStyle = getStatusColor(order.order_status);
    const paymentStyle = getPaymentColor(order.payment_status);

    return (
      <Pressable
        key={order.id}
        style={styles.orderCard}
        onPress={() => openOrderDetail(order)}
      >
        <View style={styles.orderTop}>
          <View style={styles.orderCodeContainer}>
            <Text style={styles.orderCode}>
              {order.order_code || `Pesanan #${order.id.slice(0, 8)}`}
            </Text>
            <Text style={styles.orderDate}>{formatDate(order.created_at)}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusStyle.background },
            ]}
          >
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {getStatusLabel(order.order_status)}
            </Text>
          </View>
        </View>

        <View style={styles.orderDivider} />

        <View style={styles.orderInfoRow}>
          <Text style={styles.orderInfoLabel}>Nama pembeli</Text>
          <Text style={styles.orderInfoValue}>
            {order.customer_name || "Pembeli"}
          </Text>
        </View>

        <View style={styles.orderInfoRow}>
          <Text style={styles.orderInfoLabel}>Nomor meja</Text>
          <Text style={styles.orderInfoValue}>{order.table_number ?? "-"}</Text>
        </View>

        <View style={styles.orderInfoRow}>
          <Text style={styles.orderInfoLabel}>Pembayaran</Text>
          <View
            style={[
              styles.paymentBadge,
              { backgroundColor: paymentStyle.background },
            ]}
          >
            <Text style={[styles.paymentText, { color: paymentStyle.text }]}>
              {getPaymentLabel(order.payment_status)}
            </Text>
          </View>
        </View>

        <View style={styles.orderTotalRow}>
          <Text style={styles.totalLabel}>Total pesanan</Text>
          <Text style={styles.totalValue}>
            {formatCurrency(order.total_amount)}
          </Text>
        </View>

        <Text style={styles.detailHint}>Ketuk untuk melihat detail →</Text>
      </Pressable>
    );
  };

  const renderOrdersContent = (items: Order[]) => {
    if (errorMessage) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Belum dapat memuat pesanan</Text>
          <Text style={styles.emptySubtitle}>{errorMessage}</Text>
          <Pressable style={styles.retryButton} onPress={refreshDashboard}>
            <Text style={styles.retryButtonText}>Coba lagi</Text>
          </Pressable>
        </View>
      );
    }

    if (items.length === 0) {
      const hasFilter =
        searchQuery.trim().length > 0 ||
        activeFilter !== "all" ||
        paymentFilter !== "all";

      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>♡</Text>
          <Text style={styles.emptyTitle}>
            {hasFilter ? "Pesanan tidak ditemukan" : "Belum ada pesanan"}
          </Text>
          <Text style={styles.emptySubtitle}>
            {hasFilter
              ? "Coba ubah kata pencarian atau filter yang digunakan."
              : "Pesanan pembeli akan muncul di halaman ini."}
          </Text>

          {hasFilter && (
            <Pressable
              style={styles.retryButton}
              onPress={() => {
                setSearchQuery("");
                setActiveFilter("all");
                setPaymentFilter("all");
              }}
            >
              <Text style={styles.retryButtonText}>Reset Filter</Text>
            </Pressable>
          )}
        </View>
      );
    }

    return <>{items.map(renderOrderCard)}</>;
  };

  const renderAnalytics = () => (
    <View style={styles.analyticsSection}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Analitik Penjualan</Text>
        <Text style={styles.sectionSubtitle}>7 hari terakhir</Text>
      </View>

      {analyticsError ? (
        <View style={styles.analyticsErrorCard}>
          <Text style={styles.analyticsErrorText}>{analyticsError}</Text>
          <Pressable onPress={loadAnalytics}>
            <Text style={styles.seeAll}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.revenueCard}>
            <Text style={styles.revenueLabel}>Total Omzet</Text>
            <Text style={styles.revenueValue}>
              {formatCurrency(salesAnalytics.totalRevenue)}
            </Text>
            <Text style={styles.revenueCaption}>
              {salesAnalytics.totalTransactions} transaksi lunas dan selesai
            </Text>
          </View>

          <View style={styles.analyticsStats}>
            <View style={styles.analyticsSmallCard}>
              <Text style={styles.analyticsSmallLabel}>Transaksi berhasil</Text>
              <Text style={styles.analyticsSmallValue}>
                {salesAnalytics.totalTransactions}
              </Text>
            </View>

            <View style={styles.analyticsSmallCard}>
              <Text style={styles.analyticsSmallLabel}>
                Rata-rata transaksi
              </Text>
              <Text style={styles.analyticsSmallValue}>
                {formatCurrency(salesAnalytics.averageTransaction)}
              </Text>
            </View>
          </View>

          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsCardTitle}>Grafik Omzet Harian</Text>

            <View style={styles.chartContainer}>
              {salesAnalytics.dailySales.map((day, index) => (
                <View key={index} style={styles.chartColumn}>
                  <Text style={styles.chartValue}>
                    {day.revenue > 0
                      ? `${Math.round(day.revenue / 1000)}k`
                      : "-"}
                  </Text>

                  <View style={styles.chartBarBackground}>
                    <View
                      style={[
                        styles.chartBar,
                        {
                          height:
                            day.revenue > 0
                              ? `${Math.max(
                                  (day.revenue / maxDailyRevenue) * 100,
                                  5,
                                )}%`
                              : "0%",
                        },
                      ]}
                    />
                  </View>

                  <Text style={styles.chartLabel}>{day.label}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.chartFootnote}>
              Nilai omzet dalam ribuan rupiah.
            </Text>
          </View>

          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsCardTitle}>5 Menu Terlaris</Text>

            {salesAnalytics.topMenus.length === 0 ? (
              <Text style={styles.analyticsEmpty}>
                Belum ada data menu terjual pada periode ini.
              </Text>
            ) : (
              salesAnalytics.topMenus.map((menu, index) => (
                <View key={menu.name} style={styles.topMenuRow}>
                  <View style={styles.menuRank}>
                    <Text style={styles.menuRankText}>{index + 1}</Text>
                  </View>

                  <View style={styles.menuInfo}>
                    <Text style={styles.menuName} numberOfLines={1}>
                      {menu.name}
                    </Text>
                    <Text style={styles.menuQuantity}>
                      Terjual {menu.quantity} item
                    </Text>
                  </View>

                  <Text style={styles.menuRevenue}>
                    {formatCurrency(menu.revenue)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </View>
  );

  const renderHome = () => (
    <>
      <View style={styles.welcomeBanner}>
        <View style={styles.bannerTextContainer}>
          <Text style={styles.bannerEyebrow}>TAPEAT ADMIN</Text>
          <Text style={styles.bannerTitle}>Selamat datang!</Text>
          <Text style={styles.bannerSubtitle}>
            Pantau dan kelola pesanan kantinmu di sini.
          </Text>
        </View>
        <Text style={styles.bannerDecoration}>♡</Text>
      </View>

      {renderAnalytics()}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Ringkasan Pesanan</Text>
        <Text style={styles.sectionSubtitle}>50 pesanan terbaru</Text>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total Pesanan</Text>
          <Text style={styles.statNumber}>{statistics.total}</Text>
          <Text style={styles.statCaption}>Pesanan tercatat</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Menunggu</Text>
          <Text style={styles.statNumber}>{statistics.waiting}</Text>
          <Text style={styles.statCaption}>Perlu diperhatikan</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Diproses</Text>
          <Text style={styles.statNumber}>{statistics.processing}</Text>
          <Text style={styles.statCaption}>Sedang disiapkan</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Siap Diantar</Text>
          <Text style={styles.statNumber}>{statistics.ready}</Text>
          <Text style={styles.statCaption}>Menunggu diantar</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Pembayaran Lunas</Text>
          <Text style={styles.statNumber}>{statistics.paid}</Text>
          <Text style={styles.statCaption}>Sudah dibayar</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Belum Lunas</Text>
          <Text style={styles.statNumber}>{statistics.unpaid}</Text>
          <Text style={styles.statCaption}>Perlu pembayaran</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Pesanan Terbaru</Text>
        <Pressable onPress={() => setActiveTab("orders")}>
          <Text style={styles.seeAll}>Lihat semua</Text>
        </Pressable>
      </View>

      {renderOrdersContent(orders.slice(0, 3))}
    </>
  );

  const renderOrders = () => (
    <>
      <View style={styles.pageHeading}>
        <Text style={styles.pageTitle}>Daftar Pesanan</Text>
        <Text style={styles.pageSubtitle}>
          Pantau dan cari pesanan yang masuk ke TapEat.
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Cari kode, nama pembeli, atau meja..."
          placeholderTextColor={COLORS.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />

        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery("")}>
            <Text style={styles.clearSearch}>✕</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.filterHeading}>Status Pesanan</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterContainer}
      >
        {FILTERS.map((filter) => {
          const selected = activeFilter === filter.value;

          return (
            <Pressable
              key={filter.value}
              onPress={() => setActiveFilter(filter.value)}
              style={[
                styles.filterButton,
                selected && styles.filterButtonActive,
              ]}
            >
              <Text
                style={[styles.filterText, selected && styles.filterTextActive]}
              >
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.filterHeading}>Status Pembayaran</Text>

      <View style={styles.paymentFilterContainer}>
        {PAYMENT_FILTERS.map((filter) => {
          const selected = paymentFilter === filter.value;

          return (
            <Pressable
              key={filter.value}
              onPress={() => setPaymentFilter(filter.value)}
              style={[
                styles.paymentFilterButton,
                selected && styles.paymentFilterButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.paymentFilterText,
                  selected && styles.paymentFilterTextActive,
                ]}
              >
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.orderListHeading}>
        <Text style={styles.sectionTitle}>Hasil Pesanan</Text>
        <Text style={styles.orderCount}>
          {filteredOrders.length} dari {orders.length}
        </Text>
      </View>

      {renderOrdersContent(filteredOrders)}
    </>
  );

  const renderScan = () => (
    <AdminOrderScanner onOrderUpdated={refreshDashboard} />
  );

  const renderProfile = () => (
    <>
      <View style={styles.pageHeading}>
        <Text style={styles.pageTitle}>Profil Admin</Text>
        <Text style={styles.pageSubtitle}>
          Informasi akun pengelola TapEat.
        </Text>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>A</Text>
        </View>

        <Text style={styles.profileName}>Administrator</Text>
        <Text style={styles.profileRole}>Admin TapEat</Text>

        <View style={styles.profileDivider} />

        <View style={styles.profileInfoRow}>
          <Text style={styles.profileInfoLabel}>Email</Text>
          <Text style={styles.profileInfoValue}>
            {session.user.email || "-"}
          </Text>
        </View>

        <View style={styles.profileInfoRow}>
          <Text style={styles.profileInfoLabel}>Role</Text>
          <Text style={styles.profileInfoValue}>Administrator</Text>
        </View>
      </View>

      <Pressable style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutButtonText}>Keluar dari Akun</Text>
      </Pressable>
    </>
  );

  const renderOrderActions = () => {
    if (!selectedOrder) return null;

    const paymentStatus = normalizeStatus(selectedOrder.payment_status);
    const orderStatus = normalizeStatus(selectedOrder.order_status);
    const paymentMethod = normalizeStatus(selectedOrder.payment_method);

    if (orderStatus === "completed" || orderStatus === "cancelled") {
      return (
        <Text style={styles.actionDescription}>
          Pesanan ini sudah tidak memerlukan tindakan lebih lanjut.
        </Text>
      );
    }

    if (paymentStatus !== "paid" && paymentMethod === "cash") {
      return (
        <Pressable
          disabled={updatingStatus}
          style={[
            styles.actionButton,
            updatingStatus && styles.actionButtonDisabled,
          ]}
          onPress={() =>
            updateOrderStatus(
              "confirm_payment",
              "Pastikan pembeli sudah membayar tunai di kasir.",
            )
          }
        >
          <Text style={styles.actionButtonText}>
            {updatingStatus ? "Memproses..." : "Konfirmasi Pembayaran"}
          </Text>
        </Pressable>
      );
    }

    if (
      paymentStatus === "paid" &&
      (orderStatus === "awaiting_cashier_payment" ||
        orderStatus === "awaiting_payment")
    ) {
      return (
        <Pressable
          disabled={updatingStatus}
          style={[
            styles.actionButton,
            updatingStatus && styles.actionButtonDisabled,
          ]}
          onPress={() =>
            updateOrderStatus(
              "start_preparing",
              "Mulai proses memasak pesanan?",
            )
          }
        >
          <Text style={styles.actionButtonText}>
            {updatingStatus ? "Memproses..." : "Mulai Memasak"}
          </Text>
        </Pressable>
      );
    }

    if (orderStatus === "preparing") {
      return (
        <Pressable
          disabled={updatingStatus}
          style={[
            styles.actionButton,
            updatingStatus && styles.actionButtonDisabled,
          ]}
          onPress={() =>
            updateOrderStatus(
              "mark_ready",
              "Tandai makanan sudah siap diantar?",
            )
          }
        >
          <Text style={styles.actionButtonText}>
            {updatingStatus ? "Memproses..." : "Pesanan Siap Diantar"}
          </Text>
        </Pressable>
      );
    }

    if (orderStatus === "ready") {
      return (
        <Pressable
          disabled={updatingStatus}
          style={[
            styles.actionButton,
            updatingStatus && styles.actionButtonDisabled,
          ]}
          onPress={() =>
            updateOrderStatus("complete", "Konfirmasi pesanan sudah selesai?")
          }
        >
          <Text style={styles.actionButtonText}>
            {updatingStatus ? "Memproses..." : "Selesaikan Pesanan"}
          </Text>
        </Pressable>
      );
    }

    if (paymentStatus !== "paid" && paymentMethod !== "cash") {
      return (
        <Text style={styles.actionDescription}>
          Pembayaran online belum lunas. Status pembayaran perlu diperbarui
          melalui proses pembayaran.
        </Text>
      );
    }

    return (
      <Text style={styles.actionDescription}>
        Belum ada tindakan yang tersedia untuk status pesanan ini.
      </Text>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.topBar}>
        <View>
          <Text style={styles.brandName}>TapEat</Text>
          <Text style={styles.brandSubtitle}>ADMIN DASHBOARD</Text>
        </View>

        <View style={styles.adminBadge}>
          <Text style={styles.adminBadgeText}>Admin</Text>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshDashboard}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {activeTab === "home" && renderHome()}
        {activeTab === "orders" && renderOrders()}
        {activeTab === "scan" && renderScan()}
        {activeTab === "profile" && renderProfile()}
      </ScrollView>

      <View style={styles.bottomNavigation}>
        <NavItem
          label="Home"
          symbol="⌂"
          active={activeTab === "home"}
          onPress={() => setActiveTab("home")}
        />

        <NavItem
          label="Pesanan"
          symbol="▤"
          active={activeTab === "orders"}
          onPress={() => setActiveTab("orders")}
        />

        <NavItem
          label="Scan QR"
          symbol="▦"
          active={activeTab === "scan"}
          onPress={() => setActiveTab("scan")}
        />

        <NavItem
          label="Profil"
          symbol="○"
          active={activeTab === "profile"}
          onPress={() => setActiveTab("profile")}
        />
      </View>

      <Modal
        visible={detailVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!updatingStatus) setDetailVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.detailModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeadingText}>
                <Text style={styles.modalTitle}>Detail Pesanan</Text>
                <Text style={styles.modalSubtitle}>
                  {selectedOrder?.order_code ||
                    (selectedOrder
                      ? `Pesanan #${selectedOrder.id.slice(0, 8)}`
                      : "Pesanan TapEat")}
                </Text>
              </View>

              <Pressable
                style={styles.modalCloseButton}
                onPress={() => {
                  if (!updatingStatus) setDetailVisible(false);
                }}
                hitSlop={10}
                disabled={updatingStatus}
              >
                <Text style={styles.modalClose}>✕</Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
            >
              {selectedOrder && (
                <>
                  <View style={styles.detailInfoCard}>
                    <Text style={styles.detailSectionTitle}>
                      Informasi Pembeli
                    </Text>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Nama pembeli</Text>
                      <Text style={styles.detailValue}>
                        {selectedOrder.customer_name || "Pembeli"}
                      </Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Nomor meja</Text>
                      <Text style={styles.detailValue}>
                        {selectedOrder.table_number ?? "-"}
                      </Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Tanggal pesanan</Text>
                      <Text style={styles.detailValue}>
                        {formatDate(selectedOrder.created_at)}
                      </Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Metode pembayaran</Text>
                      <Text style={styles.detailValue}>
                        {selectedOrder.payment_method || "-"}
                      </Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Status pesanan</Text>
                      <Text
                        style={[
                          styles.detailValue,
                          {
                            color: getStatusColor(selectedOrder.order_status)
                              .text,
                          },
                        ]}
                      >
                        {getStatusLabel(selectedOrder.order_status)}
                      </Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Status pembayaran</Text>
                      <Text
                        style={[
                          styles.detailValue,
                          {
                            color: getPaymentColor(selectedOrder.payment_status)
                              .text,
                          },
                        ]}
                      >
                        {getPaymentLabel(selectedOrder.payment_status)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailInfoCard}>
                    <Text style={styles.detailSectionTitle}>
                      Daftar Menu Pesanan
                    </Text>

                    {detailLoading ? (
                      <View style={styles.detailLoading}>
                        <ActivityIndicator
                          size="large"
                          color={COLORS.primary}
                        />
                        <Text style={styles.detailLoadingText}>
                          Memuat detail menu...
                        </Text>
                      </View>
                    ) : detailError ? (
                      <View style={styles.detailErrorContainer}>
                        <Text style={styles.detailErrorText}>
                          {detailError}
                        </Text>
                        <Pressable
                          style={styles.retryButton}
                          onPress={() => openOrderDetail(selectedOrder)}
                        >
                          <Text style={styles.retryButtonText}>Coba lagi</Text>
                        </Pressable>
                      </View>
                    ) : selectedOrderItems.length === 0 ? (
                      <Text style={styles.analyticsEmpty}>
                        Belum ada detail item untuk pesanan ini.
                      </Text>
                    ) : (
                      selectedOrderItems.map((item) => (
                        <View key={item.id} style={styles.detailMenuRow}>
                          <View style={styles.detailMenuInfo}>
                            <Text style={styles.detailMenuName}>
                              {item.menu_emoji || "🍽️"}{" "}
                              {item.menu_name || "Menu"}
                            </Text>
                            <Text style={styles.detailMenuQuantity}>
                              {(item.quantity ?? 0).toLocaleString("id-ID")} ×{" "}
                              {formatCurrency(item.unit_price)}
                            </Text>
                          </View>

                          <Text style={styles.detailMenuPrice}>
                            {formatCurrency(
                              item.line_total ??
                                (item.unit_price ?? 0) * (item.quantity ?? 0),
                            )}
                          </Text>
                        </View>
                      ))
                    )}

                    <View style={styles.detailTotalRow}>
                      <Text style={styles.detailTotalLabel}>
                        Total Pembayaran
                      </Text>
                      <Text style={styles.detailTotalValue}>
                        {formatCurrency(selectedOrder.total_amount)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.actionContainer}>
                    <Text style={styles.detailSectionTitle}>
                      Tindakan Pesanan
                    </Text>
                    {renderOrderActions()}
                  </View>
                </>
              )}
            </ScrollView>

            <Pressable
              disabled={updatingStatus}
              style={[
                styles.modalDoneButton,
                updatingStatus && styles.actionButtonDisabled,
              ]}
              onPress={() => setDetailVisible(false)}
            >
              <Text style={styles.modalDoneText}>Tutup Detail</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function NavItem({
  label,
  symbol,
  active,
  onPress,
}: {
  label: string;
  symbol: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.navItem} onPress={onPress}>
      <Text style={[styles.navSymbol, active && styles.navSymbolActive]}>
        {symbol}
      </Text>
      <Text style={[styles.navLabel, active && styles.navLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: { marginTop: 12, color: COLORS.muted, fontSize: 13 },
  topBar: {
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 15,
    backgroundColor: COLORS.background,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brandName: {
    fontSize: 25,
    fontWeight: "800",
    color: COLORS.primaryDark,
    letterSpacing: -0.8,
  },
  brandSubtitle: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    color: COLORS.muted,
    marginTop: 1,
  },
  adminBadge: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  adminBadgeText: {
    color: COLORS.primaryDark,
    fontWeight: "600",
    fontSize: 11,
  },
  content: { flex: 1 },
  contentContainer: { paddingHorizontal: 20, paddingBottom: 28 },
  welcomeBanner: {
    minHeight: 145,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 20,
    padding: 20,
    marginBottom: 25,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  bannerTextContainer: { flex: 1 },
  bannerEyebrow: {
    color: "#F8E9EF",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 9,
  },
  bannerTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 6,
  },
  bannerSubtitle: {
    color: "#F8E9EF",
    fontSize: 11,
    lineHeight: 17,
    maxWidth: 235,
  },
  bannerDecoration: {
    fontSize: 65,
    color: "#E9C8D5",
    opacity: 0.65,
    marginLeft: 5,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },
  sectionSubtitle: { color: COLORS.muted, fontSize: 10 },
  analyticsSection: { marginBottom: 25 },
  revenueCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 17,
    padding: 18,
    marginBottom: 11,
  },
  revenueLabel: { color: "#F8E9EF", fontSize: 11 },
  revenueValue: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "800",
    marginTop: 8,
  },
  revenueCaption: { color: "#F8E9EF", fontSize: 10, marginTop: 5 },
  analyticsStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  analyticsSmallCard: {
    width: "48.2%",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
  },
  analyticsSmallLabel: { fontSize: 10, color: COLORS.muted },
  analyticsSmallValue: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: "800",
    marginTop: 8,
  },
  analyticsCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 15,
    marginBottom: 11,
  },
  analyticsCardTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 15,
  },
  analyticsErrorCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 15,
    gap: 10,
  },
  analyticsErrorText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 17,
  },
  chartContainer: {
    height: 145,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
  },
  chartColumn: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  chartValue: { fontSize: 8, color: COLORS.muted, marginBottom: 5 },
  chartBarBackground: {
    width: "48%",
    height: 90,
    justifyContent: "flex-end",
    backgroundColor: COLORS.primaryLight,
    borderRadius: 7,
    overflow: "hidden",
  },
  chartBar: {
    width: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 7,
  },
  chartLabel: { fontSize: 9, color: COLORS.muted, marginTop: 7 },
  chartFootnote: { fontSize: 9, color: COLORS.muted, marginTop: 10 },
  analyticsEmpty: {
    fontSize: 11,
    color: COLORS.muted,
    paddingVertical: 8,
  },
  topMenuRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  menuRank: {
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  menuRankText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.primaryDark,
  },
  menuInfo: { flex: 1, marginLeft: 10, marginRight: 8 },
  menuName: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.text,
  },
  menuQuantity: { fontSize: 9, color: COLORS.muted, marginTop: 4 },
  menuRevenue: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.primaryDark,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 26,
  },
  statCard: {
    width: "48.2%",
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: "500",
  },
  statNumber: {
    fontSize: 27,
    color: COLORS.primaryDark,
    fontWeight: "800",
    marginTop: 8,
  },
  statCaption: { fontSize: 10, color: COLORS.muted, marginTop: 3 },
  seeAll: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primaryDark,
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  orderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  orderCodeContainer: { flex: 1 },
  orderCode: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  orderDate: { color: COLORS.muted, fontSize: 10, marginTop: 5 },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
    maxWidth: "55%",
  },
  statusText: {
    fontSize: 9,
    fontWeight: "700",
    textAlign: "center",
  },
  orderDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 13,
  },
  orderInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 9,
  },
  orderInfoLabel: { fontSize: 11, color: COLORS.muted },
  orderInfoValue: {
    fontSize: 11,
    color: COLORS.text,
    fontWeight: "600",
    maxWidth: "60%",
    textAlign: "right",
  },
  paymentBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  paymentText: { fontSize: 10, fontWeight: "700" },
  orderTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    marginTop: 3,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: { fontSize: 11, color: COLORS.muted },
  totalValue: {
    fontSize: 14,
    color: COLORS.primaryDark,
    fontWeight: "800",
  },
  detailHint: {
    color: COLORS.primaryDark,
    fontSize: 10,
    fontWeight: "600",
    textAlign: "right",
    marginTop: 12,
  },
  pageHeading: { marginTop: 8, marginBottom: 20 },
  pageTitle: {
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.text,
  },
  pageSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 5 },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 18,
    height: 49,
  },
  searchIcon: {
    fontSize: 23,
    color: COLORS.primaryDark,
    marginRight: 9,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 11,
    paddingVertical: 0,
  },
  clearSearch: { fontSize: 15, color: COLORS.muted, padding: 5 },
  filterHeading: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 10,
  },
  filterContainer: { paddingBottom: 17, gap: 8 },
  filterButton: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: 9,
  },
  filterButtonActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  filterText: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: "600",
  },
  filterTextActive: { color: "#FFFFFF" },
  paymentFilterContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  paymentFilterButton: {
    flex: 1,
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 5,
  },
  paymentFilterButtonActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  paymentFilterText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  paymentFilterTextActive: {
    color: COLORS.primaryDark,
    fontWeight: "800",
  },
  orderListHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },
  orderCount: { fontSize: 10, color: COLORS.muted },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 25,
    alignItems: "center",
    marginBottom: 15,
  },
  emptyIcon: { fontSize: 35, color: COLORS.primary, marginBottom: 10 },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 17,
    marginTop: 7,
  },
  retryButton: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 15,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: "center",
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 27,
    fontWeight: "800",
    color: COLORS.primaryDark,
  },
  profileName: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
  },
  profileRole: { color: COLORS.muted, fontSize: 11, marginTop: 5 },
  profileDivider: {
    width: "100%",
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 19,
  },
  profileInfoRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 13,
    gap: 10,
  },
  profileInfoLabel: { color: COLORS.muted, fontSize: 11 },
  profileInfoValue: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "600",
    flexShrink: 1,
    textAlign: "right",
  },
  logoutButton: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.danger,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    marginTop: 18,
  },
  logoutButtonText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: "700",
  },
  bottomNavigation: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    paddingBottom: 8,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  navSymbol: { fontSize: 21, color: COLORS.muted },
  navSymbolActive: {
    color: COLORS.primaryDark,
    fontWeight: "800",
  },
  navLabel: {
    fontSize: 9,
    color: COLORS.muted,
    fontWeight: "500",
  },
  navLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: "800",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(40, 20, 30, 0.45)",
    justifyContent: "flex-end",
  },
  detailModal: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 20,
    paddingBottom: 28,
    maxHeight: "88%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  modalHeadingText: { flex: 1 },
  modalTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
  },
  modalSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },
  modalCloseButton: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  modalClose: {
    color: COLORS.primaryDark,
    fontSize: 17,
    fontWeight: "700",
  },
  modalScrollContent: { paddingBottom: 5 },
  detailInfoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 13,
  },
  detailSectionTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 14,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
    gap: 12,
  },
  detailLabel: {
    color: COLORS.muted,
    fontSize: 11,
    flex: 1,
  },
  detailValue: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "right",
    flex: 1,
  },
  detailLoading: {
    alignItems: "center",
    paddingVertical: 25,
  },
  detailLoadingText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 10,
  },
  detailErrorContainer: {
    alignItems: "center",
    paddingVertical: 10,
  },
  detailErrorText: {
    color: COLORS.danger,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
  },
  detailMenuRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  detailMenuInfo: { flex: 1 },
  detailMenuName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  detailMenuQuantity: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },
  detailMenuPrice: {
    color: COLORS.primaryDark,
    fontSize: 11,
    fontWeight: "800",
  },
  detailTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 16,
    marginTop: 5,
    gap: 10,
  },
  detailTotalLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  detailTotalValue: {
    color: COLORS.primaryDark,
    fontSize: 16,
    fontWeight: "800",
  },
  actionContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 13,
  },
  actionButton: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 10,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  actionDescription: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
  },
  modalDoneButton: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 13,
    alignItems: "center",
    paddingVertical: 14,
    marginTop: 15,
  },
  modalDoneText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
});
