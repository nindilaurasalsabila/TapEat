import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

import {
    cancelAllNotifications,
    cancelNotification,
    sendDailyNotification,
    sendDelayedNotification,
    sendImmediateNotification,
} from "../services/notificationService";

import { registerPushToken } from "../services/pushTokenService";

const COLORS = {
  background: "#F7F7F2",
  white: "#FFFFFF",
  dark: "#203B2D",
  green: "#365B43",
  greenLight: "#EAF0E8",
  text: "#25372B",
  muted: "#8A938B",
  border: "#E9EBE5",
  red: "#AD5149",
};

type ActionProps = {
  number: string;
  title: string;
  description: string;
  onPress: () => void;
  loading?: boolean;
};

function NotificationAction({
  number,
  title,
  description,
  onPress,
  loading = false,
}: ActionProps) {
  return (
    <TouchableOpacity
      style={styles.action}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={loading}
    >
      <View style={styles.actionNumber}>
        <Text style={styles.actionNumberText}>{number}</Text>
      </View>

      <View style={styles.actionInfo}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionDescription}>{description}</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.green} size="small" />
      ) : (
        <View style={styles.actionArrow}>
          <Text style={styles.arrowText}>›</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function NotificationsScreen() {
  const [status, setStatus] = useState(
    "Belum ada aktivitas. Pilih layanan notifikasi untuk memulai.",
  );

  const [notificationId, setNotificationId] = useState<string | null>(null);
  const [dailyId, setDailyId] = useState<string | null>(null);
  const [pushToken, setPushToken] = useState("");
  const [loadingAction, setLoadingAction] = useState("");

  const handleImmediate = async () => {
    try {
      setLoadingAction("immediate");

      const result = await sendImmediateNotification();

      if (!result) {
        setStatus("Izin notifikasi belum diberikan.");
        return;
      }

      setStatus("Notifikasi langsung berhasil dikirim.");
    } catch (error) {
      console.error(error);
      setStatus("Gagal mengirim notifikasi langsung.");
    } finally {
      setLoadingAction("");
    }
  };

  const handleDelayed = async () => {
    try {
      setLoadingAction("delayed");

      const id = await sendDelayedNotification();

      if (!id) {
        setStatus("Izin notifikasi belum diberikan.");
        return;
      }

      setNotificationId(id);
      setStatus("Notifikasi berhasil dijadwalkan dalam 5 detik.");
    } catch (error) {
      console.error(error);
      setStatus("Gagal menjadwalkan notifikasi.");
    } finally {
      setLoadingAction("");
    }
  };

  const handleDaily = async () => {
    try {
      setLoadingAction("daily");

      const id = await sendDailyNotification();

      if (!id) {
        setStatus("Izin notifikasi belum diberikan.");
        return;
      }

      setDailyId(id);
      setStatus("Pengingat harian berhasil dijadwalkan pukul 18.11.");
    } catch (error) {
      console.error(error);
      setStatus("Gagal menjadwalkan pengingat harian.");
    } finally {
      setLoadingAction("");
    }
  };

  const handleCancel = async () => {
    try {
      setLoadingAction("cancel");

      if (notificationId) {
        await cancelNotification(notificationId);
        setNotificationId(null);
      }

      if (dailyId) {
        await cancelNotification(dailyId);
        setDailyId(null);
      }

      setStatus("Jadwal notifikasi yang tersimpan berhasil dibatalkan.");
    } catch (error) {
      console.error(error);
      setStatus("Gagal membatalkan jadwal notifikasi.");
    } finally {
      setLoadingAction("");
    }
  };

  const handleCancelAll = () => {
    Alert.alert(
      "Batalkan semua notifikasi?",
      "Semua notifikasi terjadwal akan dibatalkan.",
      [
        {
          text: "Kembali",
          style: "cancel",
        },
        {
          text: "Batalkan semua",
          style: "destructive",
          onPress: async () => {
            try {
              setLoadingAction("cancelAll");

              await cancelAllNotifications();

              setNotificationId(null);
              setDailyId(null);
              setStatus("Semua notifikasi terjadwal berhasil dibatalkan.");
            } catch (error) {
              console.error(error);
              setStatus("Gagal membatalkan semua notifikasi.");
            } finally {
              setLoadingAction("");
            }
          },
        },
      ],
    );
  };

  const handleRegisterToken = async () => {
    try {
      setLoadingAction("token");
      setStatus("Sedang mendaftarkan perangkat...");

      const token = await registerPushToken();

      setPushToken(token);
      setStatus("Expo Push Token berhasil diperoleh.");
    } catch (error) {
      console.error(error);

      setStatus(
        error instanceof Error
          ? error.message
          : "Gagal mendaftarkan perangkat.",
      );
    } finally {
      setLoadingAction("");
    }
  };

  const handleCopyToken = async () => {
    if (!pushToken) return;

    try {
      await Clipboard.setStringAsync(pushToken);
      Alert.alert("Berhasil", "Expo Push Token berhasil disalin.");
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal", "Token tidak dapat disalin.");
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.intro}>
        <View style={styles.introText}>
          <Text style={styles.overline}>TAPEAT / PENGATURAN</Text>
          <Text style={styles.pageTitle}>Notifikasi</Text>
          <Text style={styles.pageDescription}>
            Informasi pesanan dan pengingat dalam satu tempat.
          </Text>
        </View>

        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>T</Text>
          <View style={styles.brandMarkDot} />
        </View>
      </View>

      <View style={styles.statusCard}>
        <View style={styles.statusHeader}>
          <View style={styles.statusIndicator} />
          <Text style={styles.statusLabel}>STATUS AKTIVITAS</Text>
        </View>

        <Text style={styles.statusMessage}>{status}</Text>
      </View>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Notifikasi Lokal</Text>
          <Text style={styles.sectionDescription}>
            Pemberitahuan langsung dan terjadwal.
          </Text>
        </View>

        <View style={styles.sectionNumber}>
          <Text style={styles.sectionNumberText}>01</Text>
        </View>
      </View>

      <View style={styles.actionCard}>
        <NotificationAction
          number="01"
          title="Notifikasi Langsung"
          description="Kirim pemberitahuan sekarang"
          onPress={handleImmediate}
          loading={loadingAction === "immediate"}
        />

        <View style={styles.separator} />

        <NotificationAction
          number="02"
          title="Pengingat 5 Detik"
          description="Pemberitahuan setelah 5 detik"
          onPress={handleDelayed}
          loading={loadingAction === "delayed"}
        />

        <View style={styles.separator} />

        <NotificationAction
          number="03"
          title="Pengingat Harian"
          description="Pemberitahuan setiap hari pukul 18.11"
          onPress={handleDaily}
          loading={loadingAction === "daily"}
        />
      </View>

      <View style={styles.scheduleRow}>
        <View style={styles.scheduleInfo}>
          <Text style={styles.scheduleTitle}>Kelola Jadwal</Text>
          <Text style={styles.scheduleDescription}>
            Batalkan jadwal yang dibuat melalui halaman ini.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={handleCancel}
          disabled={loadingAction !== ""}
          activeOpacity={0.7}
        >
          {loadingAction === "cancel" ? (
            <ActivityIndicator color={COLORS.red} size="small" />
          ) : (
            <Text style={styles.cancelText}>Batalkan</Text>
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.cancelAllButton}
        onPress={handleCancelAll}
        disabled={loadingAction !== ""}
        activeOpacity={0.75}
      >
        {loadingAction === "cancelAll" ? (
          <ActivityIndicator color={COLORS.red} size="small" />
        ) : (
          <Text style={styles.cancelAllText}>
            Batalkan Semua Notifikasi Terjadwal
          </Text>
        )}
      </TouchableOpacity>

      <View style={styles.remoteSection}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Notifikasi Push</Text>
            <Text style={styles.sectionDescription}>
              Pendaftaran perangkat melalui Expo Push Service.
            </Text>
          </View>

          <View style={styles.sectionNumber}>
            <Text style={styles.sectionNumberText}>02</Text>
          </View>
        </View>

        <View style={styles.remoteCard}>
          <View style={styles.remoteTop}>
            <View style={styles.deviceSymbol}>
              <Text style={styles.deviceSymbolText}>01</Text>
            </View>

            <View style={styles.deviceInfo}>
              <Text style={styles.deviceTitle}>Perangkat Ini</Text>
              <Text style={styles.deviceDescription}>
                Expo Push Notification
              </Text>
            </View>

            <View
              style={[
                styles.connectionStatus,
                pushToken ? styles.connected : styles.notConnected,
              ]}
            />
          </View>

          <TouchableOpacity
            style={styles.registerButton}
            onPress={handleRegisterToken}
            disabled={loadingAction !== ""}
            activeOpacity={0.8}
          >
            {loadingAction === "token" ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.registerButtonText}>
                {pushToken ? "Perbarui Token Perangkat" : "Daftarkan Perangkat"}
              </Text>
            )}
          </TouchableOpacity>

          {pushToken !== "" && (
            <View style={styles.tokenArea}>
              <Text style={styles.tokenLabel}>EXPO PUSH TOKEN</Text>

              <Text selectable style={styles.tokenValue}>
                {pushToken}
              </Text>

              <TouchableOpacity
                style={styles.copyButton}
                onPress={handleCopyToken}
                activeOpacity={0.7}
              >
                <Text style={styles.copyButtonText}>Salin Token</Text>
              </TouchableOpacity>

              <Text style={styles.tokenHint}>
                Token digunakan sebagai alamat tujuan pengiriman push
                notification melalui layanan Expo.
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerLine} />
        <Text style={styles.footerBrand}>TAPEAT</Text>
        <Text style={styles.footerCaption}>
          PESAN MAKANAN, NIKMATI PENGALAMAN.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    paddingHorizontal: 21,
    paddingTop: 25,
    paddingBottom: 40,
  },

  intro: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },

  introText: {
    flex: 1,
  },

  overline: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    color: "#849186",
    marginBottom: 8,
  },

  pageTitle: {
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -1.1,
    color: COLORS.dark,
  },

  pageDescription: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 6,
  },

  brandMark: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: COLORS.dark,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  brandMarkText: {
    color: "#FFFFFF",
    fontSize: 23,
    fontWeight: "900",
  },

  brandMarkDot: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#A9C5A8",
    right: 10,
    top: 10,
  },

  statusCard: {
    backgroundColor: COLORS.dark,
    borderRadius: 15,
    padding: 17,
    marginBottom: 30,
  },

  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },

  statusIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#A7C6A5",
    marginRight: 8,
  },

  statusLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: "#B9CABB",
  },

  statusMessage: {
    fontSize: 12,
    lineHeight: 19,
    color: "#FFFFFF",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.4,
    color: COLORS.text,
  },

  sectionDescription: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 5,
    lineHeight: 16,
  },

  sectionNumber: {
    width: 29,
    height: 29,
    borderRadius: 9,
    backgroundColor: COLORS.greenLight,
    alignItems: "center",
    justifyContent: "center",
  },

  sectionNumberText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.green,
  },

  actionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  action: {
    minHeight: 75,
    flexDirection: "row",
    alignItems: "center",
  },

  actionNumber: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F0F2EC",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  actionNumberText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.green,
  },

  actionInfo: {
    flex: 1,
  },

  actionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },

  actionDescription: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },

  actionArrow: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "#F5F6F2",
    alignItems: "center",
    justifyContent: "center",
  },

  arrowText: {
    fontSize: 20,
    color: COLORS.green,
    marginTop: -2,
  },

  separator: {
    height: 1,
    backgroundColor: "#EEF0EB",
    marginLeft: 46,
  },

  scheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
  },

  scheduleInfo: {
    flex: 1,
    paddingRight: 10,
  },

  scheduleTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },

  scheduleDescription: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },

  cancelButton: {
    borderWidth: 1,
    borderColor: "#E5C7C2",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 9,
  },

  cancelText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.red,
  },

  cancelAllButton: {
    alignItems: "center",
    padding: 12,
    backgroundColor: "#F4E9E6",
    borderRadius: 9,
    marginTop: 11,
  },

  cancelAllText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.red,
  },

  remoteSection: {
    marginTop: 34,
  },

  remoteCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
  },

  remoteTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },

  deviceSymbol: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.greenLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  deviceSymbolText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.green,
  },

  deviceInfo: {
    flex: 1,
  },

  deviceTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },

  deviceDescription: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },

  connectionStatus: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  connected: {
    backgroundColor: "#4A9A60",
  },

  notConnected: {
    backgroundColor: "#B8BDB7",
  },

  registerButton: {
    height: 44,
    backgroundColor: COLORS.green,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },

  registerButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },

  tokenArea: {
    backgroundColor: "#F2F4EF",
    padding: 12,
    borderRadius: 9,
    marginTop: 13,
  },

  tokenLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: "#78877A",
    marginBottom: 8,
  },

  tokenValue: {
    fontSize: 10,
    lineHeight: 17,
    color: COLORS.dark,
  },

  copyButton: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 7,
    marginTop: 12,
  },

  copyButtonText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: "700",
  },

  tokenHint: {
    fontSize: 9,
    lineHeight: 15,
    color: COLORS.muted,
    marginTop: 9,
  },

  footer: {
    alignItems: "center",
    marginTop: 35,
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
    color: "#9AA199",
    marginTop: 5,
  },
});
