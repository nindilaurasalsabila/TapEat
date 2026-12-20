import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Mengatur tampilan notifikasi saat aplikasi terbuka
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Meminta izin notifikasi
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

// Notifikasi pesanan berhasil
export async function sendOrderNotification(
  orderId: string,
  orderCode: string,
) {
  const allowed = await requestNotificationPermission();

  if (!allowed) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pesanan Berhasil Dibuat!",
      body: `Pesanan ${orderCode} berhasil dibuat. Tunjukkan QR kepada kasir untuk pembayaran.`,
      sound: "default",
      data: {
        screen: "/order-receipt",
        orderId,
        orderCode,
      },
    },
    trigger: null,
  });
}

// Notifikasi langsung
export async function sendImmediateNotification() {
  const allowed = await requestNotificationPermission();

  if (!allowed) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Halo dari TapEat!",
      body: "Ini adalah contoh notifikasi langsung.",
    },
    trigger: null,
  });
}

// Notifikasi tertunda 5 detik
export async function sendDelayedNotification() {
  const allowed = await requestNotificationPermission();

  if (!allowed) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat TapEat",
      body: "Ini adalah notifikasi yang dijadwalkan 5 detik lagi.",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      repeats: false,
    },
  });
}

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
      hour: 18,
      minute: 24,
    },
  });
}

export async function cancelNotification(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function cancelAllNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
