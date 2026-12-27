
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const DAILY_REMINDER_ID_KEY = "tapeat_daily_reminder_id";
const DAILY_REMINDER_ENABLED_KEY = "tapeat_daily_reminder_enabled";

const ORDER_READY_DELAY_SECONDS = 30;

// MEMINTA IZIN NOTIFIKASI
export async function requestNotificationPermission() {
  if (Platform.OS === "web") {
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Notifikasi TapEat",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      sound: "default",
    });
  }

  const permission = await Notifications.getPermissionsAsync();
  let status = permission.status;

  if (status !== "granted") {
    const result = await Notifications.requestPermissionsAsync();
    status = result.status;
  }

  return status === "granted";
}

/**
 * NOTIFIKASI OTOMATIS SETELAH CHECKOUT BERHASIL
 *
 * Notifikasi pertama:
 * Pesanan berhasil dibuat (langsung).
 *
 * Notifikasi kedua:
 * Pesanan selesai dimasak (setelah 30 detik).
 */
export async function sendOrderNotification(
  orderId: string,
  orderCode: string,
) {
  const allowed = await requestNotificationPermission();

  if (!allowed) return null;

  // 1. NOTIFIKASI LANGSUNG
  const immediateId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Pesanan Berhasil Dibuat!",
      body: `Pesanan ${orderCode} sudah tercatat dan diterima oleh kantin.`,
      sound: "default",
      data: {
        screen: "/order-receipt",
        orderId,
        orderCode,
        notificationType: "order_created",
      },
    },
    trigger: null,
  });

  // 2. NOTIFIKASI TERTUNDA 30 DETIK
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Pesanan Selesai Dimasak!",
        body: `Pesanan ${orderCode} sudah selesai dimasak dan siap diambil.`,
        sound: "default",
        data: {
          screen: "/order-receipt",
          orderId,
          orderCode,
          notificationType: "order_ready",
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: ORDER_READY_DELAY_SECONDS,
        repeats: false,
      },
    });
  } catch (error) {
    console.error(
      "Gagal menjadwalkan notifikasi pesanan siap:",
      error,
    );
  }

  return immediateId;
}

/**
 * UJI COBA NOTIFIKASI LANGSUNG
 */
export async function sendImmediateNotification() {
  const allowed = await requestNotificationPermission();

  if (!allowed) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pesanan Berhasil Dibuat!",
      body: "Pesanan kamu sudah tercatat dan diterima oleh kantin.",
      sound: "default",
      data: {
        notificationType: "order_created",
      },
    },
    trigger: null,
  });
}

/**
 * UJI COBA NOTIFIKASI TERTUNDA 30 DETIK
 */
export async function sendDelayedNotification() {
  const allowed = await requestNotificationPermission();

  if (!allowed) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pesanan Selesai Dimasak!",
      body: "Pesanan kamu sudah selesai dimasak dan siap diambil.",
      sound: "default",
      data: {
        notificationType: "order_ready",
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: ORDER_READY_DELAY_SECONDS,
      repeats: false,
    },
  });
}

/**
 * NOTIFIKASI PENGINGAT HARIAN
 */
export async function sendDailyNotification() {
  const allowed = await requestNotificationPermission();

  if (!allowed) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Waktunya Makan!",
      body: "Yuk, pesan makanan favoritmu melalui TapEat.",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 9,
      minute: 50,
      channelId: "default",
    },
  });
}

/**
 * MEMBACA STATUS PENGINGAT HARIAN
 */
export async function getDailyReminderStatus() {
  const enabled = await SecureStore.getItemAsync(
    DAILY_REMINDER_ENABLED_KEY,
  );

  return enabled === "true";
}

/**
 * MENGAKTIFKAN / MENONAKTIFKAN PENGINGAT HARIAN
 */
export async function setDailyReminderEnabled(enabled: boolean) {
  const savedId = await SecureStore.getItemAsync(
    DAILY_REMINDER_ID_KEY,
  );

  if (savedId) {
    await Notifications.cancelScheduledNotificationAsync(savedId);
    await SecureStore.deleteItemAsync(DAILY_REMINDER_ID_KEY);
  }

  if (enabled) {
    const allowed = await requestNotificationPermission();

    if (!allowed) {
      throw new Error("Izin notifikasi belum diberikan.");
    }

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Waktunya Makan!",
        body: "Yuk, pesan makanan favoritmu melalui TapEat.",
        data: {
          screen: "/notifications",
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 9,
        minute: 50,
        channelId: "default",
      },
    });

    await SecureStore.setItemAsync(DAILY_REMINDER_ID_KEY, id);
    await SecureStore.setItemAsync(DAILY_REMINDER_ENABLED_KEY, "true");
  } else {
    await SecureStore.setItemAsync(
      DAILY_REMINDER_ENABLED_KEY,
      "false",
    );
  }
}

/**
 * MEMBATALKAN SATU NOTIFIKASI
 */
export async function cancelNotification(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

/**
 * MEMBATALKAN SEMUA NOTIFIKASI TERJADWAL
 */
export async function cancelAllNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();

  await SecureStore.deleteItemAsync(DAILY_REMINDER_ID_KEY);

  await SecureStore.setItemAsync(
    DAILY_REMINDER_ENABLED_KEY,
    "false",
  );
}
