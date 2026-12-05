import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";

type OrderItem = {
  id: string;
  name: string;
  emoji: string;
  price: number;
  quantity: number;
};

export default function OrderReceiptScreen() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    orderId: string;
    orderCode: string;
    customerName: string;
    customerPhone: string;
    tableNumber: string;
    totalAmount: string;
    paymentMethod: string;
    paymentStatus: string;
    orderStatus: string;
    items: string;
  }>();

  const items: OrderItem[] = useMemo(() => {
    try {
      return JSON.parse(params.items || "[]");
    } catch {
      return [];
    }
  }, [params.items]);

  const total = Number(params.totalAmount || 0);

  const qrValue = JSON.stringify({
    app: "TapEat",
    orderId: params.orderId || "",
    orderCode: params.orderCode || "",
  });

  const formatRupiah = (value: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(value);

  const handleBackHome = () => {
    router.replace("/");
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* IKON BERHASIL */}
      <View style={styles.successIcon}>
        <Text style={styles.check}>✓</Text>
      </View>

      <Text style={styles.title}>Pesanan Berhasil Dibuat!</Text>

      <Text style={styles.subtitle}>
        Pesanan kamu sudah tercatat. Silakan lakukan pembayaran di kasir.
      </Text>

      {/* STATUS PEMBAYARAN */}
      <View style={styles.statusCard}>
        <Text style={styles.statusLabel}>STATUS PEMBAYARAN</Text>

        <Text style={styles.statusValue}>Menunggu Pembayaran di Kasir</Text>

        <Text style={styles.statusDescription}>
          Pesanan belum lunas. Tunjukkan kode atau QR pesanan kepada kasir.
        </Text>
      </View>

      {/* QR CODE TIKET */}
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

        <Text style={styles.orderCode}>{params.orderCode || "-"}</Text>

        <Text style={styles.qrNote}>
          QR ini merupakan identitas pesanan, bukan bukti pembayaran lunas.
        </Text>
      </View>

      {/* INFORMASI PESANAN */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Informasi Pesanan</Text>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Kode Pesanan</Text>
          <Text style={styles.value}>{params.orderCode || "-"}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Nama Pelanggan</Text>
          <Text style={styles.value}>{params.customerName || "-"}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Nomor Meja</Text>
          <Text style={styles.value}>{params.tableNumber || "-"}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.label}>Metode Pembayaran</Text>
          <Text style={styles.value}>Tunai</Text>
        </View>
      </View>

      {/* DETAIL MENU */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Detail Pesanan</Text>

        {items.length > 0 ? (
          items.map((item, index) => (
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

      {/* CATATAN */}
      <View style={styles.noteCard}>
        <Text style={styles.noteTitle}>Informasi Pembayaran</Text>

        <Text style={styles.noteText}>
          Simpan QR Code dan kode pesanan ini. Tunjukkan kepada kasir untuk
          melakukan pembayaran. Setelah pembayaran dikonfirmasi, pesanan dapat
          diproses oleh pihak kantin.
        </Text>
      </View>

      {/* TOMBOL KEMBALI */}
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
