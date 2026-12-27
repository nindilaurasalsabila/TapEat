import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useCart } from "../../contexts/CartContext";

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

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

  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);

  const id = getParam(params.id);
  const name = getParam(params.name);
  const price = Number(getParam(params.price));
  const emoji = getParam(params.emoji) || "🍽️";
  const description = getParam(params.description);
  const table = getParam(params.table);

  const showError = (title: string, message: string) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleAddToCart = () => {
    if (!id || !name || !Number.isFinite(price) || price < 0) {
      showError(
        "Data Menu Tidak Lengkap",
        "Silakan kembali ke menu dan pilih makanan lagi.",
      );
      return;
    }

    if (!table || !/^\d{1,3}$/.test(table)) {
      showError("Meja Belum Dipilih", "Silakan scan QR meja terlebih dahulu.");
      return;
    }

    let error: string | null = null;

    for (let index = 0; index < quantity; index += 1) {
      error = addItem({ id, name, price, emoji, description }, table);

      if (error) break;
    }

    if (error) {
      showError("Tidak Bisa Menambahkan Menu", error);
      return;
    }

    // Produk berhasil ditambahkan.
    // Kembali ke menu agar pembeli bisa memilih produk lainnya.
    router.back();
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Pressable
            style={({ pressed }) => [
              styles.headerBack,
              pressed && styles.pressed,
            ]}
            onPress={() => router.back()}
          >
            <Text style={styles.headerBackText}>‹</Text>
          </Pressable>

          <Text style={styles.headerTitle}>Detail Menu</Text>

          <View style={styles.headerRight}>
            <Text style={styles.headerEmoji}>🍓</Text>
          </View>
        </View>

        {/* TABLE */}
        <View style={styles.tableBadge}>
          <View style={styles.tableDot} />
          <Text style={styles.tableBadgeText}>
            Pesanan untuk Meja {table.padStart(2, "0")}
          </Text>
        </View>

        {/* FOOD HERO */}
        <View style={styles.foodHero}>
          <View style={styles.foodDecorationOne} />
          <View style={styles.foodDecorationTwo} />

          <View style={styles.foodLabel}>
            <Text style={styles.foodLabelText}>MENU PILIHAN</Text>
          </View>

          <View style={styles.emojiContainer}>
            <Text style={styles.emoji}>{emoji}</Text>
          </View>

          <Text style={styles.heroCaption}>Dibuat untuk menemani harimu ♡</Text>
        </View>

        {/* FOOD INFORMATION */}
        <View style={styles.foodInformation}>
          <Text style={styles.category}>TAPEAT MENU</Text>

          <Text style={styles.name}>{name || "Menu Makanan"}</Text>

          <Text style={styles.description}>
            {description || "Nikmati menu favoritmu bersama TapEat."}
          </Text>

          <View style={styles.priceContainer}>
            <Text style={styles.priceLabel}>Harga menu</Text>
            <Text style={styles.price}>{formatPrice(price)}</Text>
          </View>
        </View>

        {/* QUANTITY */}
        <View style={styles.quantityCard}>
          <View style={styles.quantityInfo}>
            <Text style={styles.quantityTitle}>Jumlah Pesanan</Text>
            <Text style={styles.quantitySubtitle}>
              Atur jumlah makanan yang kamu inginkan
            </Text>
          </View>

          <View style={styles.quantityControls}>
            <Pressable
              style={({ pressed }) => [
                styles.quantityButton,
                pressed && styles.pressed,
              ]}
              onPress={() => setQuantity((current) => Math.max(1, current - 1))}
            >
              <Text style={styles.quantityButtonText}>−</Text>
            </Pressable>

            <Text style={styles.quantity}>{quantity}</Text>

            <Pressable
              style={({ pressed }) => [
                styles.quantityButton,
                styles.plusButton,
                pressed && styles.pressed,
              ]}
              onPress={() => setQuantity((current) => current + 1)}
            >
              <Text style={styles.plusButtonText}>+</Text>
            </Pressable>
          </View>
        </View>

        {/* SUBTOTAL */}
        <View style={styles.subtotalCard}>
          <View>
            <Text style={styles.subtotalLabel}>Total sementara</Text>
            <Text style={styles.subtotalHint}>{quantity} item pesanan</Text>
          </View>

          <Text style={styles.subtotal}>{formatPrice(price * quantity)}</Text>
        </View>

        <Text style={styles.footer}>GOOD FOOD, GOOD MOOD WITH TAPEAT ♡</Text>
      </ScrollView>

      {/* BOTTOM ACTION */}
      <View style={styles.bottomContainer}>
        <Pressable
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          onPress={handleAddToCart}
        >
          <View style={styles.addButtonIcon}>
            <Text style={styles.addButtonPlus}>+</Text>
          </View>

          <Text style={styles.addButtonText}>Tambah ke Keranjang</Text>

          <Text style={styles.addButtonPrice}>
            {formatPrice(price * quantity)}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Kembali ke Menu</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF7F8",
  },

  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 48,
    paddingBottom: 24,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22,
  },

  headerBack: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#EADCE1",
  },

  headerBackText: {
    fontSize: 31,
    color: "#A65F78",
    lineHeight: 35,
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#493841",
  },

  headerRight: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#EADCE1",
  },

  headerEmoji: {
    fontSize: 21,
  },

  tableBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1E3E8",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    marginBottom: 19,
    borderWidth: 1,
    borderColor: "#E8D3DC",
  },

  tableDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#A76C83",
    marginRight: 8,
  },

  tableBadgeText: {
    color: "#956075",
    fontSize: 11,
    fontWeight: "800",
  },

  foodHero: {
    height: 245,
    backgroundColor: "#F1E4E9",
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
    elevation: 3,
    shadowColor: "#9D7786",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 13,
  },

  foodDecorationOne: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(255,255,255,0.3)",
    top: -75,
    left: -45,
  },

  foodDecorationTwo: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(216,161,179,0.25)",
    bottom: -80,
    right: -30,
  },

  foodLabel: {
    position: "absolute",
    top: 17,
    left: 17,
    backgroundColor: "rgba(255,255,255,0.78)",
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
  },

  foodLabelText: {
    fontSize: 9,
    fontWeight: "900",
    color: "#A66A80",
    letterSpacing: 1,
  },

  emojiContainer: {
    width: 150,
    height: 150,
    borderRadius: 48,
    backgroundColor: "rgba(255,255,255,0.78)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    elevation: 4,
    shadowColor: "#987382",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.09,
    shadowRadius: 12,
  },

  emoji: {
    fontSize: 82,
  },

  heroCaption: {
    position: "absolute",
    bottom: 17,
    color: "#997184",
    fontSize: 11,
    fontWeight: "700",
  },

  foodInformation: {
    marginTop: 25,
  },

  category: {
    color: "#A66A80",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginBottom: 7,
  },

  name: {
    fontSize: 27,
    fontWeight: "900",
    color: "#493841",
    letterSpacing: -0.5,
  },

  description: {
    fontSize: 13,
    color: "#94848B",
    lineHeight: 21,
    marginTop: 9,
  },

  priceContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#EADDE2",
  },

  priceLabel: {
    fontSize: 12,
    color: "#96858D",
    fontWeight: "600",
  },

  price: {
    fontSize: 21,
    fontWeight: "900",
    color: "#A65F78",
  },

  quantityCard: {
    backgroundColor: "rgba(255,255,255,0.82)",
    borderRadius: 22,
    padding: 17,
    marginTop: 19,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#EADCE2",
    elevation: 2,
    shadowColor: "#987382",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.045,
    shadowRadius: 10,
  },

  quantityInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },

  quantityTitle: {
    color: "#493841",
    fontSize: 13,
    fontWeight: "800",
  },

  quantitySubtitle: {
    color: "#A09298",
    fontSize: 10,
    marginTop: 5,
  },

  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  quantityButton: {
    width: 35,
    height: 35,
    borderRadius: 12,
    backgroundColor: "#F1E5E9",
    alignItems: "center",
    justifyContent: "center",
  },

  quantityButtonText: {
    color: "#A66A80",
    fontSize: 21,
    fontWeight: "800",
  },

  plusButton: {
    backgroundColor: "#B87990",
  },

  plusButtonText: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "800",
  },

  quantity: {
    color: "#493841",
    fontSize: 16,
    fontWeight: "900",
    minWidth: 18,
    textAlign: "center",
  },

  subtotalCard: {
    backgroundColor: "#F1E5E9",
    borderRadius: 21,
    padding: 18,
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#E9D6DE",
  },

  subtotalLabel: {
    color: "#79596A",
    fontSize: 12,
    fontWeight: "800",
  },

  subtotalHint: {
    color: "#A38A96",
    fontSize: 10,
    marginTop: 4,
  },

  subtotal: {
    color: "#A65F78",
    fontSize: 19,
    fontWeight: "900",
  },

  footer: {
    color: "#B49DA7",
    fontSize: 9,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 1,
    marginTop: 25,
  },

  bottomContainer: {
    backgroundColor: "rgba(255,255,255,0.96)",
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 22,
    borderTopWidth: 1,
    borderTopColor: "#EADDE2",
  },

  addButton: {
    backgroundColor: "#A96F85",
    minHeight: 56,
    borderRadius: 17,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 3,
    shadowColor: "#986579",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.13,
    shadowRadius: 9,
  },

  addButtonIcon: {
    width: 30,
    height: 30,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.19)",
    alignItems: "center",
    justifyContent: "center",
  },

  addButtonPlus: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "800",
  },

  addButtonText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    marginLeft: 10,
  },

  addButtonPrice: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },

  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },

  backButton: {
    alignItems: "center",
    paddingTop: 14,
  },

  backButtonText: {
    color: "#997D8A",
    fontSize: 11,
    fontWeight: "700",
  },
});
