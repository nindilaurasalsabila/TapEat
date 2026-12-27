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
  ScrollView,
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

    router.replace({
      pathname: "/",
      params: { table: scanResult.tableNumber },
    });
  }

  if (!permission) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingIcon}>
          <ActivityIndicator color="#C66D8E" size="large" />
        </View>
        <Text style={styles.title}>Menyiapkan Kamera</Text>
        <Text style={styles.description}>
          Mohon tunggu, TapEat sedang memeriksa izin kamera.
        </Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <View style={styles.permissionIcon}>
          <Text style={styles.largeEmoji}>📷</Text>
        </View>

        <Text style={styles.eyebrow}>SELAMAT DATANG DI TAPEAT</Text>
        <Text style={styles.title}>Izinkan Akses Kamera</Text>

        <Text style={styles.description}>
          Kami membutuhkan akses kamera untuk memindai QR Code meja agar
          pesananmu dapat dikirim ke meja yang tepat.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
          ]}
          onPress={requestPermission}
        >
          <Text style={styles.buttonText}>Izinkan Kamera</Text>
          <Text style={styles.buttonArrow}>→</Text>
        </Pressable>

        <Text style={styles.footer}>
          TapEat • Pesan makanan jadi lebih mudah
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.brandIcon}>
            <Text style={styles.brandEmoji}>🍽️</Text>
          </View>

          <View style={styles.brandTextContainer}>
            <Text style={styles.brandName}>TapEat</Text>
            <Text style={styles.brandSubtitle}>CAMPUS FOOD ORDERING</Text>
          </View>

          <View style={styles.dineBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.dineText}>DINE IN</Text>
          </View>
        </View>

        {/* INTRODUCTION */}
        <View style={styles.intro}>
          <Text style={styles.eyebrow}>LANGKAH 01 • MULAI PESANAN</Text>

          <Text style={styles.title}>
            Scan Meja{"\n"}
            <Text style={styles.titleHighlight}>Kamu ✨</Text>
          </Text>

          <Text style={styles.description}>
            Sebelum menikmati makanan favoritmu, pindai QR Code yang tersedia di
            meja kantin untuk memulai pesanan.
          </Text>
        </View>

        {/* CAMERA CARD */}
        <View style={styles.cameraCard}>
          <View style={styles.cameraHeader}>
            <View>
              <Text style={styles.cameraTitle}>Pemindai QR Code</Text>
              <Text style={styles.cameraSubtitle}>
                Posisikan QR di dalam bingkai
              </Text>
            </View>

            <View style={styles.cameraStatus}>
              <View style={styles.cameraStatusDot} />
              <Text style={styles.cameraStatusText}>READY</Text>
            </View>
          </View>

          <View style={styles.cameraWrapper}>
            {!scanned && isFocused ? (
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{
                  barcodeTypes: ["qr"],
                }}
                onBarcodeScanned={handleBarcodeScanned}
              >
                <View style={styles.overlay}>
                  <View style={styles.scanFrame}>
                    <View style={[styles.corner, styles.topLeft]} />
                    <View style={[styles.corner, styles.topRight]} />
                    <View style={[styles.corner, styles.bottomLeft]} />
                    <View style={[styles.corner, styles.bottomRight]} />
                  </View>

                  <View style={styles.cameraHint}>
                    <Text style={styles.cameraHintText}>
                      Arahkan QR Code ke sini
                    </Text>
                  </View>
                </View>
              </CameraView>
            ) : (
              <View style={styles.scannedCamera}>
                {scanned ? (
                  <>
                    <View style={styles.successIcon}>
                      <Text style={styles.successCheck}>✓</Text>
                    </View>
                    <Text style={styles.scannedText}>
                      QR Code berhasil dibaca!
                    </Text>
                    <Text style={styles.scannedSubtext}>
                      Sedang memproses hasil pemindaian
                    </Text>
                  </>
                ) : (
                  <>
                    <ActivityIndicator color="#C66D8E" size="large" />
                    <Text style={styles.cameraWaitingText}>
                      Menyiapkan kamera...
                    </Text>
                  </>
                )}
              </View>
            )}
          </View>

          <View style={styles.cameraFooter}>
            <Text style={styles.cameraFooterIcon}>📱</Text>
            <Text style={styles.cameraFooterText}>
              Pastikan QR Code terlihat jelas dan tidak terhalang.
            </Text>
          </View>
        </View>

        {/* SCAN RESULT */}
        {scanResult && (
          <View
            style={[
              styles.resultCard,
              !scanResult.tableNumber && styles.errorCard,
            ]}
          >
            {scanResult.tableNumber ? (
              <>
                <View style={styles.resultTop}>
                  <View style={styles.resultIcon}>
                    <Text style={styles.resultEmoji}>✓</Text>
                  </View>
                  <View style={styles.resultTopText}>
                    <Text style={styles.resultLabel}>BERHASIL DITEMUKAN</Text>
                    <Text style={styles.resultHeading}>Meja kamu siap!</Text>
                  </View>
                </View>

                <View style={styles.tableNumberBox}>
                  <Text style={styles.tableNumberLabel}>NOMOR MEJA</Text>
                  <Text style={styles.tableNumber}>
                    {scanResult.tableNumber}
                  </Text>
                </View>

                <Text style={styles.resultDescription}>
                  Pastikan nomor meja sesuai dengan tempat kamu duduk sebelum
                  melanjutkan.
                </Text>

                <Pressable
                  style={({ pressed }) => [
                    styles.button,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={useSelectedTable}
                >
                  <Text style={styles.buttonText}>Lanjut ke Menu</Text>
                  <Text style={styles.buttonArrow}>→</Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.errorIcon}>
                  <Text style={styles.errorEmoji}>!</Text>
                </View>

                <Text style={styles.errorTitle}>QR Code Tidak Dikenali</Text>

                <Text style={styles.resultDescription}>
                  QR Code yang kamu pindai bukan merupakan format QR meja
                  TapEat.
                </Text>

                <View style={styles.rawDataBox}>
                  <Text style={styles.rawDataLabel}>DATA TERBACA</Text>
                  <Text style={styles.rawData}>{scanResult.rawData}</Text>
                  <Text style={styles.rawDataFormat}>
                    Format: TAPEAT:MEJA:01
                  </Text>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.button,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={scanAgain}
                >
                  <Text style={styles.buttonText}>Scan Ulang</Text>
                  <Text style={styles.buttonArrow}>↻</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {/* INFORMATION */}
        {!scanResult && (
          <View style={styles.infoCard}>
            <View style={styles.infoIcon}>
              <Text style={styles.infoEmoji}>💡</Text>
            </View>

            <View style={styles.infoContent}>
              <Text style={styles.infoTitle}>Bagaimana cara memesan?</Text>

              <Text style={styles.infoText}>
                Setiap meja memiliki QR Code yang berbeda. Scan QR pada meja
                tempat kamu duduk, kemudian pilih makanan dan lakukan pemesanan
                melalui TapEat.
              </Text>
            </View>
          </View>
        )}

        {/* BACK BUTTON */}
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backArrow}>←</Text>
          <Text style={styles.backText}>Kembali</Text>
        </Pressable>

        <Text style={styles.footer}>MADE WITH ♡ BY TAPEAT</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF7F8",
  },

  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 52,
    paddingBottom: 25,
  },

  center: {
    flex: 1,
    backgroundColor: "#FBF7F8",
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 32,
  },

  brandIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#FCEEF3",
    alignItems: "center",
    justifyContent: "center",
  },

  brandEmoji: {
    fontSize: 23,
  },

  brandTextContainer: {
    marginLeft: 11,
    flex: 1,
  },

  brandName: {
    color: "#49313C",
    fontSize: 21,
    fontWeight: "900",
    letterSpacing: -0.6,
  },

  brandSubtitle: {
    color: "#A28A95",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.3,
    marginTop: 2,
  },

  dineBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FCEEF3",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },

  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#C66D8E",
    marginRight: 6,
  },

  dineText: {
    color: "#C66D8E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },

  intro: {
    marginBottom: 24,
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: "#C66D8E",
    letterSpacing: 1.5,
    marginBottom: 10,
  },

  title: {
    fontSize: 34,
    fontWeight: "900",
    color: "#49313C",
    lineHeight: 41,
    letterSpacing: -1.1,
    marginBottom: 10,
  },

  titleHighlight: {
    color: "#C66D8E",
  },

  description: {
    fontSize: 13,
    lineHeight: 21,
    color: "#A28A95",
    marginBottom: 0,
  },

  cameraCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    padding: 14,
    borderWidth: 1,
    borderColor: "#F2DCE5",
    shadowColor: "#C66D8E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 4,
  },

  cameraHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },

  cameraTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#49313C",
  },

  cameraSubtitle: {
    color: "#A28A95",
    fontSize: 11,
    marginTop: 4,
  },

  cameraStatus: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FCEEF3",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
  },

  cameraStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#C66D8E",
    marginRight: 5,
  },

  cameraStatusText: {
    fontSize: 9,
    color: "#C66D8E",
    fontWeight: "800",
  },

  cameraWrapper: {
    height: 310,
    width: "100%",
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: "#30252D",
  },

  camera: {
    flex: 1,
  },

  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(20, 10, 20, 0.12)",
  },

  scanFrame: {
    width: 218,
    height: 218,
    position: "relative",
  },

  corner: {
    position: "absolute",
    width: 35,
    height: 35,
    borderColor: "#FFFFFF",
    borderWidth: 4,
  },

  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
  },

  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 12,
  },

  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 12,
  },

  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 12,
  },

  cameraHint: {
    backgroundColor: "rgba(30, 20, 28, 0.72)",
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 19,
  },

  cameraHintText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },

  cameraFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 13,
    paddingHorizontal: 2,
  },

  cameraFooterIcon: {
    fontSize: 15,
    marginRight: 8,
  },

  cameraFooterText: {
    flex: 1,
    color: "#A28A95",
    fontSize: 10,
    lineHeight: 16,
  },

  scannedCamera: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FCEEF3",
  },

  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F2DCE5",
    alignItems: "center",
    justifyContent: "center",
  },

  successCheck: {
    fontSize: 32,
    color: "#C66D8E",
    fontWeight: "900",
  },

  scannedText: {
    color: "#49313C",
    fontWeight: "800",
    fontSize: 15,
    marginTop: 16,
  },

  scannedSubtext: {
    color: "#A28A95",
    fontSize: 11,
    marginTop: 6,
  },

  cameraWaitingText: {
    color: "#A28A95",
    fontSize: 12,
    marginTop: 15,
  },

  resultCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F2DCE5",
    borderRadius: 21,
    padding: 19,
    marginTop: 20,
  },

  resultTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  resultIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#FCEEF3",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  resultEmoji: {
    fontSize: 22,
    color: "#C66D8E",
    fontWeight: "900",
  },

  resultTopText: {
    flex: 1,
  },

  resultLabel: {
    color: "#C66D8E",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },

  resultHeading: {
    color: "#49313C",
    fontSize: 16,
    fontWeight: "800",
    marginTop: 3,
  },

  tableNumberBox: {
    backgroundColor: "#FCEEF3",
    borderRadius: 15,
    alignItems: "center",
    paddingVertical: 17,
    marginTop: 17,
  },

  tableNumberLabel: {
    color: "#A28A95",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.3,
  },

  tableNumber: {
    fontSize: 39,
    fontWeight: "900",
    color: "#C66D8E",
    marginTop: 4,
  },

  resultDescription: {
    color: "#A28A95",
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 13,
  },

  errorCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#F2DCE5",
  },

  errorIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#FCEEF3",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 12,
  },

  errorEmoji: {
    fontSize: 25,
    color: "#C66D8E",
    fontWeight: "900",
  },

  errorTitle: {
    color: "#49313C",
    fontSize: 17,
    fontWeight: "900",
    textAlign: "center",
  },

  rawDataBox: {
    backgroundColor: "#FCEEF3",
    padding: 13,
    borderRadius: 12,
    marginTop: 14,
  },

  rawDataLabel: {
    color: "#A28A95",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },

  rawData: {
    color: "#49313C",
    fontSize: 12,
    textAlign: "center",
    marginTop: 7,
  },

  rawDataFormat: {
    color: "#A28A95",
    fontSize: 10,
    textAlign: "center",
    marginTop: 9,
  },

  button: {
    backgroundColor: "#C66D8E",
    width: "100%",
    minHeight: 51,
    paddingHorizontal: 17,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    marginTop: 17,
    shadowColor: "#C66D8E",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 7,
    elevation: 3,
  },

  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },

  buttonArrow: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 9,
  },

  infoCard: {
    flexDirection: "row",
    backgroundColor: "#FCEEF3",
    borderRadius: 17,
    padding: 15,
    marginTop: 19,
    borderWidth: 1,
    borderColor: "#F2DCE5",
  },

  infoIcon: {
    width: 37,
    height: 37,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  infoEmoji: {
    fontSize: 18,
  },

  infoContent: {
    flex: 1,
  },

  infoTitle: {
    color: "#49313C",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 5,
  },

  infoText: {
    color: "#A28A95",
    fontSize: 11,
    lineHeight: 18,
  },

  loadingIcon: {
    width: 75,
    height: 75,
    backgroundColor: "#FCEEF3",
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  permissionIcon: {
    width: 80,
    height: 80,
    borderRadius: 25,
    backgroundColor: "#FCEEF3",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },

  largeEmoji: {
    fontSize: 34,
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    marginTop: 9,
  },

  backArrow: {
    color: "#A28A95",
    fontSize: 17,
    marginRight: 7,
  },

  backText: {
    color: "#A28A95",
    fontSize: 12,
    fontWeight: "700",
  },

  footer: {
    textAlign: "center",
    color: "#A28A95",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
    marginTop: 8,
  },
});
