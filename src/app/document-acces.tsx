import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const COLORS = {
  background: "#FBF7F8",
  white: "#FFFFFF",
  dark: "#49313C",
  rose: "#C66D8E",
  roseLight: "#F8EAF0",
  text: "#49313C",
  muted: "#A28A95",
  border: "#F2DCE5",
  green: "#6A9A7B",
};

type SavedDocument = {
  name: string;
  uri: string;
  size?: number;
  mimeType?: string;
};

const DOCUMENT_STORAGE_KEY = "tapeat_saved_document";

export default function DocumentAccessScreen() {
  const [document, setDocument] = useState<SavedDocument | null>(null);
  const [loading, setLoading] = useState(false);

  // Memuat metadata dokumen yang sebelumnya tersimpan
  useEffect(() => {
    let isMounted = true;

    const loadSavedDocument = async () => {
      try {
        const savedData = await SecureStore.getItemAsync(DOCUMENT_STORAGE_KEY);

        if (!savedData) return;

        const parsed: SavedDocument = JSON.parse(savedData);
        const savedFile = new File(parsed.uri);

        if (savedFile.exists) {
          if (isMounted) {
            setDocument(parsed);
          }
        } else {
          await SecureStore.deleteItemAsync(DOCUMENT_STORAGE_KEY);
        }
      } catch (error) {
        console.error("Load document error:", error);
      }
    };

    loadSavedDocument();

    return () => {
      isMounted = false;
    };
  }, []);

  // Memilih dan menyimpan dokumen PDF
  const pickDocument = async () => {
    let destinationFile: File | null = null;

    try {
      setLoading(true);

      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf"],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;

      const selectedDocument = result.assets[0];

      const safeName = selectedDocument.name.replace(/[^\w.-]/g, "_");

      const savedFileName = `${Date.now()}_${safeName}`;

      const sourceFile = new File(selectedDocument.uri);

      destinationFile = new File(Paths.document, savedFileName);

      // Salin PDF ke penyimpanan internal aplikasi
      await sourceFile.copy(destinationFile);

      const secureStoreAvailable = await SecureStore.isAvailableAsync();

      if (!secureStoreAvailable) {
        throw new Error("Secure Store tidak tersedia.");
      }

      const savedDocument: SavedDocument = {
        name: selectedDocument.name,
        uri: destinationFile.uri,
        size: selectedDocument.size,
        mimeType: selectedDocument.mimeType,
      };

      // Simpan metadata dokumen secara terenkripsi
      await SecureStore.setItemAsync(
        DOCUMENT_STORAGE_KEY,
        JSON.stringify(savedDocument),
      );

      setDocument(savedDocument);

      Alert.alert(
        "Berhasil",
        "Dokumen PDF berhasil disimpan di penyimpanan internal aplikasi.",
      );
    } catch (error) {
      console.error("Save document error:", error);

      // Bersihkan file jika proses penyimpanan gagal
      try {
        if (destinationFile?.exists) {
          destinationFile.delete();
        }
      } catch (cleanupError) {
        console.error("File cleanup error:", cleanupError);
      }

      Alert.alert(
        "Gagal",
        "Dokumen tidak berhasil disimpan. Silakan coba kembali.",
      );
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (size?: number) => {
    if (size === undefined) return "Ukuran tidak diketahui";
    return `${(size / 1024).toFixed(2)} KB`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.overline}>TAPEAT / SYSTEM</Text>
        <Text style={styles.title}>Dokumen Saya</Text>
        <Text style={styles.description}>
          Pilih dan lihat informasi dokumen PDF dari perangkat kamu.
        </Text>
      </View>

      <View style={styles.mainCard}>
        <View style={styles.iconContainer}>
          <Text style={styles.pdfIcon}>PDF</Text>
        </View>

        <Text style={styles.cardTitle}>Document Picker</Text>
        <Text style={styles.cardDescription}>
          Pilih dokumen PDF yang tersimpan di perangkat untuk melihat detail
          file.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
            loading && styles.buttonDisabled,
          ]}
          onPress={pickDocument}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Pilih Dokumen PDF</Text>
          )}
        </Pressable>

        <Text style={styles.supportText}>Format yang didukung: PDF</Text>
      </View>

      {document ? (
        <View style={styles.documentCard}>
          <View style={styles.documentHeader}>
            <View style={styles.fileIcon}>
              <Text style={styles.fileIconText}>PDF</Text>
            </View>

            <View style={styles.documentHeaderInfo}>
              <Text style={styles.documentTitle}>
                Dokumen Berhasil Disimpan
              </Text>
              <Text style={styles.documentSubtitle}>
                File tersimpan di penyimpanan internal aplikasi.
              </Text>
            </View>

            <View style={styles.successDot} />
          </View>

          <View style={styles.separator} />

          <Text style={styles.label}>Nama File</Text>
          <Text style={styles.value}>{document.name}</Text>

          <Text style={styles.label}>Ukuran File</Text>
          <Text style={styles.value}>{formatFileSize(document.size)}</Text>

          <Text style={styles.label}>Tipe File</Text>
          <Text style={styles.value}>
            {document.mimeType ?? "Tidak diketahui"}
          </Text>
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Belum Ada Dokumen</Text>
          <Text style={styles.emptyDescription}>
            Dokumen yang kamu pilih nantinya akan ditampilkan di bagian ini.
          </Text>
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.footerLine} />
        <Text style={styles.footerBrand}>TAPEAT</Text>
        <Text style={styles.footerCaption}>DOCUMENT MANAGEMENT</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 21,
    paddingTop: 35,
    paddingBottom: 25,
  },
  header: {
    marginBottom: 25,
  },
  overline: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    color: COLORS.muted,
    marginBottom: 8,
  },
  title: {
    fontSize: 29,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: COLORS.dark,
  },
  description: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.muted,
    marginTop: 7,
  },
  mainCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: "center",
  },
  iconContainer: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: COLORS.roseLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },
  pdfIcon: {
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.rose,
    letterSpacing: 1,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
  },
  cardDescription: {
    fontSize: 11,
    color: COLORS.muted,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 7,
    marginBottom: 20,
  },
  button: {
    width: "100%",
    backgroundColor: COLORS.rose,
    paddingVertical: 15,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  supportText: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 12,
  },
  documentCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 17,
    borderRadius: 15,
    marginTop: 18,
  },
  documentHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  fileIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.roseLight,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 11,
  },
  fileIconText: {
    fontSize: 11,
    fontWeight: "900",
    color: COLORS.rose,
  },
  documentHeaderInfo: {
    flex: 1,
  },
  documentTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.text,
  },
  documentSubtitle: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },
  successDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 15,
  },
  label: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
    marginTop: 12,
  },
  value: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
    marginTop: 5,
  },
  emptyCard: {
    backgroundColor: "#FBF1F5",
    borderRadius: 14,
    padding: 17,
    marginTop: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  emptyDescription: {
    fontSize: 10,
    lineHeight: 17,
    color: COLORS.muted,
    marginTop: 5,
  },
  footer: {
    alignItems: "center",
    marginTop: 30,
  },
  footerLine: {
    width: "100%",
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 15,
  },
  footerBrand: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 2,
    color: COLORS.dark,
  },
  footerCaption: {
    fontSize: 8,
    letterSpacing: 1.2,
    color: COLORS.muted,
    marginTop: 5,
  },
});
