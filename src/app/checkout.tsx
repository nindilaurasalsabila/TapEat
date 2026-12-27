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

type PaymentMethod = "cash" | "qris" | "bank_transfer";
type Bank = "bca" | "bni" | "bri" | "mandiri";

type PaymentResponse = {
  success: boolean;
  order_id: string | number;
  order_code: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  payment_bank: string | null;
  payment_reference: string | null;
  payment_qr_url: string | null;
  payment_expiry: string | null;
  biller_code: string | null;
};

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
  const [selectedBank, setSelectedBank] = useState<Bank>("bca");
  const [submitting, setSubmitting] = useState(false);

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

    if (
      items.some(
        (item) =>
          !item.id ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 99,
      )
    ) {
      Alert.alert("Pesanan Tidak Valid", "Periksa kembali jumlah menu.");
      return false;
    }

    return true;
  }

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

      let orderId: string;
      let orderCode: string;
      let orderTableNumber = String(tableNumber);
      let totalAmount = total;
      let resultPaymentMethod: string = paymentMethod;
      let paymentStatus = "pending";
      let orderStatus = "awaiting_payment";

      let paymentQrUrl: string | null = null;
      let paymentReference: string | null = null;
      let paymentBank: string | null = null;
      let paymentExpiry: string | null = null;
      let billerCode: string | null = null;

      if (paymentMethod === "cash") {
        // PEMBAYARAN TUNAI: tetap menggunakan RPC lama.
        const { data, error } = await supabase.rpc("create_tapeat_cash_order", {
          p_customer_name: customerName.trim(),
          p_customer_phone: customerPhone.trim(),
          p_table_number: tableNumber!,
          p_items: orderItems,
        });

        if (error) throw error;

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
          throw new Error("Data pesanan tunai tidak lengkap dari server.");
        }

        orderId = String(order.order_id);
        orderCode = order.order_code;
        orderTableNumber = String(order.table_number);
        totalAmount = Number(order.total_amount);
        resultPaymentMethod = order.payment_method;
        paymentStatus = order.payment_status;
        orderStatus = order.order_status;
      } else {
        // QRIS / VIRTUAL ACCOUNT: menggunakan Midtrans Edge Function.
        const requestBody: {
          customer_name: string;
          customer_phone: string;
          table_number: string;
          payment_method: "qris" | "bank_transfer";
          bank?: Bank;
          items: { id: string | number; quantity: number }[];
        } = {
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          table_number: String(tableNumber),
          payment_method: paymentMethod,
          items: items.map((item) => ({
            id: item.id,
            quantity: item.quantity,
          })),
        };

        if (paymentMethod === "bank_transfer") {
          requestBody.bank = selectedBank;
        }

        const { data, error } = await supabase.functions.invoke(
          "midtrans-create-payment",
          {
            body: requestBody,
          },
        );

        if (error) {
          let message = error.message;

          try {
            const response = await error.context?.json();
            if (response?.error) message = response.error;
          } catch {
            // Gunakan pesan error bawaan jika respons bukan JSON.
          }

          throw new Error(message || "Gagal menghubungi layanan pembayaran.");
        }

        const payment = data as PaymentResponse;

        if (!payment?.success || !payment.order_id || !payment.order_code) {
          throw new Error(
            (data as { error?: string })?.error ||
              "Respons pembayaran dari server tidak lengkap.",
          );
        }

        orderId = String(payment.order_id);
        orderCode = payment.order_code;
        totalAmount = Number(payment.total_amount);
        resultPaymentMethod = payment.payment_method || paymentMethod;
        paymentStatus = payment.payment_status || "pending";
        orderStatus = "awaiting_payment";

        paymentQrUrl = payment.payment_qr_url;
        paymentReference = payment.payment_reference;
        paymentBank = payment.payment_bank;
        paymentExpiry = payment.payment_expiry;
        billerCode = payment.biller_code;
      }

      if (!orderId || !orderCode) {
        throw new Error("Data pesanan tidak lengkap.");
      }

      // Data item untuk tampilan struk.
      const receiptItems = JSON.stringify(orderItems);

      // Kosongkan keranjang setelah pesanan berhasil dibuat.
      clearCart();

      try {
        await sendOrderNotification(orderId, orderCode);
      } catch (notificationError) {
        console.error("Gagal mengirim notifikasi:", notificationError);
      }

      router.replace({
        pathname: "/order-receipt" as any,
        params: {
          orderId,
          orderCode,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          tableNumber: orderTableNumber,
          totalAmount: String(totalAmount),
          paymentMethod: resultPaymentMethod,
          paymentStatus,
          orderStatus,
          items: receiptItems,
          paymentQrUrl: paymentQrUrl || "",
          paymentReference: paymentReference || "",
          paymentBank: paymentBank || "",
          paymentExpiry: paymentExpiry || "",
          billerCode: billerCode || "",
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

  const banks: { label: string; value: Bank }[] = [
    { label: "BCA", value: "bca" },
    { label: "BNI", value: "bni" },
    { label: "BRI", value: "bri" },
    { label: "Mandiri", value: "mandiri" },
  ];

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
        <View style={styles.header}>
          <Text style={styles.eyebrow}>TAPEAT / PEMESANAN</Text>
          <Text style={styles.title}>Checkout</Text>
          <Text style={styles.description}>
            Lengkapi informasi pemesan dan periksa kembali pesananmu sebelum
            dikonfirmasi.
          </Text>
        </View>

        {/* INFORMASI PEMESAN */}
        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.headingIcon}>
              <Text style={styles.headingEmoji}>♙</Text>
            </View>
            <View>
              <Text style={styles.sectionTitle}>Informasi Pemesan</Text>
              <Text style={styles.sectionSubtitle}>Data untuk pesananmu</Text>
            </View>
          </View>

          <Text style={styles.label}>Nama Pemesan *</Text>

          <TextInput
            style={styles.input}
            placeholder="Masukkan nama pemesan"
            placeholderTextColor="#A9959E"
            value={customerName}
            onChangeText={setCustomerName}
            autoCapitalize="words"
            editable={!submitting}
            maxLength={100}
          />

          <Text style={styles.label}>
            Nomor HP <Text style={styles.optional}>(Opsional)</Text>
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Contoh: 081234567890"
            placeholderTextColor="#A9959E"
            value={customerPhone}
            onChangeText={setCustomerPhone}
            keyboardType="phone-pad"
            editable={!submitting}
            maxLength={16}
          />
        </View>

        {/* INFORMASI MEJA */}
        <View style={styles.tableCard}>
          <View style={styles.tableIcon}>
            <Text style={styles.tableEmoji}>⌂</Text>
          </View>

          <View style={styles.tableInfo}>
            <Text style={styles.tableCaption}>PESANAN UNTUK</Text>
            <Text style={styles.tableNumber}>Meja {tableNumber ?? "-"}</Text>
            <Text style={styles.tableDescription}>
              Pesanan akan disiapkan untuk meja ini.
            </Text>
          </View>

          <View style={styles.tableBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.tableBadgeText}>Aktif</Text>
          </View>
        </View>

        {/* RINCIAN BELANJA */}
        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.headingIcon}>
              <Text style={styles.headingEmoji}>▤</Text>
            </View>
            <View>
              <Text style={styles.sectionTitle}>Rincian Pesanan</Text>
              <Text style={styles.sectionSubtitle}>Periksa menu pilihanmu</Text>
            </View>
          </View>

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
          <View style={styles.cardHeading}>
            <View style={styles.headingIcon}>
              <Text style={styles.headingEmoji}>◈</Text>
            </View>
            <View>
              <Text style={styles.sectionTitle}>Metode Pembayaran</Text>
              <Text style={styles.sectionSubtitle}>
                Pilih metode yang tersedia
              </Text>
            </View>
          </View>

          {/* TUNAI */}
          <Pressable
            style={[
              styles.paymentOption,
              paymentMethod === "cash" && styles.paymentSelected,
            ]}
            onPress={() => setPaymentMethod("cash")}
            disabled={submitting}
          >
            <View style={styles.paymentIcon}>
              <Text style={styles.paymentEmoji}>💵</Text>
            </View>

            <View style={styles.paymentInfo}>
              <Text style={styles.paymentTitle}>Tunai di Kasir</Text>
              <Text style={styles.paymentSubtitle}>
                Tunjukkan QR tiket pesanan kepada kasir.
              </Text>
            </View>

            <View
              style={[
                styles.selectedCircle,
                paymentMethod !== "cash" && styles.unselectedCircle,
              ]}
            >
              {paymentMethod === "cash" && (
                <Text style={styles.selectedMark}>✓</Text>
              )}
            </View>
          </Pressable>

          {/* QRIS */}
          <Pressable
            style={[
              styles.paymentOption,
              paymentMethod === "qris" && styles.paymentSelected,
            ]}
            onPress={() => setPaymentMethod("qris")}
            disabled={submitting}
          >
            <View style={styles.paymentIcon}>
              <Text style={styles.paymentEmoji}>📱</Text>
            </View>

            <View style={styles.paymentInfo}>
              <Text style={styles.paymentTitle}>QRIS</Text>
              <Text style={styles.paymentSubtitle}>
                Bayar menggunakan bank atau e-wallet.
              </Text>
              <Text style={styles.comingSoon}>Midtrans Sandbox</Text>
            </View>

            <View
              style={[
                styles.selectedCircle,
                paymentMethod !== "qris" && styles.unselectedCircle,
              ]}
            >
              {paymentMethod === "qris" && (
                <Text style={styles.selectedMark}>✓</Text>
              )}
            </View>
          </Pressable>

          {/* VIRTUAL ACCOUNT */}
          <Pressable
            style={[
              styles.paymentOption,
              paymentMethod === "bank_transfer" && styles.paymentSelected,
            ]}
            onPress={() => setPaymentMethod("bank_transfer")}
            disabled={submitting}
          >
            <View style={styles.paymentIcon}>
              <Text style={styles.paymentEmoji}>🏦</Text>
            </View>

            <View style={styles.paymentInfo}>
              <Text style={styles.paymentTitle}>Virtual Account</Text>
              <Text style={styles.paymentSubtitle}>
                Transfer melalui nomor VA bank.
              </Text>
            </View>

            <View
              style={[
                styles.selectedCircle,
                paymentMethod !== "bank_transfer" && styles.unselectedCircle,
              ]}
            >
              {paymentMethod === "bank_transfer" && (
                <Text style={styles.selectedMark}>✓</Text>
              )}
            </View>
          </Pressable>

          {paymentMethod === "bank_transfer" && (
            <View style={styles.bankContainer}>
              <Text style={styles.bankLabel}>Pilih Bank</Text>

              <View style={styles.bankList}>
                {banks.map((bank) => (
                  <Pressable
                    key={bank.value}
                    style={[
                      styles.bankOption,
                      selectedBank === bank.value && styles.bankSelected,
                    ]}
                    onPress={() => setSelectedBank(bank.value)}
                    disabled={submitting}
                  >
                    <Text
                      style={[
                        styles.bankText,
                        selectedBank === bank.value && styles.bankSelectedText,
                      ]}
                    >
                      {bank.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {selectedBank === "mandiri" && (
                <Text style={styles.bankHint}>
                  Mandiri menggunakan kode pembayaran dan biller code.
                </Text>
              )}
            </View>
          )}
        </View>

        {/* INFORMASI PEMBAYARAN */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeHeading}>
            <Text style={styles.noticeIcon}>ⓘ</Text>
            <Text style={styles.noticeTitle}>Informasi Pembayaran</Text>
          </View>

          <Text style={styles.noticeText}>
            {paymentMethod === "cash"
              ? "Untuk pembayaran tunai, sistem akan membuat kode pesanan dan tiket yang dapat ditunjukkan kepada kasir. Pembayaran dikonfirmasi setelah uang diterima."
              : paymentMethod === "qris"
                ? "Setelah pesanan dibuat, aplikasi akan menampilkan QR pembayaran dari Midtrans. Selesaikan pembayaran sebelum batas waktu."
                : "Setelah pesanan dibuat, aplikasi akan menampilkan nomor Virtual Account atau kode pembayaran sesuai bank pilihanmu."}
          </Text>
        </View>

        {/* BUAT PESANAN */}
        <Pressable
          style={({ pressed }) => [
            styles.submitButton,
            (submitting || items.length === 0) && styles.buttonDisabled,
            pressed && !submitting && styles.pressed,
          ]}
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

              <View style={styles.submitArrowBox}>
                <Text style={styles.submitArrow}>→</Text>
              </View>
            </View>
          )}
        </Pressable>

        <Text style={styles.footer}>TapEat · Kantin Teknik UMM</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF7F8",
  },
  content: {
    paddingHorizontal: 21,
    paddingTop: 25,
    paddingBottom: 45,
  },
  header: {
    marginBottom: 22,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    color: "#A66A80",
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    fontSize: 29,
    fontWeight: "800",
    color: "#493841",
    letterSpacing: -0.7,
  },
  description: {
    fontSize: 13,
    lineHeight: 21,
    color: "#93818A",
    marginTop: 7,
  },
  card: {
    backgroundColor: "rgba(255,255,255,0.84)",
    borderRadius: 21,
    padding: 18,
    borderWidth: 1,
    borderColor: "#EEE3E7",
    marginBottom: 15,
    shadowColor: "#755565",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 19,
    gap: 11,
  },
  headingIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: "#F2E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  headingEmoji: {
    fontSize: 19,
    color: "#A66A80",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#493841",
  },
  sectionSubtitle: {
    fontSize: 10,
    color: "#A08D95",
    marginTop: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#65515C",
    marginBottom: 8,
  },
  optional: {
    color: "#A9959E",
    fontWeight: "400",
  },
  input: {
    height: 49,
    backgroundColor: "#FAF6F7",
    borderWidth: 1,
    borderColor: "#EDE2E6",
    borderRadius: 13,
    paddingHorizontal: 14,
    fontSize: 13,
    color: "#493841",
    marginBottom: 17,
  },
  tableCard: {
    backgroundColor: "rgba(239,224,230,0.78)",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#E9D8DF",
    padding: 17,
    marginBottom: 15,
    flexDirection: "row",
    alignItems: "center",
  },
  tableIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  tableEmoji: {
    fontSize: 27,
    color: "#A66A80",
  },
  tableInfo: {
    flex: 1,
    marginLeft: 12,
  },
  tableCaption: {
    fontSize: 9,
    color: "#9A7181",
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  tableNumber: {
    fontSize: 20,
    color: "#493841",
    fontWeight: "800",
    marginTop: 3,
  },
  tableDescription: {
    fontSize: 10,
    color: "#907A85",
    marginTop: 3,
  },
  tableBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.7)",
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 20,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#78977D",
    marginRight: 5,
  },
  tableBadgeText: {
    fontSize: 9,
    color: "#718B75",
    fontWeight: "700",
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
    color: "#493841",
    fontSize: 13,
    fontWeight: "700",
  },
  orderItemQuantity: {
    color: "#998891",
    fontSize: 11,
    marginTop: 5,
  },
  orderItemTotal: {
    color: "#765363",
    fontSize: 12,
    fontWeight: "800",
  },
  divider: {
    height: 1,
    backgroundColor: "#EEE4E7",
    marginVertical: 8,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  summaryLabel: {
    color: "#95838C",
    fontSize: 12,
  },
  summaryValue: {
    color: "#65515C",
    fontSize: 12,
    fontWeight: "700",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 19,
  },
  totalLabel: {
    color: "#493841",
    fontSize: 14,
    fontWeight: "800",
  },
  totalValue: {
    color: "#A66A80",
    fontSize: 19,
    fontWeight: "800",
  },
  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EDE2E6",
    borderRadius: 16,
    padding: 13,
    marginBottom: 11,
    gap: 11,
  },
  paymentSelected: {
    backgroundColor: "#F7EFF2",
    borderColor: "#C69AAA",
    borderWidth: 1.3,
  },
  paymentIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#EDE0E5",
    alignItems: "center",
    justifyContent: "center",
  },
  paymentEmoji: {
    fontSize: 22,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#765363",
  },
  paymentSubtitle: {
    fontSize: 10,
    lineHeight: 16,
    color: "#998891",
    marginTop: 4,
  },
  selectedCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "#B88A9C",
    backgroundColor: "#A66A80",
    alignItems: "center",
    justifyContent: "center",
  },
  unselectedCircle: {
    backgroundColor: "transparent",
  },
  selectedMark: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  comingSoon: {
    color: "#A66A80",
    fontSize: 9,
    fontWeight: "800",
    marginTop: 5,
  },
  bankContainer: {
    backgroundColor: "#FAF6F7",
    borderRadius: 14,
    padding: 13,
    marginTop: 2,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#EEE3E7",
  },
  bankLabel: {
    color: "#65515C",
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 10,
  },
  bankList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  bankOption: {
    borderWidth: 1,
    borderColor: "#E5D5DC",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bankSelected: {
    backgroundColor: "#A66A80",
    borderColor: "#A66A80",
  },
  bankText: {
    color: "#765363",
    fontSize: 11,
    fontWeight: "700",
  },
  bankSelectedText: {
    color: "#FFFFFF",
  },
  bankHint: {
    color: "#907A85",
    fontSize: 10,
    marginTop: 10,
    lineHeight: 16,
  },
  noticeCard: {
    backgroundColor: "#F0E5E9",
    padding: 16,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E9D9DF",
    marginBottom: 18,
  },
  noticeHeading: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  noticeIcon: {
    color: "#A66A80",
    fontSize: 17,
    fontWeight: "800",
  },
  noticeTitle: {
    color: "#765363",
    fontWeight: "800",
    fontSize: 12,
  },
  noticeText: {
    color: "#816D77",
    fontSize: 11,
    lineHeight: 19,
  },
  submitButton: {
    backgroundColor: "#A66A80",
    borderRadius: 18,
    padding: 18,
    shadowColor: "#8E5D70",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  submitContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  submitTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  submitSubtitle: {
    color: "#F4E6EB",
    fontSize: 12,
    marginTop: 5,
  },
  submitArrowBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  submitArrow: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }],
  },
  footer: {
    color: "#B3A0A8",
    textAlign: "center",
    fontSize: 11,
    marginTop: 27,
  },
});
