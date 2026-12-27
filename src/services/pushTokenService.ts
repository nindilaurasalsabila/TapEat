
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { supabase } from "./supabase";

export async function registerPushToken() {
  if (Platform.OS === "web") {
    throw new Error("Push notification tidak didukung pada web.");
  }

  if (!supabase) {
    throw new Error("Konfigurasi Supabase belum tersedia.");
  }

  // Memeriksa izin notifikasi
  const permission = await Notifications.getPermissionsAsync();
  let status = permission.status;

  if (status !== "granted") {
    const result = await Notifications.requestPermissionsAsync();
    status = result.status;
  }

  if (status !== "granted") {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  // Mengambil Expo Project ID
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;

  if (!projectId) {
    throw new Error("Project ID Expo tidak ditemukan.");
  }

  // Mengambil Expo Push Token
  const token = await Notifications.getExpoPushTokenAsync({
    projectId,
  });

  const expoPushToken = token.data;

  // Memastikan pengguna sudah login
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error("Silakan login terlebih dahulu.");
  }

  // Menyimpan token ke Supabase
  const { error: saveError } = await supabase
    .from("tapeat_push_tokens")
    .upsert(
      {
        user_id: user.id,
        expo_push_token: expoPushToken,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "expo_push_token",
      },
    );

  if (saveError) {
    console.error("Gagal menyimpan Expo Push Token:", saveError);
    throw new Error(
      `Gagal menyimpan token ke Supabase: ${saveError.message}`,
    );
  }

  return expoPushToken;
}
