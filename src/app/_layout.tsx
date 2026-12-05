import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

import { AuthProvider, useAuth } from "../contexts/AuthContext";
import { CartProvider } from "../contexts/CartContext";

function RootNavigator() {
  const { session, loading } = useAuth();

  const segments = useSegments();
  const router = useRouter();

  // Mengatur navigasi berdasarkan status login
  useEffect(() => {
    if (loading) return;

    const inAuthRoute = segments[0] === "auth";

    if (!session && !inAuthRoute) {
      router.replace("/auth");
    } else if (session && inAuthRoute) {
      router.replace("/");
    }
  }, [session, loading, segments, router]);

  // Tampilan ketika aplikasi sedang memeriksa session login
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
      {/* HALAMAN BERANDA */}
      <Stack.Screen
        name="index"
        options={{
          title: "Beranda TapEat",
          headerShown: false,
        }}
      />

      {/* HALAMAN AUTENTIKASI */}
      <Stack.Screen
        name="auth"
        options={{
          title: "Autentikasi",
          headerShown: false,
        }}
      />

      {/* DETAIL MENU */}
      <Stack.Screen
        name="detail/[id]"
        options={{
          title: "Detail Pesanan",
        }}
      />

      {/* DEVICE ACCESS */}
      <Stack.Screen
        name="device-access"
        options={{
          title: "Device Access",
        }}
      />

      {/* GPS / LOKASI PENGANTARAN */}
      <Stack.Screen
        name="location-access"
        options={{
          title: "Lokasi Pengantaran",
        }}
      />

      {/* FOTO PROFIL */}
      <Stack.Screen
        name="profile-photo"
        options={{
          title: "Foto Profil",
        }}
      />

      {/* SCAN QR MEJA */}
      <Stack.Screen
        name="scan-table"
        options={{
          title: "Scan QR Meja",
        }}
      />

      {/* KERANJANG BELANJA */}
      <Stack.Screen
        name="cart"
        options={{
          title: "Keranjang Belanja",
        }}
      />

      {/* CHECKOUT */}
      <Stack.Screen
        name="checkout"
        options={{
          title: "Checkout Pesanan",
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
