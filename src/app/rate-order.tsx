import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../contexts/AuthContext";
import { isSupabaseConfigured, supabase } from "../services/supabase";

type Order = {
  id: string;
  order_code: string | null;
  order_status: string | null;
  total_amount: number | null;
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
  star: "#F2B84B",
};

export default function RateOrder() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { user } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    loadOrder();
  }, [orderId, user?.id]);

  async function loadOrder() {
    if (!user?.id || !orderId) {
      setErrorMessage("Data pesanan tidak ditemukan.");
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
        .select("id, order_code, order_status, total_amount")
        .eq("id", orderId)
        .eq("user_id", user.id)
        .single();

      if (error) throw error;

      if (data.order_status !== "completed") {
        setErrorMessage("Rating hanya tersedia untuk pesanan yang selesai.");
        setOrder(null);
        return;
      }

      setOrder(data as Order);

      const { data: review, error: reviewError } = await supabase
        .from("tapeat_order_reviews")
        .select("rating, comment")
        .eq("order_id", orderId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (reviewError) throw reviewError;

      if (review) {
        setRating(review.rating);
        setComment(review.comment || "");
      }
    } catch (error) {
      console.error("Gagal memuat pesanan:", error);
      setErrorMessage("Pesanan tidak ditemukan atau gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }

  async function submitRating() {
    if (!rating) {
      Alert.alert("Pilih Rating", "Silakan pilih bintang terlebih dahulu.");
      return;
    }

    if (!user?.id || !order || !supabase) return;

    setSaving(true);

    try {
      const { error } = await supabase.from("tapeat_order_reviews").insert({
        order_id: order.id,
        user_id: user.id,
        rating,
        comment: comment.trim() || null,
      });

      if (error) throw error;

      Alert.alert(
        "Terima Kasih! ❤️",
        "Rating kamu berhasil dikirim. Terima kasih sudah menggunakan TapEat!",
        [
          {
            text: "Kembali ke Riwayat",
            onPress: () => router.replace("/order-history"),
          },
        ],
      );
    } catch (error: any) {
      console.error("Gagal menyimpan rating:", error);

      if (error?.code === "23505") {
        Alert.alert("Sudah Dinilai", "Pesanan ini sudah memiliki rating.", [
          { text: "Kembali", onPress: () => router.replace("/order-history") },
        ]);
      } else {
        Alert.alert(
          "Gagal Mengirim",
          "Rating belum berhasil disimpan. Silakan coba lagi.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.muted}>Memuat pesanan...</Text>
      </View>
    );
  }

  if (errorMessage || !order) {
    return (
      <View style={styles.centerScreen}>
        <Text style={styles.emoji}>🧾</Text>
        <Text style={styles.title}>Pesanan Tidak Tersedia</Text>
        <Text style={styles.muted}>{errorMessage}</Text>
        <Pressable
          style={styles.button}
          onPress={() => router.replace("/order-history")}
        >
          <Text style={styles.buttonText}>Kembali ke Riwayat</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        onPress={() => router.replace("/order-history")}
        style={styles.backButton}
      >
        <Text style={styles.backText}>← Kembali ke Riwayat</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.emoji}>💗</Text>
        <Text style={styles.title}>Beri Penilaian</Text>
        <Text style={styles.subtitle}>
          Bagaimana pengalamanmu memesan makanan di TapEat?
        </Text>
      </View>

      <View style={styles.orderCard}>
        <Text style={styles.orderLabel}>PESANAN SELESAI</Text>
        <Text style={styles.orderCode}>{order.order_code || order.id}</Text>
        <Text style={styles.orderTotal}>
          Total Rp {(order.total_amount ?? 0).toLocaleString("id-ID")}
        </Text>
      </View>

      <View style={styles.ratingCard}>
        <Text style={styles.question}>Bagaimana penilaianmu?</Text>
        <Text style={styles.hint}>Ketuk bintang untuk memberikan rating.</Text>

        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Pressable
              key={star}
              onPress={() => setRating(star)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${star} bintang`}
            >
              <Text
                style={[
                  styles.star,
                  { color: star <= rating ? COLORS.star : "#E6DDE1" },
                ]}
              >
                ★
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.ratingLabel}>
          {rating === 0
            ? "Belum ada rating"
            : rating === 1
              ? "Kurang Baik"
              : rating === 2
                ? "Cukup"
                : rating === 3
                  ? "Baik"
                  : rating === 4
                    ? "Sangat Baik"
                    : "Sempurna!"}
        </Text>
      </View>

      <View style={styles.commentCard}>
        <Text style={styles.question}>Bagikan pengalamanmu</Text>
        <Text style={styles.hint}>Komentar (opsional)</Text>

        <TextInput
          style={styles.input}
          placeholder="Ceritakan pengalamanmu menggunakan TapEat..."
          placeholderTextColor="#B5A2AA"
          multiline
          textAlignVertical="top"
          value={comment}
          onChangeText={setComment}
          maxLength={500}
        />

        <Text style={styles.counter}>{comment.length}/500</Text>
      </View>

      <Pressable
        style={[
          styles.button,
          (saving || rating === 0) && styles.buttonDisabled,
        ]}
        onPress={submitRating}
        disabled={saving || rating === 0}
      >
        {saving ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Kirim Rating ❤️</Text>
        )}
      </Pressable>

      <Text style={styles.footer}>Terima kasih telah memilih TapEat!</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  centerScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  backButton: {
    marginBottom: 25,
  },
  backText: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: "700",
  },
  header: {
    alignItems: "center",
    marginBottom: 22,
  },
  emoji: {
    fontSize: 43,
    marginBottom: 10,
  },
  title: {
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 7,
  },
  orderCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 16,
    padding: 17,
    marginBottom: 16,
  },
  orderLabel: {
    color: COLORS.primaryDark,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  orderCode: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 7,
  },
  orderTotal: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 5,
  },
  ratingCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    padding: 20,
    alignItems: "center",
    marginBottom: 16,
  },
  question: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  hint: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 6,
  },
  stars: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
  },
  star: {
    fontSize: 39,
  },
  ratingLabel: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 10,
  },
  commentCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    padding: 17,
    marginBottom: 18,
  },
  input: {
    minHeight: 115,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 13,
    color: COLORS.text,
    fontSize: 12,
    backgroundColor: "#FFFCFD",
  },
  counter: {
    color: COLORS.muted,
    fontSize: 10,
    textAlign: "right",
    marginTop: 7,
  },
  button: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 15,
    borderRadius: 13,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  muted: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 10,
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 18,
  },
});
