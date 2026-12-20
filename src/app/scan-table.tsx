import {
    CameraView,
    useCameraPermissions,
    type BarcodeScanningResult,
} from "expo-camera";
import { useIsFocused, useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

type ScanResult = {
  tableNumber: string | null;
  rawData: string;
};

function getTableNumber(data: string): string | null {
  const match = data
    .trim()
    .toUpperCase()
    .match(/^TAPEAT[:|/\s-]+MEJA[:|/\s-]+(\d{1,3})$/);

  return match ? match[1].padStart(2, "0") : null;
}

export default function ScanTableScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [scanned, setScanned] = useState(false);

  function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (scanned) return;

    setScanResult({
      tableNumber: getTableNumber(result.data),
      rawData: result.data,
    });
    setScanned(true);
  }

  function scanAgain() {
    setScanResult(null);
    setScanned(false);
  }

  function useSelectedTable() {
    if (!scanResult?.tableNumber) return;

    // Mengirim nomor meja ke halaman beranda.
    // Menu di beranda hanya ditampilkan setelah nomor meja valid diterima.
    router.replace({
      pathname: "/",
      params: { table: scanResult.tableNumber },
    });
  }

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#16A36A" size="large" />
        <Text style={styles.description}>Memeriksa izin kamera...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <View style={styles.permissionIcon}>
          <Text style={{ fontSize: 32 }}>📷</Text>
        </View>
        <Text style={styles.title}>Izin Akses Kamera</Text>
        <Text style={styles.description}>
          TapEat membutuhkan akses kamera untuk memindai QR Code nomor meja.
        </Text>
        <Pressable style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Izinkan Kamera</Text>
        </Pressable>
      </View>
    );
  }
 
  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>TAPEAT • PEMESANAN DINE-IN</Text>
      <Text style={styles.title}>Scan QR Meja</Text>
      <Text style={styles.description}>
        Pindai QR Code pada meja kantin. Setelah nomor meja dikenali, kamu bisa
        melanjutkan ke daftar menu TapEat.
      </Text>

      <View style={styles.cameraCard}>
        {!scanned && isFocused ? (
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={handleBarcodeScanned}
          >
            <View style={styles.overlay}>
              <View style={styles.scanFrame} />
              <Text style={styles.cameraHint}>
                Arahkan QR Code ke dalam kotak
              </Text>
            </View>
          </CameraView>
        ) : (
          <View style={styles.scannedCamera}>
            {scanned ? (
              <>
                <Text style={{ fontSize: 42 }}>✓</Text>
                <Text style={styles.scannedText}>QR Code berhasil dibaca</Text>
              </>
            ) : (
              <ActivityIndicator color="#FFFFFF" />
            )}
          </View>
        )}
      </View>

      {scanResult && (
        <View
          style={[
            styles.resultCard,
            !scanResult.tableNumber && styles.errorCard,
          ]}
        >
          {scanResult.tableNumber ? (
            <>
              <Text style={styles.resultLabel}>Nomor Meja Ditemukan</Text>
              <Text style={styles.tableNumber}>
                Meja {scanResult.tableNumber}
              </Text>
              <Text style={styles.resultDescription}>
                Pastikan nomor meja sesuai dengan meja tempat kamu duduk.
              </Text>
              <Pressable style={styles.button} onPress={useSelectedTable}>
                <Text style={styles.buttonText}>Gunakan Meja Ini</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.errorTitle}>QR Code Tidak Dikenali</Text>
              <Text style={styles.resultDescription}>
                QR Code ini bukan format QR meja TapEat.
              </Text>
              <Text style={styles.rawData}>
                Data terbaca: {scanResult.rawData}
              </Text>
              <Text style={styles.rawData}>
                Format yang benar: TAPEAT:MEJA:01
              </Text>
              <Pressable style={styles.button} onPress={scanAgain}>
                <Text style={styles.buttonText}>Scan Lagi</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {!scanResult && (
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Informasi</Text>
          <Text style={styles.infoText}>
            Setiap meja memiliki QR Code berbeda. Pastikan kamu memindai QR Code
            yang terpasang pada meja tempat kamu duduk.
          </Text>
        </View>
      )}

      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backText}>Kembali</Text>
      </Pressable>

      <Text style={styles.footer}>Menggunakan expo-camera</Text>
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
  center: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#16A36A",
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
    marginBottom: 22,
  },
  permissionIcon: {
    width: 75,
    height: 75,
    borderRadius: 22,
    backgroundColor: "#DCFCE7",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
  },
  cameraCard: {
    width: "100%",
    height: 350,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#172554",
  },
  camera: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scanFrame: {
    width: 220,
    height: 220,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: 18,
  },
  cameraHint: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 22,
    backgroundColor: "rgba(0,0,0,0.45)",
    padding: 10,
    borderRadius: 8,
  },
  scannedCamera: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#DCFCE7",
  },
  scannedText: {
    color: "#15803D",
    fontWeight: "bold",
    fontSize: 16,
    marginTop: 10,
  },
  resultCard: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 14,
    padding: 18,
    marginTop: 20,
    alignItems: "center",
  },
  errorCard: {
    backgroundColor: "#FFF7ED",
    borderColor: "#FED7AA",
  },
  resultLabel: {
    color: "#15803D",
    fontSize: 13,
    fontWeight: "bold",
  },
  tableNumber: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#14532D",
    marginVertical: 12,
  },
  resultDescription: {
    color: "#64748B",
    fontSize: 13,
    textAlign: "center",
    marginVertical: 10,
  },
  errorTitle: {
    color: "#C2410C",
    fontSize: 16,
    fontWeight: "bold",
  },
  rawData: {
    color: "#64748B",
    fontSize: 12,
    textAlign: "center",
    marginTop: 7,
  },
  button: {
    backgroundColor: "#16A36A",
    width: "100%",
    padding: 15,
    borderRadius: 11,
    alignItems: "center",
    marginTop: 15,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
  },
  infoCard: {
    backgroundColor: "#EFF6FF",
    borderRadius: 13,
    padding: 17,
    marginTop: 20,
  },
  infoTitle: {
    color: "#1E40AF",
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 7,
  },
  infoText: {
    color: "#475569",
    fontSize: 12,
    lineHeight: 19,
  },
  backButton: {
    alignItems: "center",
    padding: 12,
    marginTop: 12,
  },
  backText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "600",
  },
  footer: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 10,
  },
});
