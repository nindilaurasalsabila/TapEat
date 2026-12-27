import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import * as Location from "expo-location";
import MapView, { Circle, Marker } from "react-native-maps";

import { useLocationTracking } from "../hooks/useLocationTracking";
import { calculateDistance } from "../utils/locationUtils";

// Koordinat Kantin Teknik (KANTEK) UMM
const CANTEEN_LOCATION = {
  latitude: -7.920996223542168,
  longitude: 112.59945367301547,
};

// Radius area geofence
const GEOFENCE_RADIUS_METERS = 100;

export default function LocationAccessScreen() {
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );

  const [address, setAddress] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);

  const {
    location: trackedLocation,
    tracking,
    error: trackingError,
    startTracking,
    stopTracking,
  } = useLocationTracking();

  const mapLocation = trackedLocation ?? location;

  // Menghitung jarak pengguna ke Kantin Teknik.
  const distanceToCanteen = mapLocation
    ? calculateDistance(
        {
          latitude: mapLocation.coords.latitude,
          longitude: mapLocation.coords.longitude,
        },
        CANTEEN_LOCATION,
      )
    : null;

  // Memeriksa apakah pengguna berada dalam radius 100 meter.
  const isInsideGeofence =
    distanceToCanteen !== null && distanceToCanteen <= GEOFENCE_RADIUS_METERS;

  async function getUserLocation() {
    try {
      setLoading(true);
      setAddress(null);

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Izin Ditolak",
          "TapEat membutuhkan izin lokasi untuk mendapatkan posisi kamu.",
        );
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLocation(currentLocation);

      // Mulai tracking GPS pada perangkat mobile.
      if (Platform.OS !== "web") {
        await startTracking();
      }

      if (Platform.OS === "web") {
        setAddress(
          "Alamat otomatis dapat dilihat melalui aplikasi TapEat di HP.",
        );
        return;
      }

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
      console.error("Gagal mengambil lokasi:", error);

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
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <Text style={styles.eyebrow}>TAPEAT • DEVICE ACCESS</Text>

        <Text style={styles.title}>Lokasi Pengantaran</Text>

        <Text style={styles.description}>
          Gunakan GPS perangkat untuk mendapatkan koordinat lokasi yang dapat
          digunakan sebagai lokasi pengantaran.
        </Text>

        {/* KARTU LOKASI */}
        <View style={styles.card}>
          <View style={styles.locationIcon}>
            <Text style={{ fontSize: 30 }}>📍</Text>
          </View>

          <Text style={styles.cardTitle}>Lokasi Perangkat</Text>

          <Text style={styles.cardDescription}>
            Ambil lokasi terkini dan pantau perubahan posisi perangkat kamu
            melalui GPS.
          </Text>

          <Pressable
            style={[styles.button, loading && { opacity: 0.65 }]}
            onPress={() => {
              if (tracking) {
                stopTracking();
              } else {
                getUserLocation();
              }
            }}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>
                {tracking
                  ? "Hentikan Pelacakan"
                  : "Ambil Lokasi & Mulai Tracking"}
              </Text>
            )}
          </Pressable>
        </View>

        {/* PETA LOKASI DAN GEOFENCE */}
        {mapLocation && Platform.OS !== "web" && (
          <View style={styles.mapContainer}>
            <Text style={styles.mapTitle}>Peta Lokasi Perangkat</Text>

            <MapView
              style={styles.map}
              region={{
                latitude:
                  (mapLocation.coords.latitude + CANTEEN_LOCATION.latitude) / 2,
                longitude:
                  (mapLocation.coords.longitude + CANTEEN_LOCATION.longitude) /
                  2,
                latitudeDelta: Math.max(
                  Math.abs(
                    mapLocation.coords.latitude - CANTEEN_LOCATION.latitude,
                  ) * 1.8,
                  0.006,
                ),
                longitudeDelta: Math.max(
                  Math.abs(
                    mapLocation.coords.longitude - CANTEEN_LOCATION.longitude,
                  ) * 1.8,
                  0.006,
                ),
              }}
              showsUserLocation
              showsMyLocationButton
            >
              {/* MARKER LOKASI PENGGUNA */}
              <Marker
                coordinate={{
                  latitude: mapLocation.coords.latitude,
                  longitude: mapLocation.coords.longitude,
                }}
                title="Lokasi Saya"
                description="Posisi perangkat TapEat"
                pinColor="#C66D8E"
              />

              {/* MARKER KANTIN TEKNIK */}
              <Marker
                coordinate={CANTEEN_LOCATION}
                title="Kantin Teknik UMM"
                description="Lokasi tujuan geofence TapEat"
                pinColor="#39A878"
              />

              {/* LINGKARAN GEOFENCE 100 METER */}
              <Circle
                center={CANTEEN_LOCATION}
                radius={GEOFENCE_RADIUS_METERS}
                strokeColor="rgba(198, 109, 142, 0.9)"
                fillColor="rgba(198, 109, 142, 0.18)"
                strokeWidth={2}
              />
            </MapView>

            {/* STATUS TRACKING */}
            <View style={styles.trackingStatus}>
              <View
                style={[styles.statusDot, tracking && styles.statusDotActive]}
              />

              <Text style={styles.trackingText}>
                {tracking
                  ? "Pelacakan lokasi sedang aktif"
                  : "Menampilkan lokasi terakhir"}
              </Text>
            </View>

            {trackingError && (
              <Text style={styles.addressText}>{trackingError}</Text>
            )}

            {/* STATUS GEOFENCE */}
            {distanceToCanteen !== null && (
              <View style={styles.geofenceStatus}>
                <Text style={styles.geofenceTitle}>
                  Status Geofence Kantin Teknik
                </Text>

                <Text
                  style={[
                    styles.geofenceDescription,
                    {
                      color: isInsideGeofence ? "#249568" : "#C66D8E",
                    },
                  ]}
                >
                  {isInsideGeofence
                    ? "✓ Kamu berada di dalam area Kantin Teknik!"
                    : "Kamu berada di luar area Kantin Teknik."}
                </Text>

                <Text style={styles.geofenceDistance}>
                  Jarak ke kantin: {distanceToCanteen.toFixed(2)} meter
                </Text>

                <Text style={styles.geofenceDistance}>
                  Radius geofence: {GEOFENCE_RADIUS_METERS} meter
                </Text>
              </View>
            )}
          </View>
        )}

        {/* HASIL LOKASI */}
        {location && (
          <View style={styles.result}>
            <View style={styles.resultHeader}>
              <View style={styles.successIcon}>
                <Text style={{ fontSize: 19 }}>✓</Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.resultTitle}>
                  Lokasi Berhasil Didapatkan
                </Text>

                <Text style={styles.resultSubtitle}>
                  Koordinat perangkat berhasil diperoleh.
                </Text>
              </View>
            </View>

            {/* LATITUDE */}
            <View style={styles.coordinateItem}>
              <Text style={styles.coordinateLabel}>Latitude</Text>

              <Text style={styles.resultText}>
                {mapLocation?.coords.latitude ?? location.coords.latitude}
              </Text>
            </View>

            {/* LONGITUDE */}
            <View style={styles.coordinateItem}>
              <Text style={styles.coordinateLabel}>Longitude</Text>

              <Text style={styles.resultText}>
                {mapLocation?.coords.longitude ?? location.coords.longitude}
              </Text>
            </View>

            {/* ACCURACY */}
            <View style={styles.coordinateItem}>
              <Text style={styles.coordinateLabel}>Accuracy</Text>

              <Text style={styles.resultText}>
                {mapLocation?.coords.accuracy ??
                  location.coords.accuracy ??
                  "Tidak tersedia"}{" "}
                meter
              </Text>
            </View>

            {/* ALAMAT */}
            <View style={styles.addressContainer}>
              <View style={styles.addressHeader}>
                <Text style={styles.addressTitle}>📍 Alamat Perkiraan</Text>
              </View>

              {addressLoading ? (
                <ActivityIndicator color="#C66D8E" />
              ) : (
                <Text style={styles.addressText}>
                  {address ?? "Alamat belum tersedia."}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* FOOTER */}
        <View style={styles.footerContainer}>
          <Text style={styles.footer}>
            Menggunakan expo-location dan react-native-maps
          </Text>

          <Text style={styles.footerBrand}>TapEat • Kantin Teknik UMM</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF7F8",
  },
  content: {
    padding: 20,
    paddingTop: 35,
    paddingBottom: 35,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#C66D8E",
    letterSpacing: 1,
    marginBottom: 10,
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#563F4B",
    marginBottom: 9,
  },
  description: {
    fontSize: 13,
    lineHeight: 22,
    color: "#947D88",
    marginBottom: 24,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    padding: 22,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EBD5DE",
    elevation: 2,
    shadowColor: "#B76A86",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  locationIcon: {
    width: 68,
    height: 68,
    borderRadius: 21,
    backgroundColor: "#FCEEF3",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#563F4B",
    marginBottom: 7,
  },
  cardDescription: {
    fontSize: 13,
    color: "#947D88",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 22,
  },
  button: {
    width: "100%",
    backgroundColor: "#C66D8E",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 14,
    textAlign: "center",
  },
  mapContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 15,
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#EBD5DE",
    gap: 12,
  },
  mapTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#563F4B",
  },
  map: {
    width: "100%",
    height: 230,
    borderRadius: 12,
  },
  trackingStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#A28A95",
  },
  statusDotActive: {
    backgroundColor: "#39A878",
  },
  trackingText: {
    fontSize: 12,
    color: "#947D88",
  },
  geofenceStatus: {
    backgroundColor: "#FFFAFC",
    borderWidth: 1,
    borderColor: "#F2E2E9",
    borderRadius: 12,
    padding: 13,
    gap: 7,
  },
  geofenceTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#563F4B",
  },
  geofenceDescription: {
    fontSize: 13,
    fontWeight: "bold",
  },
  geofenceDistance: {
    fontSize: 12,
    color: "#947D88",
  },
  result: {
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 17,
    marginTop: 20,
    gap: 13,
    borderWidth: 1,
    borderColor: "#EBD5DE",
  },
  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
    gap: 11,
  },
  successIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "#FCEEF3",
    alignItems: "center",
    justifyContent: "center",
  },
  resultTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#B9577C",
  },
  resultSubtitle: {
    fontSize: 11,
    color: "#947D88",
    marginTop: 3,
  },
  coordinateItem: {
    backgroundColor: "#FFFAFC",
    padding: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#F2E2E9",
    gap: 5,
  },
  coordinateLabel: {
    fontSize: 11,
    color: "#A28A95",
    fontWeight: "600",
  },
  resultText: {
    fontSize: 12,
    color: "#563F4B",
    fontWeight: "500",
  },
  addressContainer: {
    borderTopWidth: 1,
    borderTopColor: "#F2E2E9",
    paddingTop: 15,
    marginTop: 3,
    gap: 10,
  },
  addressHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  addressTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#B9577C",
  },
  addressText: {
    fontSize: 13,
    color: "#563F4B",
    lineHeight: 21,
  },
  footerContainer: {
    alignItems: "center",
    marginTop: 25,
  },
  footer: {
    textAlign: "center",
    color: "#A28A95",
    fontSize: 11,
  },
  footerBrand: {
    textAlign: "center",
    color: "#C66D8E",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 5,
  },
});
