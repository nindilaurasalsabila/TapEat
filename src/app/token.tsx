import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { deleteToken, getToken, setToken } from "../services/tokenManager";

export default function TokenScreen() {
  const [tokenInput, setTokenInput] = useState("");
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Memeriksa token...");

  // Mengambil status token dari SecureStore
  const loadToken = useCallback(async () => {
    setLoading(true);

    try {
      const savedToken = await getToken();

      setHasToken(Boolean(savedToken));

      setMessage(
        savedToken
          ? "Token berhasil ditemukan di penyimpanan."
          : "Belum ada token yang tersimpan.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal mengambil token.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Memeriksa token ketika halaman dibuka
  useEffect(() => {
    void loadToken();
  }, [loadToken]);

  // Menyimpan token
  const handleSaveToken = async () => {
    if (!tokenInput.trim()) {
      Alert.alert("Perhatian", "Masukkan token terlebih dahulu.");
      return;
    }

    setLoading(true);

    try {
      await setToken(tokenInput.trim());

      setTokenInput("");
      setHasToken(true);
      setMessage("Token berhasil disimpan menggunakan SecureStore.");

      Alert.alert("Berhasil", "Token berhasil disimpan.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal menyimpan token.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Menghapus token
  const handleDeleteToken = async () => {
    setLoading(true);

    try {
      await deleteToken();

      setHasToken(false);
      setMessage("Token berhasil dihapus.");

      Alert.alert("Berhasil", "Token berhasil dihapus.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal menghapus token.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>TapEat Token Manager</Text>

      <Text style={styles.subtitle}>
        Pengelolaan penyimpanan token menggunakan SecureStore.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Status Penyimpanan</Text>

        {loading ? (
          <ActivityIndicator color="#16A36A" />
        ) : (
          <Text style={styles.status}>
            {hasToken === null
              ? "Belum diperiksa"
              : hasToken
                ? "Token tersimpan"
                : "Token belum tersedia"}
          </Text>
        )}

        <Text style={styles.message}>{message}</Text>
      </View>

      <Text style={styles.label}>Masukkan Token Uji</Text>

      <TextInput
        style={styles.input}
        value={tokenInput}
        onChangeText={setTokenInput}
        placeholder="Masukkan token untuk pengujian"
        autoCapitalize="none"
        secureTextEntry
      />

      <Pressable
        style={styles.saveButton}
        onPress={handleSaveToken}
        disabled={loading}
      >
        <Text style={styles.buttonText}>Simpan Token</Text>
      </Pressable>

      <Pressable
        style={styles.checkButton}
        onPress={loadToken}
        disabled={loading}
      >
        <Text style={styles.buttonText}>Periksa Token</Text>
      </Pressable>

      <Pressable
        style={styles.deleteButton}
        onPress={handleDeleteToken}
        disabled={loading}
      >
        <Text style={styles.buttonText}>Hapus Token</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    padding: 24,
    justifyContent: "center",
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 8,
  },
  subtitle: {
    color: "#64748B",
    fontSize: 14,
    marginBottom: 25,
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 12,
    marginBottom: 22,
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#334155",
    marginBottom: 9,
  },
  status: {
    color: "#16A36A",
    fontWeight: "bold",
    fontSize: 16,
  },
  message: {
    color: "#64748B",
    fontSize: 13,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 14,
    marginBottom: 15,
    color: "#172554",
  },
  saveButton: {
    backgroundColor: "#16A36A",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 10,
  },
  checkButton: {
    backgroundColor: "#2563EB",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 10,
  },
  deleteButton: {
    backgroundColor: "#DC2626",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
});
