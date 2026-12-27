import {
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { isSupabaseConfigured, supabase } from "../services/supabase";

type Order = {
  id: string;
  order_code: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  table_number: string | null;
  payment_method: string | null;
  payment_status: string | null;
  order_status: string | null;
  total_amount: number | null;
};

type OrderItem = {
  id: string;
  menu_name: string | null;
  menu_emoji: string | null;
  unit_price: number | null;
  quantity: number | null;
  line_total: number | null;
};

type Props = {
  onOrderUpdated: () => void;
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
};

function currency(value: number | null) {
  return `Rp ${(value ?? 0).toLocaleString("id-ID")}`;
}

export default function AdminOrderScanner({ onOrderUpdated }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);

  // Mengambil data pesanan dari Supabase
  const loadOrder = async (orderId: string) => {
    const client = supabase;

    if (!client || !isSupabaseConfigured) {
      Alert.alert("Gagal", "Supabase belum dikonfigurasi.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await client
        .from("tapeat_orders")
        .select(
          "id, order_code, customer_name, customer_phone, table_number, payment_method, payment_status, order_status, total_amount",
        )
        .eq("id", orderId)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        Alert.alert(
          "Pesanan Tidak Ditemukan",
          "QR tidak cocok dengan pesanan TapEat.",
          [
            {
              text: "Coba Lagi",
              onPress: () => setScanned(false),
            },
          ],
        );
        return;
      }

      const { data: itemData, error: itemError } = await client
        .from("tapeat_order_items")
        .select("id, menu_name, menu_emoji, unit_price, quantity, line_total")
        .eq("order_id", orderId);

      if (itemError) throw itemError;

      setOrder(data as Order);
      setItems((itemData ?? []) as OrderItem[]);
    } catch (error) {
      console.error("Gagal membaca pesanan:", error);

      Alert.alert("Gagal", "Detail pesanan tidak berhasil dimuat.", [
        {
          text: "Coba Lagi",
          onPress: () => setScanned(false),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Memproses isi QR dari kamera maupun gambar
  const processQrData = async (data: string) => {
    if (loading) return;

    setScanned(true);

    try {
      const parsed = JSON.parse(data);

      if (parsed?.app !== "TapEat" || typeof parsed?.orderId !== "string") {
        throw new Error("QR bukan QR pesanan TapEat.");
      }

      await loadOrder(parsed.orderId);
    } catch (error) {
      console.error("QR tidak valid:", error);

      Alert.alert(
        "QR Tidak Valid",
        "Silakan gunakan QR dari struk pesanan TapEat.",
        [
          {
            text: "Coba Lagi",
            onPress: () => setScanned(false),
          },
        ],
      );
    }
  };

  // Membaca QR menggunakan kamera
  const handleScan = async ({ data }: { data: string }) => {
    if (scanned || loading) return;

    await processQrData(data);
  };

  // Memilih gambar QR dari galeri
  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        return;
      }

      setLoading(true);

      const scannedResults = await scanFromURLAsync(result.assets[0].uri, [
        "qr",
      ]);

      setLoading(false);

      if (!scannedResults.length) {
        Alert.alert(
          "QR Tidak Ditemukan",
          "Gambar tidak memiliki QR Code yang dapat dibaca. Coba gunakan gambar yang lebih jelas.",
        );
        return;
      }

      await processQrData(scannedResults[0].data);
    } catch (error) {
      setLoading(false);

      console.error("Gagal membaca gambar QR:", error);

      Alert.alert(
        "Gagal Membaca Gambar",
        "Pastikan gambar QR jelas, tidak buram, dan tidak terpotong.",
      );
    }
  };

  // Memperbarui status pesanan melalui RPC admin
  const updateStatus = async (action: string, confirmation: string) => {
    if (!order || saving) return;

    Alert.alert("Konfirmasi", confirmation, [
      {
        text: "Batal",
        style: "cancel",
      },
      {
        text: "Ya, lanjutkan",
        onPress: async () => {
          const client = supabase;

          if (!client) return;

          setSaving(true);

          try {
            const { error } = await client.rpc("admin_update_tapeat_order", {
              p_order_id: order.id,
              p_action: action,
            });

            if (error) throw error;

            await loadOrder(order.id);
            onOrderUpdated();

            Alert.alert("Berhasil", "Status pesanan berhasil diperbarui.");
          } catch (error) {
            console.error("Gagal memperbarui pesanan:", error);

            Alert.alert(
              "Gagal",
              "Status tidak berhasil diperbarui. Periksa koneksi dan izin admin.",
            );
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  if (!permission) {
    return (
      <ActivityIndicator color={COLORS.primary} style={{ marginTop: 30 }} />
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scan QR Pesanan</Text>

      <Text style={styles.description}>
        Pindai QR struk pembeli menggunakan kamera atau pilih gambar QR dari
        galeri.
      </Text>

      {!order && (
        <>
          <View style={styles.cameraFrame}>
            {permission.granted ? (
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{
                  barcodeTypes: ["qr"],
                }}
                onBarcodeScanned={scanned || loading ? undefined : handleScan}
              />
            ) : (
              <View style={styles.cameraPlaceholder}>
                <Text style={styles.cameraPlaceholderIcon}>📷</Text>

                <Text style={styles.cameraPlaceholderText}>
                  Kamera belum diizinkan.
                </Text>

                <Pressable style={styles.button} onPress={requestPermission}>
                  <Text style={styles.buttonText}>Izinkan Kamera</Text>
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.orContainer}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>ATAU</Text>
            <View style={styles.orLine} />
          </View>

          <Pressable
            style={styles.galleryButton}
            onPress={handlePickImage}
            disabled={loading}
          >
            <Text style={styles.galleryIcon}>🖼️</Text>
            <View style={styles.galleryTextContainer}>
              <Text style={styles.galleryTitle}>Pilih Gambar QR</Text>
              <Text style={styles.galleryDescription}>
                Ambil screenshot atau foto QR dari galeri.
              </Text>
            </View>
            <Text style={styles.galleryArrow}>›</Text>
          </Pressable>

          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loadingText}>Membaca QR Code...</Text>
            </View>
          )}
        </>
      )}

      {order && (
        <View style={styles.orderCard}>
          <Text style={styles.orderHeading}>Detail Pesanan</Text>

          <Text style={styles.orderCode}>{order.order_code || order.id}</Text>

          <View style={styles.divider} />

          <Info label="Nama pembeli" value={order.customer_name || "-"} />

          <Info label="Nomor HP" value={order.customer_phone || "-"} />

          <Info label="Nomor meja" value={order.table_number || "-"} />

          <Info label="Metode pembayaran" value={order.payment_method || "-"} />

          <Info label="Status pembayaran" value={order.payment_status || "-"} />

          <Info label="Status pesanan" value={order.order_status || "-"} />

          <Text style={styles.sectionTitle}>Detail Makanan</Text>

          {items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={styles.itemName}>
                {item.menu_emoji || "🍽️"} {item.menu_name || "Menu"} x
                {item.quantity}
              </Text>

              <Text style={styles.itemPrice}>{currency(item.line_total)}</Text>
            </View>
          ))}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total pembayaran</Text>

            <Text style={styles.totalValue}>
              {currency(order.total_amount)}
            </Text>
          </View>

          {order.payment_status !== "paid" &&
            order.payment_method === "cash" && (
              <ActionButton
                label="Konfirmasi Pembayaran"
                onPress={() =>
                  updateStatus(
                    "confirm_payment",
                    "Pastikan pembeli sudah membayar tunai di kasir.",
                  )
                }
              />
            )}

          {order.payment_status === "paid" &&
            order.order_status === "awaiting_cashier_payment" && (
              <ActionButton
                label="Mulai Memasak"
                onPress={() =>
                  updateStatus(
                    "start_preparing",
                    "Mulai proses memasak pesanan?",
                  )
                }
              />
            )}

          {order.order_status === "preparing" && (
            <ActionButton
              label="Pesanan Siap Diantar"
              onPress={() =>
                updateStatus("mark_ready", "Tandai makanan sudah siap?")
              }
            />
          )}

          {order.order_status === "ready" && (
            <ActionButton
              label="Selesaikan Pesanan"
              onPress={() =>
                updateStatus("complete", "Konfirmasi pesanan sudah selesai?")
              }
            />
          )}

          {saving && (
            <ActivityIndicator
              color={COLORS.primary}
              style={{ marginTop: 12 }}
            />
          )}

          <Pressable
            style={styles.secondaryButton}
            disabled={saving}
            onPress={() => {
              setOrder(null);
              setItems([]);
              setScanned(false);
            }}
          >
            <Text style={styles.secondaryButtonText}>Scan Pesanan Lain</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>

      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function ActionButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.button} onPress={onPress}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    paddingTop: 20,
    paddingBottom: 25,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.text,
  },
  description: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  cameraFrame: {
    width: "100%",
    height: 260,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  camera: {
    flex: 1,
  },
  cameraPlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  cameraPlaceholderIcon: {
    fontSize: 35,
    marginBottom: 8,
  },
  cameraPlaceholderText: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
  },
  orContainer: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginVertical: 17,
    gap: 12,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  orText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
  },
  galleryButton: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 15,
    gap: 12,
  },
  galleryIcon: {
    fontSize: 27,
  },
  galleryTextContainer: {
    flex: 1,
  },
  galleryTitle: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: "800",
  },
  galleryDescription: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4,
  },
  galleryArrow: {
    fontSize: 25,
    color: COLORS.primaryDark,
    fontWeight: "700",
  },
  loadingContainer: {
    alignItems: "center",
    marginTop: 18,
  },
  loadingText: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 8,
  },
  orderCard: {
    width: "100%",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 17,
    marginTop: 8,
  },
  orderHeading: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
    marginBottom: 5,
  },
  orderCode: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.primaryDark,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 13,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 11,
  },
  infoLabel: {
    color: COLORS.muted,
    fontSize: 12,
    flex: 1,
  },
  infoValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
    textAlign: "right",
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 15,
    marginBottom: 12,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 10,
  },
  itemName: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
  },
  itemPrice: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 14,
    marginTop: 8,
    marginBottom: 12,
  },
  totalLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  totalValue: {
    color: COLORS.primaryDark,
    fontSize: 16,
    fontWeight: "800",
  },
  button: {
    width: "100%",
    backgroundColor: COLORS.primaryDark,
    padding: 14,
    borderRadius: 13,
    alignItems: "center",
    marginTop: 12,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  secondaryButton: {
    width: "100%",
    backgroundColor: COLORS.primaryLight,
    padding: 13,
    borderRadius: 13,
    alignItems: "center",
    marginTop: 12,
  },
  secondaryButtonText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: "700",
  },
});
