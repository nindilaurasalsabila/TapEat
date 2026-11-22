import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { isSupabaseConfigured, supabaseConfigError } from "../services/supabase";
import { styles } from "../styles/styles";

export default function AuthScreen() {
  const router = useRouter();
  const { user, authLoading, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (user) router.replace("/");
  }, [user, router]);

  const submit = async () => {
    if (!email.trim() || password.length < 6) {
      Alert.alert("Validasi", "Masukkan email dan password minimal 6 karakter.");
      return;
    }

    const error =
      mode === "signin"
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password);

    if (error) {
      Alert.alert("Autentikasi gagal", error);
    } else if (mode === "signup") {
      Alert.alert(
        "Pendaftaran berhasil",
        "Cek email untuk verifikasi jika diperlukan, lalu masuk menggunakan akun yang sama.",
      );
    } else {
      router.replace("/");
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <View style={[styles.container, { justifyContent: "center", padding: 20 }]}>
        <Text style={styles.logo}>TapEat</Text>
        <Text style={[styles.sectionTitle, { marginTop: 12, marginBottom: 20 }]}>
          Konfigurasi Supabase Belum Lengkap
        </Text>
        <Text style={{ textAlign: "center", marginBottom: 20 }}>
          {supabaseConfigError}
        </Text>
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
        onChangeText={setEmail}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        style={{ borderWidth: 1, borderColor: "#ddd", borderRadius: 10, padding: 14, marginBottom: 12 }}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        secureTextEntry
        style={{ borderWidth: 1, borderColor: "#ddd", borderRadius: 10, padding: 14, marginBottom: 12 }}
      />

      <Pressable style={styles.button} onPress={submit} disabled={authLoading}>
        {authLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={[styles.buttonText, { textAlign: "center" }]}
            >{mode === "signin" ? "Masuk" : "Daftar"}</Text>
        )}
      </Pressable>

      <Pressable
        style={{ marginTop: 16, alignItems: "center" }}
        onPress={() => setMode(mode === "signin" ? "signup" : "signin")}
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
