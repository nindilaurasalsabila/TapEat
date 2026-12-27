import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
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

      const imageBytes = await readImageFile(selectedImage);

      const filePath = `${user.id}/avatar`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, imageBytes, {
          contentType: selectedMimeType,
          cacheControl: "0",
          upsert: true,
        });

      if (uploadError) throw uploadError;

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

  function cancelSelectedImage() {
    setSelectedImage(null);
    setMessage("");
  }

  const displayedImage = selectedImage ?? savedAvatarUrl;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <Text style={styles.eyebrow}>TAPEAT • DEVICE ACCESS</Text>

        <Text style={styles.title}>Foto Profil</Text>

        <Text style={styles.description}>
          Gunakan foto dari galeri perangkat sebagai identitas profil akun
          TapEat kamu.
        </Text>

        {/* PREVIEW FOTO */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Preview Foto Profil</Text>

          <View style={styles.imageContainer}>
            {loadingProfile ? (
              <ActivityIndicator size="large" color="#C66D8E" />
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

          {/* PILIH FOTO */}
          <Pressable
            style={[
              styles.selectButton,
              (uploading || loadingProfile) && styles.disabledButton,
            ]}
            onPress={pickProfileImage}
            disabled={uploading || loadingProfile}
          >
            <Text style={styles.buttonText}>Pilih Foto dari Galeri</Text>
          </Pressable>

          {/* SIMPAN DAN BATAL */}
          {selectedImage && (
            <>
              <Pressable
                style={[styles.saveButton, uploading && styles.disabledButton]}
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

        {/* INFORMASI */}
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Text style={{ fontSize: 20 }}>ℹ️</Text>
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Informasi Penyimpanan</Text>

            <Text style={styles.infoText}>
              Foto profil disimpan menggunakan Supabase Storage dan dihubungkan
              dengan ID akun pengguna. Foto dapat dimuat kembali ketika pengguna
              membuka halaman ini.
            </Text>
          </View>
        </View>

        {/* FOOTER */}
        <View style={styles.footerContainer}>
          <Text style={styles.footer}>
            TapEat • Menggunakan expo-image-picker dan Supabase Storage
          </Text>
        </View>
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
    padding: 20,
    paddingTop: 35,
    paddingBottom: 35,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#C66D8E",
    letterSpacing: 1,
    marginBottom: 10,
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#563F4B",
    marginBottom: 9,
  },
  description: {
    fontSize: 13,
    lineHeight: 22,
    color: "#947D88",
    marginBottom: 24,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EBD5DE",
    elevation: 2,
    shadowColor: "#B76A86",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#563F4B",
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
    borderColor: "#EBD5DE",
  },
  placeholder: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "#FCEEF3",
    borderWidth: 2,
    borderColor: "#EBD5DE",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderText: {
    fontSize: 60,
  },
  imageDescription: {
    fontSize: 13,
    color: "#947D88",
    marginBottom: 22,
    textAlign: "center",
  },
  selectButton: {
    width: "100%",
    backgroundColor: "#C66D8E",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 10,
  },
  saveButton: {
    width: "100%",
    backgroundColor: "#AD7188",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 10,
  },
  disabledButton: {
    opacity: 0.6,
  },
  cancelButton: {
    padding: 10,
    alignItems: "center",
  },
  cancelText: {
    color: "#947D88",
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
    color: "#947D88",
    textAlign: "center",
    marginTop: 12,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FCEEF3",
    borderRadius: 15,
    padding: 17,
    marginTop: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: "#F2DCE5",
  },
  infoIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  infoTitle: {
    color: "#B9577C",
    fontWeight: "bold",
    fontSize: 14,
    marginBottom: 7,
  },
  infoText: {
    color: "#806B76",
    fontSize: 12,
    lineHeight: 19,
  },
  footerContainer: {
    alignItems: "center",
    marginTop: 25,
  },
  footer: {
    textAlign: "center",
    color: "#A28A95",
    fontSize: 11,
  },
});
