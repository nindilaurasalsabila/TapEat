import { useRouter } from "expo-router";
import {
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

import { useCart } from "../contexts/CartContext";

function formatPrice(price: number): string {
  return `Rp ${price.toLocaleString("id-ID")}`;
}

export default function CartScreen() {
  const router = useRouter();

  const {
    items,
    tableNumber,
    itemCount,
    total,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    clearCart,
  } = useCart();

  function handleClearCart() {
    Alert.alert(
      "Kosongkan Keranjang?",
      "Semua menu yang sudah ditambahkan akan dihapus.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Kosongkan",
          style: "destructive",
          onPress: clearCart,
        },
      ],
    );
  }

  function handleRemoveItem(id: string, name: string) {
    Alert.alert(
      "Hapus Menu?",
      `Apakah kamu ingin menghapus ${name} dari keranjang?`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => removeItem(id),
        },
      ],
    );
  }

  function handleContinueShopping() {
    router.replace({
      pathname: "/",
      params: {
        table: tableNumber ?? "",
      },
    } as any);
  }

  function handleCheckout() {
    if (items.length === 0) {
      Alert.alert("Keranjang Kosong", "Tambahkan menu terlebih dahulu.");
      return;
    }

    if (!tableNumber) {
      Alert.alert(
        "Nomor Meja Tidak Ditemukan",
        "Silakan scan QR meja kembali.",
      );
      return;
    }

    router.push({
      pathname: "/checkout" as any,
      params: {
        table: tableNumber,
      },
    });
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>TAPEAT • PEMESANAN</Text>

        <Text style={styles.title}>Keranjang Belanja</Text>

        <Text style={styles.description}>
          Periksa kembali makanan dan minuman yang ingin kamu pesan sebelum
          melanjutkan ke checkout.
        </Text>

        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🛒</Text>

            <Text style={styles.emptyTitle}>Keranjang Masih Kosong</Text>

            <Text style={styles.emptyDescription}>
              Kamu belum menambahkan makanan atau minuman. Yuk, pilih menu
              favoritmu terlebih dahulu.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={handleContinueShopping}
            >
              <Text style={styles.primaryButtonText}>Lihat Menu</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* INFORMASI MEJA */}
            <View style={styles.tableCard}>
              <Text style={styles.tableCaption}>PESANAN UNTUK</Text>

              <Text style={styles.tableTitle}>Meja {tableNumber}</Text>

              <Text style={styles.tableDescription}>
                {itemCount} item dalam keranjang
              </Text>
            </View>

            {/* DAFTAR MENU */}
            <Text style={styles.sectionTitle}>Menu yang Dipilih</Text>

            {items.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemTopRow}>
                  <View style={styles.foodEmojiBox}>
                    <Text style={styles.foodEmoji}>{item.emoji}</Text>
                  </View>

                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.name}</Text>

                    <Text style={styles.itemDescription} numberOfLines={2}>
                      {item.description}
                    </Text>

                    <Text style={styles.itemPrice}>
                      {formatPrice(item.price)}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => handleRemoveItem(item.id, item.name)}
                    hitSlop={8}
                  >
                    <Text style={styles.removeText}>Hapus</Text>
                  </Pressable>
                </View>

                {/* JUMLAH DAN SUBTOTAL */}
                <View style={styles.itemBottomRow}>
                  <View style={styles.quantityControls}>
                    <Pressable
                      style={styles.quantityButton}
                      onPress={() => decreaseQuantity(item.id)}
                    >
                      <Text style={styles.quantityButtonText}>−</Text>
                    </Pressable>

                    <Text style={styles.quantity}>{item.quantity}</Text>

                    <Pressable
                      style={styles.quantityButton}
                      onPress={() => increaseQuantity(item.id)}
                    >
                      <Text style={styles.quantityButtonText}>+</Text>
                    </Pressable>
                  </View>

                  <Text style={styles.subtotal}>
                    {formatPrice(item.price * item.quantity)}
                  </Text>
                </View>
              </View>
            ))}

            {/* RINGKASAN BELANJA */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Ringkasan Belanja</Text>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Jumlah jenis menu</Text>

                <Text style={styles.summaryValue}>{items.length} jenis</Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total item</Text>

                <Text style={styles.summaryValue}>{itemCount} item</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Belanja</Text>

                <Text style={styles.totalValue}>{formatPrice(total)}</Text>
              </View>
            </View>

            {/* TAMBAH MENU */}
            <Pressable
              style={styles.continueButton}
              onPress={handleContinueShopping}
            >
              <Text style={styles.continueButtonText}>+ Tambah Menu Lagi</Text>
            </Pressable>

            {/* CHECKOUT */}
            <Pressable style={styles.checkoutButton} onPress={handleCheckout}>
              <View>
                <Text style={styles.checkoutButtonTitle}>
                  Lanjut ke Checkout
                </Text>

                <Text style={styles.checkoutButtonSubtitle}>
                  Periksa data pemesan dan pembayaran
                </Text>
              </View>

              <Text style={styles.checkoutArrow}>→</Text>
            </Pressable>

            {/* KOSONGKAN KERANJANG */}
            <Pressable style={styles.clearButton} onPress={handleClearCart}>
              <Text style={styles.clearButtonText}>Kosongkan Keranjang</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.footer}>TapEat • Kantin Teknik UMM</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    padding: 22,
    paddingBottom: 40,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#16A36A",
    letterSpacing: 1,
    marginBottom: 9,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 8,
  },
  description: {
    fontSize: 13,
    lineHeight: 20,
    color: "#64748B",
    marginBottom: 20,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 25,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 15,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#172554",
  },
  emptyDescription: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 18,
  },
  tableCard: {
    backgroundColor: "#EAF7EF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CDEAD7",
    padding: 17,
    marginBottom: 22,
  },
  tableCaption: {
    fontSize: 10,
    color: "#15803D",
    fontWeight: "bold",
    letterSpacing: 0.8,
  },
  tableTitle: {
    fontSize: 22,
    color: "#14532D",
    fontWeight: "bold",
    marginTop: 5,
  },
  tableDescription: {
    fontSize: 12,
    color: "#47745A",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 12,
  },
  itemCard: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  foodEmojiBox: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  foodEmoji: {
    fontSize: 27,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#172554",
  },
  itemDescription: {
    color: "#64748B",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  itemPrice: {
    color: "#15803D",
    fontWeight: "600",
    fontSize: 12,
    marginTop: 7,
  },
  removeText: {
    color: "#DC2626",
    fontSize: 12,
    fontWeight: "600",
  },
  itemBottomRow: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    marginTop: 14,
    paddingTop: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: "#EAF7EF",
    alignItems: "center",
    justifyContent: "center",
  },
  quantityButtonText: {
    color: "#15803D",
    fontWeight: "bold",
    fontSize: 20,
  },
  quantity: {
    color: "#172554",
    fontWeight: "bold",
    minWidth: 18,
    textAlign: "center",
  },
  subtotal: {
    color: "#172554",
    fontWeight: "bold",
    fontSize: 14,
  },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginTop: 8,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 13,
  },
  summaryLabel: {
    fontSize: 13,
    color: "#64748B",
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 6,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#172554",
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#15803D",
  },
  continueButton: {
    alignItems: "center",
    padding: 14,
    marginTop: 8,
  },
  continueButtonText: {
    color: "#15803D",
    fontSize: 13,
    fontWeight: "600",
  },
  checkoutButton: {
    backgroundColor: "#16A36A",
    borderRadius: 12,
    padding: 17,
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  checkoutButtonTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
  checkoutButtonSubtitle: {
    color: "#E8FFF1",
    fontSize: 11,
    marginTop: 5,
  },
  checkoutArrow: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "bold",
  },
  clearButton: {
    alignItems: "center",
    padding: 14,
    marginTop: 8,
  },
  clearButtonText: {
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "600",
  },
  primaryButton: {
    backgroundColor: "#16A36A",
    borderRadius: 11,
    padding: 16,
    alignItems: "center",
    marginTop: 10,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
  },
  footer: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 28,
  },
});
