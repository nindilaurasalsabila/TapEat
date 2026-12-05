import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { useCart } from "../../contexts/CartContext";

// Mengambil parameter URL
function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

// Format harga Rupiah
function formatPrice(price: number): string {
  return `Rp ${price.toLocaleString("id-ID")}`;
}

export default function DetailFood() {
  const router = useRouter();

  const params = useLocalSearchParams<{
    id?: string | string[];
    name?: string | string[];
    price?: string | string[];
    emoji?: string | string[];
    description?: string | string[];
    table?: string | string[];
  }>();

  // Menggunakan fungsi dari CartContext
  const { addItem } = useCart();

  // Jumlah makanan yang akan ditambahkan
  const [quantity, setQuantity] = useState(1);

  // Mengambil data menu
  const id = getParam(params.id);
  const name = getParam(params.name);
  const price = Number(getParam(params.price));
  const emoji = getParam(params.emoji) || "🍽️";
  const description = getParam(params.description);
  const table = getParam(params.table);

  // Menambahkan makanan ke keranjang
  const handleAddToCart = () => {
    // Memeriksa kelengkapan data menu
    if (!id || !name || !Number.isFinite(price) || price < 0) {
      Alert.alert(
        "Data Menu Tidak Lengkap",
        "Silakan kembali ke menu dan pilih makanan lagi.",
      );
      return;
    }

    // Memastikan nomor meja tersedia
    if (!table || !/^\d{1,3}$/.test(table)) {
      Alert.alert(
        "Meja Belum Dipilih",
        "Silakan scan QR meja terlebih dahulu.",
      );
      return;
    }

    // Memasukkan jumlah makanan ke keranjang
    let error: string | null = null;

    for (let index = 0; index < quantity; index += 1) {
      error = addItem(
        {
          id,
          name,
          price,
          emoji,
          description,
        },
        table,
      );

      if (error) break;
    }

    // Menampilkan pesan apabila gagal
    if (error) {
      Alert.alert("Tidak Bisa Menambahkan Menu", error);
      return;
    }

    // Memberi pilihan setelah makanan berhasil ditambahkan
    Alert.alert(
      "Ditambahkan ke Keranjang",
      `${quantity} ${name} berhasil ditambahkan. Pesanan belum dikirim ke dapur.`,
      [
        {
          text: "Lanjut Belanja",
          onPress: () => router.back(),
        },
        {
          text: "Lihat Keranjang",
          onPress: () => router.replace("/cart" as any),
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      {/* NOMOR MEJA */}
      <View style={styles.tableBadge}>
        <Text style={styles.tableBadgeText}>
          📍 Meja {table.padStart(2, "0")}
        </Text>
      </View>

      {/* INFORMASI MENU */}
      <View style={styles.foodCard}>
        <Text style={styles.emoji}>{emoji}</Text>

        <Text style={styles.name}>{name}</Text>

        <Text style={styles.description}>{description}</Text>

        <Text style={styles.price}>{formatPrice(price)}</Text>

        {/* PENGATURAN JUMLAH */}
        <View style={styles.quantityRow}>
          <Text style={styles.quantityLabel}>Jumlah</Text>

          <View style={styles.quantityControls}>
            <Pressable
              style={styles.quantityButton}
              onPress={() => setQuantity((current) => Math.max(1, current - 1))}
            >
              <Text style={styles.quantityButtonText}>−</Text>
            </Pressable>

            <Text style={styles.quantity}>{quantity}</Text>

            <Pressable
              style={styles.quantityButton}
              onPress={() => setQuantity((current) => current + 1)}
            >
              <Text style={styles.quantityButtonText}>+</Text>
            </Pressable>
          </View>
        </View>

        {/* SUBTOTAL */}
        <View style={styles.subtotalRow}>
          <Text style={styles.subtotalLabel}>Subtotal</Text>

          <Text style={styles.subtotal}>{formatPrice(price * quantity)}</Text>
        </View>
      </View>

      {/* TAMBAH KE KERANJANG */}
      <Pressable style={styles.addButton} onPress={handleAddToCart}>
        <Text style={styles.addButtonText}>Tambah ke Keranjang</Text>
      </Pressable>

      {/* KEMBALI */}
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>Kembali ke Menu</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    padding: 22,
  },

  tableBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#EAF7EF",
    borderRadius: 20,
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginBottom: 18,
  },

  tableBadgeText: {
    color: "#166534",
    fontWeight: "bold",
    fontSize: 12,
  },

  foodCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 22,
    alignItems: "center",
  },

  emoji: {
    fontSize: 72,
    marginBottom: 14,
  },

  name: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#172554",
    textAlign: "center",
  },

  description: {
    fontSize: 14,
    lineHeight: 21,
    color: "#64748B",
    textAlign: "center",
    marginTop: 10,
  },

  price: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#15803D",
    marginTop: 16,
  },

  quantityRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 26,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },

  quantityLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
  },

  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },

  quantityButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#EAF7EF",
    justifyContent: "center",
    alignItems: "center",
  },

  quantityButtonText: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#15803D",
  },

  quantity: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#172554",
    minWidth: 18,
    textAlign: "center",
  },

  subtotalRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
  },

  subtotalLabel: {
    fontSize: 14,
    color: "#64748B",
  },

  subtotal: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#172554",
  },

  addButton: {
    backgroundColor: "#16A36A",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginTop: 20,
  },

  addButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },

  backButton: {
    padding: 14,
    alignItems: "center",
    marginTop: 8,
  },

  backButtonText: {
    color: "#64748B",
    fontWeight: "600",
  },
});
