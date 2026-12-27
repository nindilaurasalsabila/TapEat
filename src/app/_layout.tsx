import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { AuthProvider, useAuth } from "../contexts/AuthContext";
import { CartProvider } from "../contexts/CartContext";

function RootNavigator() {
  const { session, loading, role, roleLoading } = useAuth();

  const segments = useSegments();
  const router = useRouter();

  const [notificationResponse, setNotificationResponse] =
    useState<Notifications.NotificationResponse | null>(null);

  const lastHandledNotification = useRef<string | null>(null);

  // Navigasi berdasarkan status login dan role
  useEffect(() => {
    if (loading || roleLoading) return;

    const currentRoute = segments[0] as string;

    const inAuthRoute = currentRoute === "auth";
    const inAdminRoute = currentRoute === "admin";
    const inProfileRoute = currentRoute === "profile";
    const inNotificationsRoute = currentRoute === "notifications";

    // Pengguna yang belum login diarahkan ke autentikasi
    if (!session) {
      if (!inAuthRoute) {
        router.replace("/auth");
      }
      return;
    }

    // Admin boleh membuka dashboard, profil, dan notifikasi
    if (role === "admin") {
      if (!inAdminRoute && !inProfileRoute && !inNotificationsRoute) {
        router.replace("/admin" as any);
      }
      return;
    }

    // Pembeli tidak boleh membuka halaman khusus admin
    if (role === "buyer") {
      if (inAuthRoute || inAdminRoute) {
        router.replace("/");
      }
    }
  }, [session, loading, role, roleLoading, segments, router]);

  // Listener notifikasi ketika aplikasi sedang aktif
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

    return () => {
      receivedSubscription.remove();
    };
  }, []);

  // Listener ketika pengguna membuka notifikasi
  useEffect(() => {
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        setNotificationResponse(response);
      });

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          setNotificationResponse(response);
        }
      })
      .catch((error) => {
        console.error("Gagal membaca respons notifikasi:", error);
      });

    return () => {
      responseSubscription.remove();
    };
  }, []);

  // Navigasi dari notifikasi ke struk pesanan pembeli
  useEffect(() => {
    if (
      loading ||
      roleLoading ||
      !session ||
      role !== "buyer" ||
      !notificationResponse
    ) {
      return;
    }

    const notificationId = notificationResponse.notification.request.identifier;

    if (lastHandledNotification.current === notificationId) {
      return;
    }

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
  }, [loading, roleLoading, session, role, notificationResponse, router]);

  // Loading ketika session atau role sedang diperiksa
  if (loading || (session && roleLoading)) {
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
      {/* BERANDA */}
      <Stack.Screen
        name="index"
        options={({ route }) => ({
          title: "Beranda TapEat",
          headerShown: false,
          animation:
            (route.params as any)?.tabDirection === "back"
              ? "slide_from_left"
              : "slide_from_right",
        })}
      />

      {/* AUTENTIKASI */}
      <Stack.Screen
        name="auth"
        options={{
          title: "Autentikasi",
          headerShown: false,
        }}
      />

      {/* ADMIN */}
      <Stack.Screen
        name="admin"
        options={{
          title: "Dashboard Admin",
          headerShown: false,
        }}
      />

      {/* DETAIL PESANAN */}
      <Stack.Screen name="detail/[id]" options={{ title: "Detail Pesanan" }} />

      {/* AKSES PERANGKAT */}
      <Stack.Screen name="device-access" options={{ title: "Device Access" }} />

      {/* AKSES LOKASI */}
      <Stack.Screen
        name="location-access"
        options={{ title: "Lokasi Pengantaran" }}
      />

      {/* FOTO PROFIL */}
      <Stack.Screen name="profile-photo" options={{ title: "Foto Profil" }} />

      {/* SCAN MEJA */}
      <Stack.Screen name="scan-table" options={{ title: "Scan QR Meja" }} />

      {/* KERANJANG */}
      <Stack.Screen name="cart" options={{ title: "Keranjang Belanja" }} />

      {/* CHECKOUT */}
      <Stack.Screen name="checkout" options={{ title: "Checkout Pesanan" }} />

      {/* NOTIFIKASI */}
      <Stack.Screen
        name="notifications"
        options={{ title: "Notifikasi TapEat" }}
      />

      {/* STRUK PESANAN */}
      <Stack.Screen name="order-receipt" options={{ title: "Struk Pesanan" }} />

      {/* RIWAYAT PESANAN */}
      <Stack.Screen
        name="order-history"
        options={({ route }) => ({
          headerShown: false,
          animation:
            (route.params as any)?.tabDirection === "back"
              ? "slide_from_left"
              : "slide_from_right",
        })}
      />

      {/* PROFIL */}
      <Stack.Screen
        name="profile"
        options={({ route }) => ({
          headerShown: false,
          animation:
            (route.params as any)?.tabDirection === "back"
              ? "slide_from_left"
              : "slide_from_right",
        })}
      />

      {/* RATING PESANAN */}
      <Stack.Screen
        name="rate-order"
        options={{
          title: "Beri Rating",
          headerShown: false,
        }}
      />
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
