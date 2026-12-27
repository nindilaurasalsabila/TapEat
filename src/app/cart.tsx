import { useRouter } from "expo-router";
import {
  Alert,
  Platform,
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

  // KONFIRMASI KOSONGKAN SELURUH KERANJANG
  function handleClearCart() {
    if (Platform.OS === "web") {
      const confirmed = window.confirm(
        "Kosongkan Keranjang?\n\nSemua menu yang sudah ditambahkan akan dihapus.",
      );

      if (confirmed) {
        clearCart();
      }

      return;
    }

    Alert.alert(
      "Kosongkan Keranjang?",
      "Semua menu yang sudah ditambahkan akan dihapus.",
      [
        {
          text: "Batal",
          style: "cancel",
        },
        {
          text: "Kosongkan",
          style: "destructive",
          onPress: clearCart,
        },
      ],
    );
  }

  // KONFIRMASI HAPUS SATU MENU
  function handleRemoveItem(id: string, name: string) {
    if (Platform.OS === "web") {
      const confirmed = window.confirm(`Hapus ${name} dari keranjang?`);

      if (confirmed) {
        removeItem(id);
      }

      return;
    }

    Alert.alert(
      "Hapus Menu?",
      `Apakah kamu ingin menghapus ${name} dari keranjang?`,
      [
        {
          text: "Batal",
          style: "cancel",
        },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () => removeItem(id),
        },
      ],
    );
  }

  // KEMBALI KE HALAMAN MENU
  function handleContinueShopping() {
    router.replace({
      pathname: "/",
      params: {
        table: tableNumber ?? "",
      },
    } as any);
  }

  // MENUJU CHECKOUT
  function handleCheckout() {
    if (items.length === 0) {
      if (Platform.OS === "web") {
        window.alert("Keranjang Kosong\n\nTambahkan menu terlebih dahulu.");
      } else {
        Alert.alert("Keranjang Kosong", "Tambahkan menu terlebih dahulu.");
      }

      return;
    }

    if (!tableNumber) {
      if (Platform.OS === "web") {
        window.alert(
          "Nomor Meja Tidak Ditemukan\n\nSilakan scan QR meja kembali.",
        );
      } else {
        Alert.alert(
          "Nomor Meja Tidak Ditemukan",
          "Silakan scan QR meja kembali.",
        );
      }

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
        {/* HEADER */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>TAPEAT / PESANAN</Text>

          <Text style={styles.title}>Keranjang</Text>

          <Text style={styles.description}>
            Pastikan pilihan menu kamu sudah sesuai sebelum melanjutkan.
          </Text>
        </View>

        {items.length === 0 ? (
          /* KERANJANG KOSONG */
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Text style={styles.emptyEmoji}>🛒</Text>
            </View>

            <Text style={styles.emptyTitle}>Keranjang masih kosong</Text>

            <Text style={styles.emptyDescription}>
              Belum ada menu yang kamu pilih. Yuk, cari makanan favoritmu!
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
              ]}
              onPress={handleContinueShopping}
            >
              <Text style={styles.primaryButtonText}>Jelajahi Menu →</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* INFORMASI MEJA */}
            <View style={styles.tableCard}>
              <View style={styles.tableIcon}>
                <Text style={styles.tableEmoji}>⌂</Text>
              </View>

              <View style={styles.tableInfo}>
                <Text style={styles.tableCaption}>PESANAN MEJA</Text>

                <Text style={styles.tableTitle}>Meja {tableNumber}</Text>

                <Text style={styles.tableDescription}>
                  {itemCount} item dipilih
                </Text>
              </View>

              <View style={styles.tableStatus}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>Aktif</Text>
              </View>
            </View>

            {/* HEADER PILIHAN MENU */}
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Pilihan Menu</Text>

                <Text style={styles.sectionSubtitle}>
                  {items.length} jenis makanan atau minuman
                </Text>
              </View>

              <Text style={styles.itemCountBadge}>{itemCount} item</Text>
            </View>

            {/* DAFTAR MENU KERANJANG */}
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

                  {/* HAPUS SATU MENU */}
                  <Pressable
                    onPress={() => handleRemoveItem(item.id, item.name)}
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.removeButton,
                      pressed && styles.pressed,
                    ]}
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

                  <View style={styles.subtotalContainer}>
                    <Text style={styles.subtotalCaption}>Subtotal</Text>

                    <Text style={styles.subtotal}>
                      {formatPrice(item.price * item.quantity)}
                    </Text>
                  </View>
                </View>
              </View>
            ))}

            {/* RINGKASAN PEMBAYARAN */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryCaption}>RINGKASAN</Text>

              <Text style={styles.summaryTitle}>Detail Pembayaran</Text>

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
                <View>
                  <Text style={styles.totalLabel}>Total Belanja</Text>

                  <Text style={styles.totalHint}>
                    Belum termasuk biaya tambahan
                  </Text>
                </View>

                <Text style={styles.totalValue}>{formatPrice(total)}</Text>
              </View>
            </View>

            {/* TAMBAH MENU */}
            <Pressable
              style={({ pressed }) => [
                styles.continueButton,
                pressed && styles.pressed,
              ]}
              onPress={handleContinueShopping}
            >
              <Text style={styles.continueButtonText}>+ Tambah Menu Lagi</Text>
            </Pressable>

            {/* CHECKOUT */}
            <Pressable
              style={({ pressed }) => [
                styles.checkoutButton,
                pressed && styles.pressed,
              ]}
              onPress={handleCheckout}
            >
              <View>
                <Text style={styles.checkoutButtonTitle}>
                  Lanjut ke Checkout
                </Text>

                <Text style={styles.checkoutButtonSubtitle}>
                  Periksa data pemesan dan pembayaran
                </Text>
              </View>

              <View style={styles.checkoutArrowBox}>
                <Text style={styles.checkoutArrow}>→</Text>
              </View>
            </Pressable>

            {/* KOSONGKAN SEMUA MENU */}
            <Pressable
              style={({ pressed }) => [
                styles.clearButton,
                pressed && styles.pressed,
              ]}
              onPress={handleClearCart}
            >
              <Text style={styles.clearButtonText}>Kosongkan Keranjang</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.footer}>TapEat · Kantin Teknik UMM</Text>
      </ScrollView>
    </View>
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
  emptyCard: {
    backgroundColor: "rgba(255,255,255,0.82)",
    borderRadius: 25,
    padding: 27,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EDE1E5",
    marginTop: 15,
  },
  emptyIcon: {
    width: 85,
    height: 85,
    borderRadius: 27,
    backgroundColor: "#F2E6EA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  emptyEmoji: {
    fontSize: 39,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#493841",
  },
  emptyDescription: {
    fontSize: 13,
    color: "#93818A",
    textAlign: "center",
    lineHeight: 21,
    marginTop: 9,
    marginBottom: 18,
  },
  primaryButton: {
    backgroundColor: "#A66A80",
    borderRadius: 15,
    paddingVertical: 14,
    paddingHorizontal: 23,
    alignItems: "center",
    marginTop: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  tableCard: {
    backgroundColor: "rgba(239,224,230,0.75)",
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#E9D8DF",
    padding: 17,
    marginBottom: 26,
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
    marginLeft: 13,
  },
  tableCaption: {
    fontSize: 9,
    color: "#9A7181",
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  tableTitle: {
    fontSize: 20,
    color: "#493841",
    fontWeight: "800",
    marginTop: 3,
  },
  tableDescription: {
    fontSize: 11,
    color: "#907A85",
    marginTop: 3,
  },
  tableStatus: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.7)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#78977D",
    marginRight: 6,
  },
  statusText: {
    fontSize: 10,
    color: "#718B75",
    fontWeight: "700",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#493841",
  },
  sectionSubtitle: {
    fontSize: 11,
    color: "#9A8991",
    marginTop: 4,
  },
  itemCountBadge: {
    color: "#98677A",
    fontSize: 11,
    fontWeight: "700",
    backgroundColor: "#F0E4E8",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    overflow: "hidden",
  },
  itemCard: {
    backgroundColor: "rgba(255,255,255,0.84)",
    padding: 15,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#EEE4E7",
    marginBottom: 13,
    shadowColor: "#755565",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.045,
    shadowRadius: 12,
    elevation: 2,
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  foodEmojiBox: {
    width: 59,
    height: 59,
    borderRadius: 18,
    backgroundColor: "#F2E8EB",
    alignItems: "center",
    justifyContent: "center",
  },
  foodEmoji: {
    fontSize: 29,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#493841",
  },
  itemDescription: {
    color: "#998891",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  itemPrice: {
    color: "#A66A80",
    fontWeight: "700",
    fontSize: 12,
    marginTop: 7,
  },
  removeButton: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  removeText: {
    color: "#B47783",
    fontSize: 11,
    fontWeight: "700",
  },
  itemBottomRow: {
    borderTopWidth: 1,
    borderTopColor: "#F0E7EA",
    marginTop: 15,
    paddingTop: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#F7F1F3",
    borderRadius: 13,
    padding: 4,
  },
  quantityButton: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#EAD9E0",
    alignItems: "center",
    justifyContent: "center",
  },
  quantityButtonText: {
    color: "#936276",
    fontWeight: "700",
    fontSize: 19,
  },
  quantity: {
    color: "#493841",
    fontWeight: "800",
    minWidth: 16,
    textAlign: "center",
    fontSize: 13,
  },
  subtotalContainer: {
    alignItems: "flex-end",
  },
  subtotalCaption: {
    fontSize: 10,
    color: "#A08D95",
    marginBottom: 3,
  },
  subtotal: {
    color: "#765363",
    fontWeight: "800",
    fontSize: 14,
  },
  summaryCard: {
    backgroundColor: "rgba(255,255,255,0.86)",
    borderRadius: 22,
    padding: 19,
    borderWidth: 1,
    borderColor: "#EEE3E7",
    marginTop: 8,
  },
  summaryCaption: {
    color: "#A66A80",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.7,
  },
  summaryTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#493841",
    marginTop: 5,
    marginBottom: 19,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 13,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#95838C",
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: "700",
    color: "#65515C",
  },
  divider: {
    height: 1,
    backgroundColor: "#EEE4E7",
    marginVertical: 7,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 9,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: "#493841",
  },
  totalHint: {
    fontSize: 9,
    color: "#A08D95",
    marginTop: 4,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#A66A80",
  },
  continueButton: {
    alignItems: "center",
    padding: 15,
    marginTop: 8,
  },
  continueButtonText: {
    color: "#A66A80",
    fontSize: 13,
    fontWeight: "700",
  },
  checkoutButton: {
    backgroundColor: "#A66A80",
    borderRadius: 18,
    padding: 18,
    marginTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#8E5D70",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  checkoutButtonTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  checkoutButtonSubtitle: {
    color: "#F4E6EB",
    fontSize: 10,
    marginTop: 5,
  },
  checkoutArrowBox: {
    width: 37,
    height: 37,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkoutArrow: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
  },
  clearButton: {
    alignItems: "center",
    padding: 14,
    marginTop: 5,
  },
  clearButtonText: {
    color: "#B47783",
    fontSize: 12,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.985 }],
  },
  footer: {
    textAlign: "center",
    color: "#B3A0A8",
    fontSize: 11,
    marginTop: 27,
  },
});
