import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import { sendOrderNotification } from "../services/notificationService";
import { supabase } from "../services/supabase";

type PaymentMethod = "cash";

function formatPrice(price: number): string {
  return `Rp ${price.toLocaleString("id-ID")}`;
}

export default function CheckoutScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const { items, tableNumber, itemCount, total, clearCart } = useCart();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  const [submitting, setSubmitting] = useState(false);

  // Memeriksa data sebelum membuat pesanan
  function validateCheckout(): boolean {
    if (!user?.id) {
      Alert.alert("Belum Login", "Silakan login terlebih dahulu.");
      return false;
    }

    if (!customerName.trim() || customerName.trim().length < 2) {
      Alert.alert(
        "Nama Belum Diisi",
        "Masukkan nama pemesan minimal 2 karakter.",
      );
      return false;
    }

    if (customerPhone.trim()) {
      const digits = customerPhone.replace(/\D/g, "");

      if (digits.length < 9 || digits.length > 15) {
        Alert.alert("Nomor HP Tidak Valid", "Masukkan nomor HP dengan benar.");
        return false;
      }
    }

    if (!tableNumber) {
      Alert.alert("Meja Tidak Ditemukan", "Silakan scan QR meja kembali.");
      return false;
    }

    if (items.length === 0) {
      Alert.alert("Keranjang Kosong", "Tambahkan menu sebelum checkout.");
      return false;
    }

    return true;
  }

  // Menyimpan transaksi tunai ke Supabase
  async function handleCreateOrder() {
    if (!validateCheckout()) return;

    if (!supabase) {
      Alert.alert(
        "Koneksi Tidak Tersedia",
        "Konfigurasi Supabase belum tersedia.",
      );
      return;
    }

    try {
      setSubmitting(true);

      const orderItems = items.map((item) => ({
        id: item.id,
        name: item.name,
        emoji: item.emoji,
        price: item.price,
        quantity: item.quantity,
      }));

      const { data, error } = await supabase.rpc("create_tapeat_cash_order", {
        p_customer_name: customerName.trim(),
        p_customer_phone: customerPhone.trim(),
        p_table_number: tableNumber!,
        p_items: orderItems,
      });

      if (error) {
        throw error;
      }

      // Memeriksa hasil transaksi dari database
      const order = data as {
        order_id: string;
        order_code: string;
        table_number: string;
        total_amount: number;
        payment_method: string;
        payment_status: string;
        order_status: string;
      };

      if (!order?.order_id || !order?.order_code) {
        throw new Error("Data pesanan tidak lengkap dari server.");
      }

      // Menyimpan data struk untuk halaman berikutnya
      const receiptItems = JSON.stringify(orderItems);

      // Keranjang dikosongkan setelah transaksi berhasil
      clearCart();

      // Mengirim notifikasi pesanan berhasil
      // Jika notifikasi gagal, transaksi tetap dilanjutkan.
      try {
        await sendOrderNotification(order.order_id, order.order_code);
      } catch (notificationError) {
        console.error("Gagal mengirim notifikasi:", notificationError);
      }

      // Berpindah ke halaman struk
      router.replace({
        pathname: "/order-receipt" as any,
        params: {
          orderId: order.order_id,
          orderCode: order.order_code,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          tableNumber: order.table_number,
          totalAmount: String(order.total_amount),
          paymentMethod: order.payment_method,
          paymentStatus: order.payment_status,
          orderStatus: order.order_status,
          items: receiptItems,
        },
      } as any);
    } catch (error) {
      console.error("Gagal membuat pesanan:", error);

      Alert.alert(
        "Pesanan Gagal Dibuat",
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menyimpan pesanan.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>TAPEAT • PEMESANAN</Text>

        <Text style={styles.title}>Checkout</Text>

        <Text style={styles.description}>
          Lengkapi informasi pemesan dan periksa kembali pesanan sebelum
          dikonfirmasi.
        </Text>

        {/* INFORMASI PEMESAN */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Informasi Pemesan</Text>

          <Text style={styles.label}>Nama Pemesan *</Text>

          <TextInput
            style={styles.input}
            placeholder="Masukkan nama pemesan"
            value={customerName}
            onChangeText={setCustomerName}
            autoCapitalize="words"
            editable={!submitting}
            maxLength={100}
          />

          <Text style={styles.label}>
            Nomor HP
            <Text style={styles.optional}> (Opsional)</Text>
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Contoh: 081234567890"
            value={customerPhone}
            onChangeText={setCustomerPhone}
            keyboardType="phone-pad"
            editable={!submitting}
            maxLength={16}
          />
        </View>

        {/* INFORMASI MEJA */}
        <View style={styles.tableCard}>
          <Text style={styles.tableCaption}>NOMOR MEJA</Text>

          <Text style={styles.tableNumber}>Meja {tableNumber ?? "-"}</Text>

          <Text style={styles.tableDescription}>
            Pesanan akan disiapkan untuk meja ini.
          </Text>
        </View>

        {/* RINCIAN BELANJA */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Rincian Pesanan</Text>

          {items.map((item) => (
            <View key={item.id} style={styles.orderItem}>
              <View style={styles.orderItemInfo}>
                <Text style={styles.orderItemName}>
                  {item.emoji} {item.name}
                </Text>

                <Text style={styles.orderItemQuantity}>
                  {item.quantity} × {formatPrice(item.price)}
                </Text>
              </View>

              <Text style={styles.orderItemTotal}>
                {formatPrice(item.price * item.quantity)}
              </Text>
            </View>
          ))}

          <View style={styles.divider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Jenis Menu</Text>
            <Text style={styles.summaryValue}>{items.length} jenis</Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total Item</Text>
            <Text style={styles.summaryValue}>{itemCount} item</Text>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Belanja</Text>
            <Text style={styles.totalValue}>{formatPrice(total)}</Text>
          </View>
        </View>

        {/* METODE PEMBAYARAN */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Metode Pembayaran</Text>

          <Text style={styles.paymentDescription}>
            Pilih metode pembayaran yang tersedia.
          </Text>

          {/* TUNAI */}
          <Pressable
            style={[styles.paymentOption, styles.paymentSelected]}
            onPress={() => setPaymentMethod("cash")}
            disabled={submitting}
          >
            <View style={styles.paymentIcon}>
              <Text style={{ fontSize: 23 }}>💵</Text>
            </View>

            <View style={styles.paymentInfo}>
              <Text style={styles.paymentTitle}>Tunai di Kasir</Text>

              <Text style={styles.paymentSubtitle}>
                Tunjukkan QR tiket pesanan kepada kasir.
              </Text>
            </View>

            <Text style={styles.selectedMark}>✓</Text>
          </Pressable>

          {/* QRIS */}
          <View style={styles.paymentOptionDisabled}>
            <View style={styles.paymentIconDisabled}>
              <Text style={{ fontSize: 23 }}>📱</Text>
            </View>

            <View style={styles.paymentInfo}>
              <Text style={styles.paymentTitleDisabled}>QRIS</Text>

              <Text style={styles.paymentSubtitle}>
                Pembayaran melalui bank atau e-wallet.
              </Text>

              <Text style={styles.comingSoon}>Segera tersedia</Text>
            </View>
          </View>

          {/* VIRTUAL ACCOUNT */}
          <View style={styles.paymentOptionDisabled}>
            <View style={styles.paymentIconDisabled}>
              <Text style={{ fontSize: 23 }}>🏦</Text>
            </View>

            <View style={styles.paymentInfo}>
              <Text style={styles.paymentTitleDisabled}>Virtual Account</Text>

              <Text style={styles.paymentSubtitle}>
                Transfer melalui nomor VA bank.
              </Text>

              <Text style={styles.comingSoon}>Segera tersedia</Text>
            </View>
          </View>
        </View>

        {/* INFORMASI PEMBAYARAN */}
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Informasi Pembayaran</Text>

          <Text style={styles.noticeText}>
            Untuk pembayaran tunai, sistem akan membuat kode pesanan dan tiket
            yang dapat ditunjukkan kepada kasir. Pembayaran dikonfirmasi oleh
            kasir setelah uang diterima.
          </Text>
        </View>

        {/* TOMBOL BUAT PESANAN */}
        <Pressable
          style={[styles.submitButton, submitting && styles.buttonDisabled]}
          onPress={handleCreateOrder}
          disabled={submitting || items.length === 0}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <View style={styles.submitContent}>
              <View>
                <Text style={styles.submitTitle}>Buat Pesanan</Text>

                <Text style={styles.submitSubtitle}>{formatPrice(total)}</Text>
              </View>

              <Text style={styles.submitArrow}>→</Text>
            </View>
          )}
        </Pressable>

        <Text style={styles.footer}>TapEat • Kantin Teknik UMM</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  content: {
    padding: 22,
    paddingBottom: 45,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#16A36A",
    letterSpacing: 1,
    marginBottom: 9,
  },

  title: {
    fontSize: 27,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 8,
  },

  description: {
    fontSize: 13,
    lineHeight: 21,
    color: "#64748B",
    marginBottom: 22,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 16,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 16,
  },

  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 8,
  },

  optional: {
    color: "#94A3B8",
    fontWeight: "normal",
  },

  input: {
    height: 48,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 13,
    fontSize: 14,
    color: "#172554",
    marginBottom: 17,
  },

  tableCard: {
    backgroundColor: "#EAF7EF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CDEAD7",
    padding: 18,
    marginBottom: 16,
  },

  tableCaption: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#15803D",
    letterSpacing: 0.8,
  },

  tableNumber: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#14532D",
    marginTop: 7,
  },

  tableDescription: {
    fontSize: 12,
    color: "#47745A",
    marginTop: 5,
  },

  orderItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 15,
    gap: 10,
  },

  orderItemInfo: {
    flex: 1,
  },

  orderItemName: {
    color: "#172554",
    fontSize: 13,
    fontWeight: "600",
  },

  orderItemQuantity: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 5,
  },

  orderItemTotal: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "bold",
  },

  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 8,
  },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 11,
  },

  summaryLabel: {
    color: "#64748B",
    fontSize: 13,
  },

  summaryValue: {
    color: "#334155",
    fontSize: 13,
    fontWeight: "600",
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
  },

  totalLabel: {
    color: "#172554",
    fontSize: 14,
    fontWeight: "bold",
  },

  totalValue: {
    color: "#15803D",
    fontSize: 19,
    fontWeight: "bold",
  },

  paymentDescription: {
    color: "#64748B",
    fontSize: 12,
    marginTop: -8,
    marginBottom: 16,
  },

  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 13,
    marginBottom: 11,
    gap: 12,
  },

  paymentSelected: {
    backgroundColor: "#F0FDF4",
    borderColor: "#16A36A",
    borderWidth: 1.5,
  },

  paymentOptionDisabled: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 13,
    marginBottom: 11,
    gap: 12,
    opacity: 0.7,
  },

  paymentIcon: {
    width: 43,
    height: 43,
    borderRadius: 11,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
  },

  paymentIconDisabled: {
    width: 43,
    height: 43,
    borderRadius: 11,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },

  paymentInfo: {
    flex: 1,
  },

  paymentTitle: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#14532D",
  },

  paymentTitleDisabled: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#64748B",
  },

  paymentSubtitle: {
    fontSize: 11,
    lineHeight: 17,
    color: "#64748B",
    marginTop: 4,
  },

  selectedMark: {
    color: "#16A36A",
    fontSize: 20,
    fontWeight: "bold",
  },

  comingSoon: {
    color: "#B45309",
    fontSize: 10,
    fontWeight: "bold",
    marginTop: 5,
  },

  noticeCard: {
    backgroundColor: "#EFF6FF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 18,
  },

  noticeTitle: {
    color: "#1E40AF",
    fontWeight: "bold",
    fontSize: 13,
    marginBottom: 7,
  },

  noticeText: {
    color: "#475569",
    fontSize: 12,
    lineHeight: 19,
  },

  submitButton: {
    backgroundColor: "#16A36A",
    borderRadius: 12,
    padding: 17,
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  submitContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  submitTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },

  submitSubtitle: {
    color: "#E8FFF1",
    fontSize: 12,
    marginTop: 5,
  },

  submitArrow: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "bold",
  },

  footer: {
    color: "#94A3B8",
    textAlign: "center",
    fontSize: 12,
    marginTop: 25,
  },
});
