import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

import { File as ExpoFile } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";

import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../services/supabase";

const BUCKET_NAME = "avatars";
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export default function ProfilePhotoScreen() {
  const { user } = useAuth();

  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const [savedAvatarUrl, setSavedAvatarUrl] = useState<string | null>(null);

  const [selectedMimeType, setSelectedMimeType] = useState("image/jpeg");

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [message, setMessage] = useState("");

  // Mengambil foto profil yang sudah tersimpan
  const loadSavedPhoto = useCallback(async () => {
    if (!supabase || !user?.id) {
      setSavedAvatarUrl(null);
      setLoadingProfile(false);
      setMessage("Silakan login untuk menggunakan foto profil.");
      return;
    }

    setLoadingProfile(true);

    try {
      const { data, error } = await supabase
        .from("tapeat_profiles")
        .select("avatar_path")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (data?.avatar_path) {
        const { data: publicData } = supabase.storage
          .from(BUCKET_NAME)
          .getPublicUrl(data.avatar_path);

        // Parameter versi membantu memperbarui cache gambar
        setSavedAvatarUrl(`${publicData.publicUrl}?v=${Date.now()}`);
      } else {
        setSavedAvatarUrl(null);
      }
    } catch (error) {
      console.error("Gagal memuat foto profil:", error);

      setMessage(
        error instanceof Error ? error.message : "Gagal memuat foto profil.",
      );
    } finally {
      setLoadingProfile(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadSavedPhoto();
  }, [loadSavedPhoto]);

  // Membuka galeri perangkat
  async function pickProfileImage() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Izin Ditolak",
          "TapEat membutuhkan izin untuk mengakses galeri foto.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled) return;

      const asset = result.assets[0];

      if (asset.fileSize && asset.fileSize > MAX_FILE_SIZE) {
        Alert.alert(
          "Ukuran Foto Terlalu Besar",
          "Pilih foto dengan ukuran maksimal 5 MB.",
        );
        return;
      }

      setSelectedImage(asset.uri);
      setSelectedMimeType(asset.mimeType ?? "image/jpeg");
      setMessage(
        "Foto sudah dipilih. Tekan Simpan Foto Profil untuk menyimpan.",
      );
    } catch (error) {
      Alert.alert(
        "Gagal Memilih Foto",
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membuka galeri.",
      );
    }
  }

  // Membaca file foto sebagai data binary
  async function readImageFile(uri: string) {
    if (Platform.OS === "web") {
      const response = await fetch(uri);

      if (!response.ok) {
        throw new Error("Gagal membaca file foto.");
      }

      return await response.arrayBuffer();
    }

    const file = new ExpoFile(uri);
    return await file.bytes();
  }

  // Mengunggah foto dan menyimpan path ke database
  async function saveProfilePhoto() {
    if (!supabase) {
      Alert.alert("Supabase Tidak Tersedia", "Periksa konfigurasi Supabase.");
      return;
    }

    if (!user?.id) {
      Alert.alert("Belum Login", "Silakan login terlebih dahulu.");
      return;
    }

    if (!selectedImage) {
      Alert.alert("Pilih Foto", "Pilih foto dari galeri sebelum menyimpan.");
      return;
    }

    try {
      setUploading(true);
      setMessage("Sedang memproses foto...");

      // Membaca isi file dari perangkat
      const imageBytes = await readImageFile(selectedImage);

      // Satu lokasi file tetap untuk setiap pengguna
      const filePath = `${user.id}/avatar`;

      // Upload foto ke Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, imageBytes, {
          contentType: selectedMimeType,
          cacheControl: "0",
          upsert: true,
        });

      if (uploadError) throw uploadError;

      // Simpan lokasi file ke tabel profil
      const { error: databaseError } = await supabase
        .from("tapeat_profiles")
        .upsert(
          {
            user_id: user.id,
            avatar_path: filePath,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "user_id",
          },
        );

      if (databaseError) throw databaseError;

      // Ambil URL foto setelah berhasil disimpan
      const { data: publicData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(filePath);

      setSavedAvatarUrl(`${publicData.publicUrl}?v=${Date.now()}`);

      setSelectedImage(null);
      setMessage("Foto profil berhasil disimpan ke akun TapEat.");

      Alert.alert(
        "Berhasil",
        "Foto profil berhasil disimpan dan terhubung dengan akun kamu.",
      );
    } catch (error) {
      console.error("Gagal menyimpan foto:", error);

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat menyimpan foto.";

      setMessage("Gagal menyimpan foto: " + errorMessage);

      Alert.alert("Gagal Menyimpan Foto", errorMessage);
    } finally {
      setUploading(false);
    }
  }

  // Membatalkan foto yang baru dipilih
  function cancelSelectedImage() {
    setSelectedImage(null);
    setMessage("");
  }

  const displayedImage = selectedImage ?? savedAvatarUrl;

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>TAPEAT • DEVICE ACCESS</Text>

      <Text style={styles.title}>Foto Profil</Text>

      <Text style={styles.description}>
        Gunakan foto dari galeri perangkat sebagai identitas profil akun TapEat
        kamu.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Preview Foto Profil</Text>

        <View style={styles.imageContainer}>
          {loadingProfile ? (
            <ActivityIndicator size="large" color="#2563EB" />
          ) : displayedImage ? (
            <Image
              source={{ uri: displayedImage }}
              style={styles.profileImage}
            />
          ) : (
            <View style={styles.placeholder}>
              <Text style={styles.placeholderText}>👤</Text>
            </View>
          )}
        </View>

        <Text style={styles.imageDescription}>
          {selectedImage
            ? "Foto baru dipilih, belum disimpan."
            : savedAvatarUrl
              ? "Foto profil sudah tersimpan."
              : "Belum ada foto profil."}
        </Text>

        <Pressable
          style={styles.selectButton}
          onPress={pickProfileImage}
          disabled={uploading || loadingProfile}
        >
          <Text style={styles.buttonText}>Pilih Foto dari Galeri</Text>
        </Pressable>

        {selectedImage && (
          <>
            <Pressable
              style={styles.saveButton}
              onPress={saveProfilePhoto}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Simpan Foto Profil</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={cancelSelectedImage}
              disabled={uploading}
            >
              <Text style={styles.cancelText}>Batal</Text>
            </Pressable>
          </>
        )}

        {message !== "" && <Text style={styles.message}>{message}</Text>}
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Informasi Penyimpanan</Text>

        <Text style={styles.infoText}>
          Foto profil disimpan menggunakan Supabase Storage dan dihubungkan
          dengan ID akun pengguna. Foto dapat dimuat kembali ketika pengguna
          membuka halaman ini.
        </Text>
      </View>

      <Text style={styles.footer}>
        TapEat • Menggunakan expo-image-picker dan Supabase Storage
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    padding: 24,
    paddingTop: 30,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#2563EB",
    letterSpacing: 1,
    marginBottom: 10,
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 9,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: "#64748B",
    marginBottom: 25,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 22,
  },
  imageContainer: {
    width: 150,
    height: 150,
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  profileImage: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 3,
    borderColor: "#DBEAFE",
  },
  placeholder: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: {
    fontSize: 60,
  },
  imageDescription: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 22,
    textAlign: "center",
  },
  selectButton: {
    width: "100%",
    backgroundColor: "#2563EB",
    padding: 15,
    borderRadius: 11,
    alignItems: "center",
    marginBottom: 10,
  },
  saveButton: {
    width: "100%",
    backgroundColor: "#16A36A",
    padding: 15,
    borderRadius: 11,
    alignItems: "center",
    marginBottom: 10,
  },
  cancelButton: {
    padding: 10,
    alignItems: "center",
  },
  cancelText: {
    color: "#64748B",
    fontWeight: "600",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
  message: {
    fontSize: 12,
    lineHeight: 19,
    color: "#475569",
    textAlign: "center",
    marginTop: 12,
  },
  infoCard: {
    backgroundColor: "#EFF6FF",
    borderRadius: 13,
    padding: 17,
    marginTop: 20,
  },
  infoTitle: {
    color: "#1E40AF",
    fontWeight: "bold",
    fontSize: 14,
    marginBottom: 7,
  },
  infoText: {
    color: "#475569",
    fontSize: 12,
    lineHeight: 19,
  },
  footer: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 11,
    marginTop: 25,
  },
});
