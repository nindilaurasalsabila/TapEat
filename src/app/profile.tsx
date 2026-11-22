import { useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { useAuth } from "../contexts/AuthContext";

export default function Profile() {
  const router = useRouter();
  const { user, authLoading, signOut } = useAuth();
  const [message, setMessage] = useState("");

  const handleLogout = async () => {
    if (authLoading) return;

    setMessage("Sedang keluar...");

    try {
      const error = await signOut();

      if (error) {
        setMessage("Gagal keluar: " + error);
        return;
      }

      router.replace("/auth");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#F8F9FB" }}
      contentContainerStyle={{ padding: 20 }}
    >
      {/* HEADER */}
      <Pressable onPress={() => router.back()} style={{ marginBottom: 25 }}>
        <Text style={{ fontSize: 15, color: "#555" }}>← Kembali</Text>
      </Pressable>

      <Text
        style={{
          fontSize: 22,
          fontWeight: "bold",
          color: "#171717",
          marginBottom: 20,
        }}
      >
        Profil Akun
      </Text>

      {/* AKUN AKTIF */}
      <View
        style={{
          backgroundColor: "#FFFFFF",
          padding: 18,
          borderRadius: 14,
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1,
          borderColor: "#EEEEEE",
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: "#EEEEFF",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 23 }}>👤</Text>
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ fontSize: 15, fontWeight: "bold" }}>Akun Saya</Text>

          <Text
            style={{
              fontSize: 12,
              color: "#777",
              marginTop: 4,
            }}
          >
            {user?.email ?? "Email tidak tersedia"}
          </Text>

          <Text
            style={{
              fontSize: 11,
              color: "#16A34A",
              marginTop: 5,
              fontWeight: "600",
            }}
          >
            ● Sedang digunakan
          </Text>
        </View>
      </View>

      {/* DAFTAR AKUN */}
      <Text
        style={{
          fontSize: 15,
          fontWeight: "bold",
          marginTop: 28,
          marginBottom: 12,
          color: "#171717",
        }}
      >
        Akun yang Pernah Digunakan
      </Text>

      <View
        style={{
          backgroundColor: "#FFFFFF",
          padding: 16,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: "#EEEEEE",
        }}
      >
        <Text style={{ fontSize: 13, color: "#888", lineHeight: 20 }}>
          Belum ada akun lain yang tersimpan.
        </Text>
      </View>

      {/* LOGOUT */}
      <Pressable
        onPress={handleLogout}
        disabled={authLoading}
        style={{
          backgroundColor: "#FFF1F0",
          padding: 15,
          borderRadius: 12,
          alignItems: "center",
          marginTop: 28,
          borderWidth: 1,
          borderColor: "#FFD6D3",
          opacity: authLoading ? 0.6 : 1,
        }}
      >
        {authLoading ? (
          <ActivityIndicator color="#DC2626" />
        ) : (
          <Text
            style={{
              color: "#DC2626",
              fontSize: 14,
              fontWeight: "bold",
            }}
          >
            Keluar dari Akun
          </Text>
        )}
      </Pressable>

      {message !== "" && (
        <Text
          style={{
            marginTop: 12,
            textAlign: "center",
            color: "#666",
            fontSize: 12,
          }}
        >
          {message}
        </Text>
      )}
    </ScrollView>
  );
}
