
import { useRouter } from "expo-router";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
} from "react-native";

export default function DeviceAccessScreen() {
  const router = useRouter();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.eyebrow}>TAPEAT • MODUL 5</Text>

      <Text style={styles.title}>Device Access</Text>

      <Text style={styles.description}>
        Gunakan fitur perangkat untuk mendukung pengalaman
        pemesanan makanan di TapEat.
      </Text>

      {/* FITUR GPS */}
      <Pressable
        style={styles.card}
        onPress={() => router.push("/location-access" as any)}
      >
        <View style={styles.iconBoxGreen}>
          <Text style={styles.icon}>📍</Text>
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>
            Lokasi Pengantaran
          </Text>

          <Text style={styles.cardDescription}>
            Dapatkan koordinat lokasi menggunakan GPS
            perangkat.
          </Text>

          <Text style={styles.greenLink}>
            Buka fitur →
          </Text>
        </View>
      </Pressable>

      {/* FITUR SCAN QR MEJA */}
      <Pressable
        style={styles.card}
        onPress={() => router.push("/scan-table" as any)}
      >
        <View style={styles.iconBoxOrange}>
          <Text style={styles.icon}>📷</Text>
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>
            Scan QR Meja
          </Text>

          <Text style={styles.cardDescription}>
            Pindai QR Code pada meja untuk mengetahui
            nomor meja sebelum melakukan pemesanan.
          </Text>

          <Text style={styles.orangeLink}>
            Buka fitur →
          </Text>
        </View>
      </Pressable>

      {/* FITUR FOTO PROFIL */}
      <Pressable
        style={styles.card}
        onPress={() => router.push("/profile-photo" as any)}
      >
        <View style={styles.iconBoxBlue}>
          <Text style={styles.icon}>🖼️</Text>
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>
            Foto Profil
          </Text>

          <Text style={styles.cardDescription}>
            Pilih foto dari galeri perangkat sebagai
            foto profil akun TapEat.
          </Text>

          <Text style={styles.blueLink}>
            Buka fitur →
          </Text>
        </View>
      </Pressable>

      {/* INFORMASI */}
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>
          Tentang Device Access
        </Text>

        <Text style={styles.infoText}>
          Halaman ini menyediakan akses ke fitur GPS,
          pemindaian QR Code meja, dan galeri foto
          yang digunakan dalam aplikasi TapEat.
        </Text>
      </View>

      <Text style={styles.footer}>
        TapEat • Kantin Teknik UMM
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    padding: 24,
    paddingTop: 30,
    paddingBottom: 40,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#16A36A",
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 8,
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
    padding: 20,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 15,
  },
  iconBoxGreen: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#DCFCE7",
    justifyContent: "center",
    alignItems: "center",
  },
  iconBoxOrange: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#FFEDD5",
    justifyContent: "center",
    alignItems: "center",
  },
  iconBoxBlue: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
  },
  icon: {
    fontSize: 25,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#172554",
    marginBottom: 7,
  },
  cardDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: "#64748B",
    marginBottom: 13,
  },
  greenLink: {
    color: "#15803D",
    fontSize: 13,
    fontWeight: "bold",
  },
  orangeLink: {
    color: "#C2410C",
    fontSize: 13,
    fontWeight: "bold",
  },
  blueLink: {
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "bold",
  },
  infoCard: {
    backgroundColor: "#EFF6FF",
    padding: 17,
    borderRadius: 13,
    marginTop: 8,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#1E40AF",
    marginBottom: 7,
  },
  infoText: {
    fontSize: 12,
    lineHeight: 19,
    color: "#475569",
  },
  footer: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 28,
  },
});
