import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

export default function DocumentAccessScreen() {
  const [document, setDocument] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [loading, setLoading] = useState(false);

  const pickDocument = async () => {
    try {
      setLoading(true);

      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf"],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) {
        return;
      }

      const selectedDocument = result.assets[0];
      setDocument(selectedDocument);
    } catch (error) {
      Alert.alert("Error", "Gagal memilih dokumen.");
      console.log(error);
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
      <Text style={styles.title}>Document Picker</Text>

      <Text style={styles.description}>
        Pilih dokumen PDF dari perangkat kamu.
      </Text>

      <Pressable
        style={styles.button}
        onPress={pickDocument}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Pilih Dokumen</Text>
        )}
      </Pressable>

      {document && (
        <View style={styles.documentCard}>
          <Text style={styles.documentTitle}>Dokumen Berhasil Dipilih</Text>

          <Text style={styles.label}>Nama File:</Text>
          <Text style={styles.value}>{document.name}</Text>

          <Text style={styles.label}>Ukuran:</Text>
          <Text style={styles.value}>{formatFileSize(document.size)}</Text>

          <Text style={styles.label}>Tipe File:</Text>
          <Text style={styles.value}>
            {document.mimeType ?? "Tidak diketahui"}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
    padding: 24,
    justifyContent: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#222222",
    textAlign: "center",
  },
  description: {
    fontSize: 15,
    color: "#666666",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 30,
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  documentCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 12,
    marginTop: 25,
  },
  documentTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#16A34A",
  },
  label: {
    fontSize: 13,
    color: "#777777",
    marginTop: 10,
  },
  value: {
    fontSize: 15,
    color: "#222222",
    marginTop: 4,
  },
});
