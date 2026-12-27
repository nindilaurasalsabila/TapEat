import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  cancelAllNotifications,
  cancelNotification,
  getDailyReminderStatus,
  sendDelayedNotification,
  sendImmediateNotification,
  setDailyReminderEnabled,
} from "../services/notificationService";

import { registerPushToken } from "../services/pushTokenService";

const COLORS = {
  background: "#FBF7F8",
  white: "#FFFFFF",
  dark: "#49313C",
  rose: "#C66D8E",
  roseLight: "#F8EAF0",
  text: "#49313C",
  muted: "#A28A95",
  border: "#F2DCE5",
  red: "#B65D70",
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
        <ActivityIndicator color={COLORS.rose} size="small" />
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
  const [pushToken, setPushToken] = useState("");
  const [loadingAction, setLoadingAction] = useState("");

  const [dailyReminderEnabled, setDailyReminderEnabledState] = useState(false);
  const [loadingReminderStatus, setLoadingReminderStatus] = useState(true);

  useEffect(() => {
    const loadReminderStatus = async () => {
      try {
        const enabled = await getDailyReminderStatus();
        setDailyReminderEnabledState(enabled);
      } catch (error) {
        console.log("Gagal membaca status pengingat:", error);
      } finally {
        setLoadingReminderStatus(false);
      }
    };

    loadReminderStatus();
  }, []);

  const handleImmediate = async () => {
    setLoadingAction("immediate");

    try {
      const result = await sendImmediateNotification();

      if (!result) {
        setStatus("Izin notifikasi belum diberikan.");
        return;
      }

      setStatus("Notifikasi langsung berhasil dikirim.");
    } catch (error) {
      console.log("Immediate notification error:", error);
      setStatus("Gagal mengirim notifikasi langsung.");
    } finally {
      setLoadingAction("");
    }
  };

  const handleDelayed = async () => {
    setLoadingAction("delayed");

    try {
      const id = await sendDelayedNotification();

      if (!id) {
        setStatus("Izin notifikasi belum diberikan.");
        return;
      }

      setNotificationId(id);
      setStatus("Notifikasi berhasil dijadwalkan dalam 5 detik.");
    } catch (error) {
      console.log("Delayed notification error:", error);
      setStatus("Gagal menjadwalkan notifikasi.");
    } finally {
      setLoadingAction("");
    }
  };

  const handleDailyReminderToggle = async (enabled: boolean) => {
    setLoadingAction("daily");

    try {
      await setDailyReminderEnabled(enabled);
      setDailyReminderEnabledState(enabled);

      if (enabled) {
        setStatus("Pengingat harian berhasil diaktifkan pukul 18.24.");
      } else {
        setStatus("Pengingat harian berhasil dinonaktifkan.");
      }
    } catch (error) {
      console.log("Daily reminder error:", error);

      setStatus(
        error instanceof Error
          ? error.message
          : "Gagal mengubah pengingat harian.",
      );
    } finally {
      setLoadingAction("");
    }
  };

  const handleCancel = async () => {
    setLoadingAction("cancel");

    try {
      if (notificationId) {
        await cancelNotification(notificationId);
        setNotificationId(null);
      }

      await setDailyReminderEnabled(false);
      setDailyReminderEnabledState(false);
      setStatus("Notifikasi terjadwal berhasil dibatalkan.");
    } catch (error) {
      console.log("Cancel notification error:", error);
      setStatus("Gagal membatalkan notifikasi.");
    } finally {
      setLoadingAction("");
    }
  };

  const handleCancelAll = () => {
    Alert.alert(
      "Batalkan Semua Notifikasi",
      "Apakah kamu yakin ingin membatalkan semua notifikasi terjadwal?",
      [
        {
          text: "Tidak",
          style: "cancel",
        },
        {
          text: "Ya, Batalkan",
          style: "destructive",
          onPress: async () => {
            setLoadingAction("cancelAll");

            try {
              await cancelAllNotifications();

              setNotificationId(null);
              setDailyReminderEnabledState(false);
              setStatus("Semua notifikasi terjadwal berhasil dibatalkan.");
            } catch (error) {
              console.log("Cancel all error:", error);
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
    setLoadingAction("token");
    setStatus("Sedang mendaftarkan perangkat...");

    try {
      const token = await registerPushToken();
      setPushToken(token);
      setStatus("Perangkat berhasil mendapatkan Expo Push Token.");
    } catch (error) {
      console.log("Register token error:", error);

      setStatus(
        error instanceof Error
          ? error.message
          : "Gagal mendapatkan Expo Push Token.",
      );
    } finally {
      setLoadingAction("");
    }
  };

  const handleCopyToken = async () => {
    if (!pushToken) return;

    try {
      await Clipboard.setStringAsync(pushToken);
      Alert.alert("Berhasil", "Push Token berhasil disalin.");
    } catch (error) {
      Alert.alert("Gagal", "Tidak dapat menyalin Push Token.");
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
          <Text style={styles.overline}>TAPEAT / SYSTEM</Text>
          <Text style={styles.pageTitle}>Notifikasi</Text>
          <Text style={styles.pageDescription}>
            Pusat pengaturan notifikasi aplikasi.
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
            Uji coba notifikasi pada perangkat.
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
          description="Tampilkan notifikasi sekarang"
          onPress={handleImmediate}
          loading={loadingAction === "immediate"}
        />

        <View style={styles.separator} />

        <NotificationAction
          number="02"
          title="Notifikasi Tertunda"
          description="Tampilkan notifikasi setelah 5 detik"
          onPress={handleDelayed}
          loading={loadingAction === "delayed"}
        />
      </View>

      <View style={styles.reminderCard}>
        <View style={styles.reminderHeader}>
          <View style={styles.reminderInfo}>
            <Text style={styles.reminderTitle}>Pengingat Harian</Text>
            <Text style={styles.reminderDescription}>
              Ingatkan saya untuk memesan makanan setiap hari pukul 18.24.
            </Text>
          </View>

          {loadingReminderStatus || loadingAction === "daily" ? (
            <ActivityIndicator color={COLORS.rose} />
          ) : (
            <Switch
              value={dailyReminderEnabled}
              onValueChange={handleDailyReminderToggle}
              trackColor={{
                false: "#E5DCE0",
                true: "#E7B8CA",
              }}
              thumbColor={dailyReminderEnabled ? COLORS.rose : "#F4F4F4"}
              disabled={loadingAction !== ""}
            />
          )}
        </View>

        <View style={styles.reminderFooter}>
          <View
            style={[
              styles.reminderIndicator,
              dailyReminderEnabled
                ? styles.reminderActive
                : styles.reminderInactive,
            ]}
          />

          <Text style={styles.reminderStatus}>
            {loadingReminderStatus
              ? "Memuat status..."
              : dailyReminderEnabled
                ? "Pengingat aktif"
                : "Pengingat nonaktif"}
          </Text>
        </View>
      </View>

      <View style={styles.scheduleRow}>
        <View style={styles.scheduleInfo}>
          <Text style={styles.scheduleTitle}>Kelola Jadwal</Text>
          <Text style={styles.scheduleDescription}>
            Batalkan notifikasi yang sudah dijadwalkan.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={handleCancel}
          disabled={loadingAction !== ""}
        >
          <Text style={styles.cancelText}>Batalkan Jadwal</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.cancelAllButton}
        onPress={handleCancelAll}
        disabled={loadingAction !== ""}
      >
        <Text style={styles.cancelAllText}>Batalkan Semua Notifikasi</Text>
      </TouchableOpacity>

      <View style={styles.remoteSection}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Remote Push</Text>
            <Text style={styles.sectionDescription}>
              Pendaftaran token perangkat.
            </Text>
          </View>

          <View style={styles.sectionNumber}>
            <Text style={styles.sectionNumberText}>02</Text>
          </View>
        </View>

        <View style={styles.remoteCard}>
          <View style={styles.remoteTop}>
            <View style={styles.deviceSymbol}>
              <Text style={styles.deviceSymbolText}>DEV</Text>
            </View>

            <View style={styles.deviceInfo}>
              <Text style={styles.deviceTitle}>Perangkat Saya</Text>
              <Text style={styles.deviceDescription}>
                Expo Push Notification Service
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
          >
            {loadingAction === "token" ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.registerButtonText}>Daftarkan Perangkat</Text>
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
              >
                <Text style={styles.copyButtonText}>Salin Token</Text>
              </TouchableOpacity>

              <Text style={styles.tokenHint}>
                Token ini dapat digunakan untuk pengujian remote push
                notification.
              </Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerLine} />
        <Text style={styles.footerBrand}>TAPEAT</Text>
        <Text style={styles.footerCaption}>NOTIFICATION MANAGEMENT</Text>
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
    color: COLORS.muted,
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
    backgroundColor: COLORS.rose,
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
    backgroundColor: "#F9DCE7",
    right: 10,
    top: 10,
  },
  statusCard: {
    backgroundColor: COLORS.dark,
    borderRadius: 17,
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
    backgroundColor: "#E7AFC4",
    marginRight: 8,
  },
  statusLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: "#E8C9D5",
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
    backgroundColor: COLORS.roseLight,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionNumberText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.rose,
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
    backgroundColor: COLORS.roseLight,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  actionNumberText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.rose,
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
    backgroundColor: "#FBF4F7",
    alignItems: "center",
    justifyContent: "center",
  },
  arrowText: {
    fontSize: 20,
    color: COLORS.rose,
    marginTop: -2,
  },
  separator: {
    height: 1,
    backgroundColor: "#F5EAF0",
    marginLeft: 46,
  },
  reminderCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    marginTop: 15,
  },
  reminderHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  reminderInfo: {
    flex: 1,
    paddingRight: 12,
  },
  reminderTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  reminderDescription: {
    fontSize: 10,
    lineHeight: 16,
    color: COLORS.muted,
    marginTop: 5,
  },
  reminderFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  reminderIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
  },
  reminderActive: {
    backgroundColor: "#C66D8E",
  },
  reminderInactive: {
    backgroundColor: "#D8C9D0",
  },
  reminderStatus: {
    fontSize: 10,
    color: COLORS.muted,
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
    borderColor: "#EBCBD8",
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
    backgroundColor: "#F8EAF0",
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
    backgroundColor: COLORS.roseLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  deviceSymbolText: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.rose,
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
    backgroundColor: "#C66D8E",
  },
  notConnected: {
    backgroundColor: "#D8C9D0",
  },
  registerButton: {
    height: 44,
    backgroundColor: COLORS.rose,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  registerButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  tokenArea: {
    backgroundColor: "#FBF4F7",
    padding: 12,
    borderRadius: 9,
    marginTop: 13,
  },
  tokenLabel: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
    color: COLORS.muted,
    marginBottom: 8,
  },
  tokenValue: {
    fontSize: 10,
    lineHeight: 17,
    color: COLORS.dark,
  },
  copyButton: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.roseLight,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 7,
    marginTop: 12,
  },
  copyButtonText: {
    color: COLORS.rose,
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
    color: COLORS.muted,
    marginTop: 5,
  },
});
