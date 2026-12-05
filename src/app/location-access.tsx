import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

import * as Location from "expo-location";

export default function LocationAccessScreen() {
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );

  const [address, setAddress] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);

  async function getUserLocation() {
    try {
      setLoading(true);
      setAddress(null);

      // Meminta izin akses lokasi
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Izin Ditolak",
          "TapEat membutuhkan izin lokasi untuk mendapatkan posisi kamu.",
        );
        return;
      }

      // Mengambil koordinat GPS perangkat
      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLocation(currentLocation);

      // Reverse geocoding hanya didukung Android dan iOS
      if (Platform.OS === "web") {
        setAddress(
          "Alamat otomatis dapat dilihat melalui aplikasi TapEat di HP.",
        );
        return;
      }

      // Mengubah koordinat menjadi alamat
      setAddressLoading(true);

      try {
        const results = await Location.reverseGeocodeAsync({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        });

        if (results.length > 0) {
          const result = results[0];

          const streetLine = [result.streetNumber, result.street]
            .filter(Boolean)
            .join(" ");

          const addressParts = [
            result.name,
            streetLine,
            result.district,
            result.city,
            result.subregion,
            result.region,
            result.postalCode,
            result.country,
          ].filter(Boolean);

          const uniqueParts = [...new Set(addressParts)];

          setAddress(
            uniqueParts.length > 0
              ? uniqueParts.join(", ")
              : "Alamat tidak ditemukan untuk lokasi ini.",
          );
        } else {
          setAddress("Alamat tidak ditemukan untuk koordinat ini.");
        }
      } catch (error) {
        console.error("Gagal mendapatkan alamat:", error);

        setAddress(
          "Koordinat berhasil diperoleh, tetapi alamat belum dapat ditemukan.",
        );
      } finally {
        setAddressLoading(false);
      }
    } catch (error) {
      Alert.alert(
        "Gagal Mengambil Lokasi",
        "Pastikan GPS perangkat kamu aktif.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>TAPEAT • DEVICE ACCESS</Text>

      <Text style={styles.title}>Lokasi Pengantaran</Text>

      <Text style={styles.description}>
        Gunakan GPS perangkat untuk mendapatkan koordinat lokasi yang dapat
        digunakan sebagai lokasi pengantaran.
      </Text>

      <View style={styles.card}>
        <View style={styles.locationIcon}>
          <Text style={{ fontSize: 28 }}>📍</Text>
        </View>

        <Text style={styles.cardTitle}>Lokasi Perangkat</Text>

        <Text style={styles.cardDescription}>
          Tekan tombol di bawah untuk mengambil lokasi terkini.
        </Text>

        <Pressable
          style={styles.button}
          onPress={getUserLocation}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Ambil Lokasi Saya</Text>
          )}
        </Pressable>
      </View>

      {location && (
        <View style={styles.result}>
          <Text style={styles.resultTitle}>Lokasi Berhasil Didapatkan</Text>

          <Text style={styles.resultText}>
            Latitude: {location.coords.latitude}
          </Text>

          <Text style={styles.resultText}>
            Longitude: {location.coords.longitude}
          </Text>

          <Text style={styles.resultText}>
            Accuracy: {location.coords.accuracy ?? "Tidak tersedia"} meter
          </Text>

          <View style={styles.addressContainer}>
            <Text style={styles.addressTitle}>Alamat Perkiraan</Text>

            {addressLoading ? (
              <ActivityIndicator color="#16A36A" />
            ) : (
              <Text style={styles.addressText}>
                {address ?? "Alamat belum tersedia."}
              </Text>
            )}
          </View>
        </View>
      )}

      <Text style={styles.footer}>Menggunakan expo-location</Text>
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
    marginBottom: 25,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  locationIcon: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 7,
  },
  cardDescription: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 22,
  },
  button: {
    width: "100%",
    backgroundColor: "#16A36A",
    padding: 15,
    borderRadius: 11,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
  },
  result: {
    backgroundColor: "#F0FDF4",
    padding: 18,
    borderRadius: 14,
    marginTop: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#15803D",
    marginBottom: 4,
  },
  resultText: {
    fontSize: 13,
    color: "#334155",
  },
  addressContainer: {
    borderTopWidth: 1,
    borderTopColor: "#BBF7D0",
    paddingTop: 14,
    marginTop: 5,
    gap: 8,
  },
  addressTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#15803D",
  },
  addressText: {
    fontSize: 13,
    color: "#334155",
    lineHeight: 21,
  },
  footer: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 25,
  },
});
