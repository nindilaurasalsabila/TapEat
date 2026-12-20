import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { AuthProvider, useAuth } from "../contexts/AuthContext";
import { CartProvider } from "../contexts/CartContext";

function RootNavigator() {
  const { session, loading } = useAuth();

  const segments = useSegments();
  const router = useRouter();

  const [notificationResponse, setNotificationResponse] =
    useState<Notifications.NotificationResponse | null>(null);

  const lastHandledNotification = useRef<string | null>(null);

  // Mengarahkan pengguna sesuai status autentikasi
  useEffect(() => {
    if (loading) return;

    const inAuthRoute = segments[0] === "auth";

    if (!session && !inAuthRoute) {
      router.replace("/auth");
    } else if (session && inAuthRoute) {
      router.replace("/");
    }
  }, [session, loading, segments, router]);

  // Menerima notifikasi ketika aplikasi sedang terbuka
  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const content = notification.request.content;

        console.log("Notifikasi diterima saat aplikasi aktif:");
        console.log("Judul:", content.title);
        console.log("Isi:", content.body);
        console.log("Data:", content.data);
      },
    );

    // Membersihkan listener ketika komponen dilepas
    return () => {
      receivedSubscription.remove();
    };
  }, []);

  // Mendeteksi notifikasi yang ditekan
  useEffect(() => {
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        setNotificationResponse(response);
      });

    // Memeriksa apakah aplikasi dibuka melalui notifikasi
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          setNotificationResponse(response);
        }
      })
      .catch((error) => {
        console.error("Gagal membaca respons notifikasi:", error);
      });

    return () => responseSubscription.remove();
  }, []);

  // Membuka halaman tujuan setelah autentikasi siap
  useEffect(() => {
    if (loading || !session || !notificationResponse) return;

    const notificationId = notificationResponse.notification.request.identifier;

    if (lastHandledNotification.current === notificationId) return;

    const data = notificationResponse.notification.request.content.data;

    if (data?.screen === "/order-receipt" && typeof data.orderId === "string") {
      lastHandledNotification.current = notificationId;

      router.push({
        pathname: "/order-receipt",
        params: {
          orderId: data.orderId,
          orderCode: typeof data.orderCode === "string" ? data.orderCode : "",
        },
      } as any);

      Notifications.clearLastNotificationResponse();
      setNotificationResponse(null);
    }
  }, [loading, session, notificationResponse, router]);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: "Beranda TapEat", headerShown: false }}
      />

      <Stack.Screen
        name="auth"
        options={{ title: "Autentikasi", headerShown: false }}
      />

      <Stack.Screen name="detail/[id]" options={{ title: "Detail Pesanan" }} />

      <Stack.Screen name="device-access" options={{ title: "Device Access" }} />

      <Stack.Screen
        name="location-access"
        options={{ title: "Lokasi Pengantaran" }}
      />

      <Stack.Screen name="profile-photo" options={{ title: "Foto Profil" }} />

      <Stack.Screen name="scan-table" options={{ title: "Scan QR Meja" }} />

      <Stack.Screen name="cart" options={{ title: "Keranjang Belanja" }} />

      <Stack.Screen name="checkout" options={{ title: "Checkout Pesanan" }} />

      <Stack.Screen
        name="notifications"
        options={{ title: "Notifikasi TapEat" }}
      />

      <Stack.Screen name="order-receipt" options={{ title: "Struk Pesanan" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <CartProvider>
        <RootNavigator />
      </CartProvider>
    </AuthProvider>
  );
}
