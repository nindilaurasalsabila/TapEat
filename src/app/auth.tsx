import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../contexts/AuthContext";
import { saveAccountEmail } from "../services/accountHistory";
import {
  isSupabaseConfigured,
  supabaseConfigError,
} from "../services/supabase";
import { styles } from "../styles/styles";

export default function AuthScreen() {
  const router = useRouter();

  const { user, authLoading, signIn, signUp } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (user) {
      router.replace("/");
    }
  }, [user, router]);

  const submit = async () => {
    console.log("TOMBOL DIKLIK:", mode);

    setMessage("Sedang menghubungi Supabase...");

    if (!email.trim() || password.length < 6) {
      setMessage("Email harus diisi dan password minimal 6 karakter.");
      return;
    }

    try {
      let error: string | null;

      if (mode === "signup") {
        error = await signUp(email.trim(), password);
      } else {
        error = await signIn(email.trim(), password);
      }

      console.log("HASIL AUTENTIKASI:", error);

      if (error) {
        setMessage("Gagal: " + error);
        return;
      }

      if (mode === "signup") {
        setMessage(
          "Pendaftaran berhasil! Jika verifikasi email aktif, silakan cek email kamu sebelum login.",
        );
        return;
      }

      // Simpan email setelah login berhasil
      await saveAccountEmail(email.trim());

      setMessage("Login berhasil!");
      router.replace("/");
    } catch (error) {
      console.error("ERROR AUTENTIKASI:", error);

      setMessage(
        "Terjadi kesalahan: " +
          (error instanceof Error
            ? error.message
            : "Kesalahan tidak diketahui."),
      );
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <View
        style={[styles.container, { justifyContent: "center", padding: 20 }]}
      >
        <Text style={styles.logo}>TapEat</Text>
        <Text style={styles.sectionTitle}>
          Konfigurasi Supabase Belum Lengkap
        </Text>
        <Text>{supabaseConfigError}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { justifyContent: "center", padding: 20 }]}>
      <Text style={styles.logo}>TapEat</Text>

      <Text style={[styles.sectionTitle, { marginTop: 12, marginBottom: 20 }]}>
        {mode === "signin" ? "Masuk ke akun" : "Daftar akun baru"}
      </Text>

      <TextInput
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setMessage("");
        }}
        placeholder="Email"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        style={{
          borderWidth: 1,
          borderColor: "#ddd",
          borderRadius: 10,
          padding: 14,
          marginBottom: 12,
        }}
      />

      <TextInput
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setMessage("");
        }}
        placeholder="Password minimal 6 karakter"
        secureTextEntry
        style={{
          borderWidth: 1,
          borderColor: "#ddd",
          borderRadius: 10,
          padding: 14,
          marginBottom: 12,
        }}
      />

      <Pressable style={styles.button} onPress={submit} disabled={authLoading}>
        {authLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={[styles.buttonText, { textAlign: "center" }]}>
            {mode === "signin" ? "Masuk" : "Daftar"}
          </Text>
        )}
      </Pressable>

      {message !== "" && (
        <Text
          style={{
            marginTop: 16,
            textAlign: "center",
            color:
              message.startsWith("Gagal") || message.startsWith("Terjadi")
                ? "red"
                : "#2563eb",
          }}
        >
          {message}
        </Text>
      )}

      <Pressable
        style={{ marginTop: 16, alignItems: "center" }}
        disabled={authLoading}
        onPress={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setMessage("");
        }}
      >
        <Text style={{ color: "#171717" }}>
          {mode === "signin"
            ? "Belum punya akun? Daftar"
            : "Sudah punya akun? Masuk"}
        </Text>
      </Pressable>
    </View>
  );
}
