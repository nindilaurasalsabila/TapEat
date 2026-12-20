import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import {
  getAccountHistory,
  saveAccountEmail,
} from "../services/accountHistory";
import { fetchMenuFromAPI } from "../services/foodService";
import { supabase } from "../services/supabase";
import { styles } from "../styles/styles";
import type { Food } from "../types/food";

function formatPrice(price: number): string {
  return `Rp ${price.toLocaleString("id-ID")}`;
}

export default function Index() {
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ table?: string | string[] }>();
  const rawTable = routeParams.table;
  const activeTable = Array.isArray(rawTable) ? rawTable[0] : rawTable;
  const selectedTable =
    typeof activeTable === "string" && /^\d{1,3}$/.test(activeTable)
      ? activeTable
      : null;

  const { user, authLoading, signIn, signOut } = useAuth();
  const { itemCount, total } = useCart();

  const [foods, setFoods] = useState<Food[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pop-up profil
  const [profileVisible, setProfileVisible] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState("");

  // Riwayat akun
  const [accountHistory, setAccountHistory] = useState<string[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Pindah akun
  const [selectedAccount, setSelectedAccount] = useState("");
  const [switchPassword, setSwitchPassword] = useState("");
  const [switchMessage, setSwitchMessage] = useState("");
  const [switchLoading, setSwitchLoading] = useState(false);

  // Foto profil pengguna yang tersimpan di Supabase
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Memuat ulang foto profil setiap kali halaman beranda aktif
  // Misalnya setelah pengguna kembali dari halaman Foto Profil.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadProfilePhoto = async () => {
        if (!supabase || !user?.id) {
          if (active) setAvatarUrl(null);
          return;
        }

        try {
          const { data, error } = await supabase
            .from("tapeat_profiles")
            .select("avatar_path, updated_at")
            .eq("user_id", user.id)
            .maybeSingle();

          if (error) throw error;
          if (!active) return;

          if (!data?.avatar_path) {
            setAvatarUrl(null);
            return;
          }

          const { data: publicData } = supabase.storage
            .from("avatars")
            .getPublicUrl(data.avatar_path);

          const version = data.updated_at
            ? new Date(data.updated_at).getTime()
            : Date.now();

          setAvatarUrl(`${publicData.publicUrl}?v=${version}`);
        } catch (err) {
          console.error("Gagal memuat foto profil di beranda:", err);
          if (active) setAvatarUrl(null);
        }
      };

      void loadProfilePhoto();

      return () => {
        active = false;
      };
    }, [user?.id]),
  );

  // Mengambil menu dari API
  useEffect(() => {
    setLoading(true);
    setError(null);

    fetchMenuFromAPI()
      .then((response) => {
        setFoods(response.data);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengambil menu",
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // Mengambil riwayat akun ketika profil dibuka
  useEffect(() => {
    if (!profileVisible || !user?.email) return;

    let active = true;

    const loadAccountHistory = async () => {
      setHistoryLoading(true);

      try {
        await saveAccountEmail(user.email!);

        const accounts = await getAccountHistory();

        if (active) {
          setAccountHistory(
            accounts.filter(
              (email) => email.toLowerCase() !== user.email!.toLowerCase(),
            ),
          );
        }
      } catch (err) {
        console.error("Gagal memuat riwayat akun:", err);
      } finally {
        if (active) {
          setHistoryLoading(false);
        }
      }
    };

    loadAccountHistory();

    return () => {
      active = false;
    };
  }, [profileVisible, user?.email]);

  const filteredFoods = foods.filter((food) => {
    if (selectedCategory === "Semua") return true;
    return food.category === selectedCategory;
  });

  // Memilih akun yang ingin digunakan
  const handleSelectAccount = (email: string) => {
    setSelectedAccount(email);
    setSwitchPassword("");
    setSwitchMessage("");
  };

  // Login ulang menggunakan akun yang dipilih
  const handleSwitchAccount = async () => {
    if (!switchPassword.trim()) {
      setSwitchMessage("Masukkan password terlebih dahulu.");
      return;
    }

    setSwitchLoading(true);
    setSwitchMessage("Sedang masuk ke akun...");

    try {
      const error = await signIn(selectedAccount, switchPassword);

      if (error) {
        setSwitchMessage("Gagal masuk: " + error);
        return;
      }

      await saveAccountEmail(selectedAccount);

      setSelectedAccount("");
      setSwitchPassword("");
      setSwitchMessage("");
      setProfileVisible(false);

      router.replace("/");
    } catch (err) {
      setSwitchMessage(
        err instanceof Error
          ? "Terjadi kesalahan: " + err.message
          : "Terjadi kesalahan saat pindah akun.",
      );
    } finally {
      setSwitchLoading(false);
    }
  };

  // Logout
  const handleLogout = async () => {
    if (authLoading) return;

    setLogoutMessage("Sedang keluar dari akun...");

    try {
      const error = await signOut();

      if (error) {
        setLogoutMessage("Gagal keluar: " + error);
        return;
      }

      setProfileVisible(false);
      router.replace("/auth");
    } catch (err) {
      console.error("ERROR LOGOUT:", err);

      setLogoutMessage(
        err instanceof Error
          ? "Gagal keluar: " + err.message
          : "Terjadi kesalahan saat keluar akun.",
      );
    }
  };

  // Menutup form pindah akun
  const closeSwitchModal = () => {
    if (switchLoading) return;

    setSelectedAccount("");
    setSwitchPassword("");
    setSwitchMessage("");
  };

  return (
    <>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>TapEat</Text>
            <Text
              style={{
                fontSize: 13,
                color: "#777777",
                marginTop: 3,
              }}
            >
              Kantin Teknik UMM
            </Text>
          </View>

          <Pressable
            style={[styles.logoIcon, { overflow: "hidden" }]}
            onPress={() => {
              setLogoutMessage("");
              setProfileVisible(true);
            }}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: 44, height: 44, borderRadius: 22 }}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.logoEmoji}>👤</Text>
            )}
          </Pressable>
        </View>

        {/* WELCOME */}
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeSmall}>Selamat datang di TapEat 👋</Text>

          <Text style={styles.welcomeTitle}>
            Makan enak,{"\n"}tanpa antre lama.
          </Text>

          <Text style={styles.welcomeDescription}>
            Temukan makanan dan minuman favoritmu di kantin dengan cara yang
            lebih mudah.
          </Text>
        </View>

        {/* TOMBOL DOCUMENT PICKER */}
        <Pressable
          onPress={() => router.push("/document-acces" as any)}
          style={{
            backgroundColor: "#FFFFFF",
            borderWidth: 1,
            borderColor: "#DCE7F1",
            borderRadius: 14,
            padding: 15,
            marginTop: 16,
            marginBottom: 4,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 15,
                fontWeight: "bold",
                color: "#172554",
              }}
            >
              📄 Document Picker
            </Text>
            <Text
              style={{
                fontSize: 12,
                color: "#64748B",
                marginTop: 5,
              }}
            >
              Pilih dan lihat informasi dokumen PDF
            </Text>
          </View>
          <Text style={{ fontSize: 20, color: "#16A36A" }}>›</Text>
        </Pressable>

        {/* TOMBOL NOTIFIKASI */}
        <Pressable
          onPress={() => router.push("/notifications" as any)}
          style={{
            backgroundColor: "#EAF7EF",
            borderWidth: 1,
            borderColor: "#CDEAD7",
            borderRadius: 14,
            padding: 15,
            marginTop: 12,
            marginBottom: 4,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 15,
                fontWeight: "bold",
                color: "#14532D",
              }}
            >
              🔔 Notifikasi TapEat
            </Text>

            <Text
              style={{
                fontSize: 12,
                color: "#64748B",
                marginTop: 5,
              }}
            >
              Uji notifikasi langsung dan terjadwal
            </Text>
          </View>

          <Text style={{ fontSize: 20, color: "#16A36A" }}>›</Text>
        </Pressable>

        {selectedTable === null ? (
          /* BELUM MEMILIH MEJA: WAJIB SCAN QR SEBELUM MELIHAT MENU */
          <View
            style={{
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: "#DCE7F1",
              borderRadius: 18,
              padding: 22,
              marginTop: 20,
              marginBottom: 20,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 22,
                backgroundColor: "#FFF1E6",
                justifyContent: "center",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 34 }}>📷</Text>
            </View>

            <Text
              style={{
                fontSize: 19,
                fontWeight: "bold",
                color: "#172554",
                textAlign: "center",
                marginBottom: 8,
              }}
            >
              Mulai Pesan dari Meja Kamu
            </Text>

            <Text
              style={{
                fontSize: 13,
                lineHeight: 21,
                color: "#64748B",
                textAlign: "center",
                marginBottom: 20,
              }}
            >
              Scan QR Code yang tersedia di meja kantin untuk mengetahui nomor
              meja. Setelah berhasil dipindai, menu makanan dan minuman akan
              ditampilkan.
            </Text>

            <Pressable
              onPress={() => router.push("/scan-table" as any)}
              style={{
                width: "100%",
                backgroundColor: "#16A36A",
                padding: 15,
                borderRadius: 11,
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: "#FFFFFF",
                  fontWeight: "bold",
                  fontSize: 14,
                }}
              >
                Scan QR Meja
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("/device-access" as any)}
              style={{ padding: 12, marginTop: 5 }}
            >
              <Text
                style={{
                  color: "#64748B",
                  fontSize: 12,
                  fontWeight: "600",
                }}
              >
                Fitur perangkat lainnya
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* MEJA YANG SUDAH DIPILIH */}
            <View
              style={{
                backgroundColor: "#EAF7EF",
                borderWidth: 1,
                borderColor: "#CDEAD7",
                borderRadius: 14,
                padding: 16,
                marginTop: 20,
                marginBottom: 20,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 11,
                    color: "#15803D",
                    fontWeight: "bold",
                    marginBottom: 4,
                  }}
                >
                  MEJA TERPILIH
                </Text>
                <Text
                  style={{
                    fontSize: 18,
                    color: "#14532D",
                    fontWeight: "bold",
                  }}
                >
                  Meja {selectedTable.padStart(2, "0")}
                </Text>
              </View>

              <Pressable
                onPress={() => router.push("/scan-table" as any)}
                style={{
                  backgroundColor: "#FFFFFF",
                  borderWidth: 1,
                  borderColor: "#BBF7D0",
                  borderRadius: 9,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                }}
              >
                <Text
                  style={{
                    color: "#15803D",
                    fontSize: 12,
                    fontWeight: "bold",
                  }}
                >
                  Ganti Meja
                </Text>
              </Pressable>
            </View>

            {/* TOMBOL KERANJANG BELANJA */}
            <Pressable
              onPress={() => router.push("/cart" as any)}
              style={{
                backgroundColor: "#FFFFFF",
                borderWidth: 1,
                borderColor: "#DCE7F1",
                borderRadius: 14,
                padding: 16,
                marginBottom: 20,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "bold",
                    color: "#172554",
                  }}
                >
                  🛒 Keranjang Belanja ({itemCount})
                </Text>

                <Text
                  style={{
                    fontSize: 12,
                    color: "#64748B",
                    marginTop: 5,
                  }}
                >
                  {itemCount === 0
                    ? "Belum ada menu yang dipilih"
                    : `${itemCount} item sudah ditambahkan`}
                </Text>
              </View>

              <Text
                style={{
                  fontSize: 14,
                  fontWeight: "bold",
                  color: "#15803D",
                }}
              >
                {formatPrice(total)} →
              </Text>
            </Pressable>

            {/* FILTER CATEGORY */}
            <View
              style={{
                flexDirection: "row",
                marginBottom: 16,
                gap: 8,
              }}
            >
              {["Semua", "Makanan", "Minuman"].map((cat) => (
                <Pressable
                  key={cat}
                  style={[
                    styles.menuBadge,
                    selectedCategory === cat && {
                      backgroundColor: "#171717",
                    },
                  ]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text
                    style={[
                      styles.menuBadgeText,
                      selectedCategory === cat && {
                        color: "#FFFFFF",
                      },
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* MENU HEADER */}
            <View style={styles.menuHeader}>
              <View>
                <Text style={styles.sectionTitle}>Menu Pilihan</Text>
                <Text style={styles.sectionSubtitle}>
                  Menampilkan kategori: {selectedCategory}
                </Text>
              </View>

              <View style={styles.menuBadge}>
                <Text style={styles.menuBadgeText}>
                  {filteredFoods.length} Menu
                </Text>
              </View>
            </View>

            {/* LOADING */}
            {loading && (
              <Text style={{ textAlign: "center", marginVertical: 20 }}>
                Sedang memuat menu...
              </Text>
            )}

            {/* ERROR */}
            {!loading && error && (
              <Text
                style={{
                  color: "red",
                  textAlign: "center",
                  marginVertical: 20,
                }}
              >
                {error}
              </Text>
            )}

            {/* EMPTY MENU */}
            {!loading && !error && filteredFoods.length === 0 && (
              <Text style={{ textAlign: "center", marginVertical: 20 }}>
                Tidak ada menu pada kategori ini.
              </Text>
            )}

            {/* DAFTAR MAKANAN */}
            {!loading &&
              !error &&
              filteredFoods.map((food) => (
                <View key={food.id} style={styles.foodCard}>
                  <View style={styles.foodIcon}>
                    <Text style={styles.foodEmoji}>{food.emoji}</Text>
                  </View>

                  <View style={styles.foodContent}>
                    <Text style={styles.category}>{food.category}</Text>
                    <Text style={styles.foodName}>{food.name}</Text>
                    <Text style={styles.foodDescription}>
                      {food.description}
                    </Text>

                    <View style={styles.foodBottom}>
                      <Text style={styles.price}>
                        {formatPrice(food.price)}
                      </Text>

                      <Pressable
                        style={styles.button}
                        onPress={() =>
                          router.push({
                            pathname: "/detail/[id]" as any,
                            params: {
                              id: food.id,
                              name: food.name,
                              price: food.price,
                              emoji: food.emoji,
                              description: food.description,
                              table: selectedTable,
                            },
                          })
                        }
                      >
                        <Text style={styles.buttonText}>Pesan</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))}
          </>
        )}

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>TapEat</Text>
          <Text style={styles.footerText}>Pesan langsung dari meja kantin</Text>
          <Text style={styles.footerCopyright}>
            © 2026 TapEat • Kantin Teknik UMM
          </Text>
        </View>
      </ScrollView>

      {/* POP-UP PROFIL */}
      <Modal
        visible={profileVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.45)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          {/* BACKDROP */}
          <Pressable
            onPress={() => setProfileVisible(false)}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
            }}
          />

          {/* KARTU PROFIL */}
          <View
            style={{
              width: "100%",
              maxWidth: 400,
              backgroundColor: "#FFFFFF",
              borderRadius: 18,
              padding: 22,
              elevation: 10,
              shadowColor: "#000000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.2,
              shadowRadius: 10,
            }}
          >
            {/* JUDUL */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 22,
              }}
            >
              <Text
                style={{
                  fontSize: 19,
                  fontWeight: "bold",
                  color: "#171717",
                }}
              >
                Profil Akun
              </Text>

              <Pressable onPress={() => setProfileVisible(false)}>
                <Text style={{ fontSize: 23, color: "#777777" }}>×</Text>
              </Pressable>
            </View>

            {/* AKUN AKTIF */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: "#EEEEFF",
                  justifyContent: "center",
                  alignItems: "center",
                  overflow: "hidden",
                }}
              >
                {avatarUrl ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    style={{ width: 48, height: 48, borderRadius: 24 }}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={{ fontSize: 23 }}>👤</Text>
                )}
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "bold",
                    color: "#171717",
                  }}
                >
                  Akun Saya
                </Text>

                <Text
                  style={{
                    fontSize: 12,
                    color: "#777777",
                    marginTop: 4,
                  }}
                >
                  {user?.email ?? "Email tidak tersedia"}
                </Text>

                <Text
                  style={{
                    fontSize: 11,
                    color: "#16A34A",
                    marginTop: 5,
                    fontWeight: "600",
                  }}
                >
                  ● Sedang digunakan
                </Text>
              </View>
            </View>

            <View
              style={{
                height: 1,
                backgroundColor: "#EEEEEE",
                marginVertical: 20,
              }}
            />

            {/* AKUN SEBELUMNYA */}
            <Text
              style={{
                fontSize: 14,
                fontWeight: "bold",
                color: "#171717",
                marginBottom: 12,
              }}
            >
              Akun yang Pernah Digunakan
            </Text>

            {historyLoading ? (
              <ActivityIndicator color="#171717" />
            ) : accountHistory.length === 0 ? (
              <Text
                style={{
                  fontSize: 12,
                  color: "#888888",
                  marginBottom: 18,
                }}
              >
                Belum ada akun lain yang tersimpan.
              </Text>
            ) : (
              accountHistory.map((email) => (
                <Pressable
                  key={email}
                  onPress={() => handleSelectAccount(email)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: "#EEEEEE",
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      backgroundColor: "#EEEEFF",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text>👤</Text>
                  </View>

                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "600",
                        color: "#171717",
                      }}
                    >
                      {email}
                    </Text>

                    <Text style={{ fontSize: 11, color: "#888888" }}>
                      Pernah digunakan
                    </Text>
                  </View>

                  <Text style={{ fontSize: 22, color: "#888888" }}>›</Text>
                </Pressable>
              ))
            )}

            {/* LOGOUT */}
            <Pressable
              onPress={handleLogout}
              disabled={authLoading}
              style={{
                backgroundColor: "#FFF1F0",
                borderWidth: 1,
                borderColor: "#FFD6D3",
                paddingVertical: 12,
                borderRadius: 10,
                alignItems: "center",
                marginTop: 18,
                opacity: authLoading ? 0.6 : 1,
              }}
            >
              {authLoading ? (
                <ActivityIndicator color="#DC2626" />
              ) : (
                <Text
                  style={{
                    color: "#DC2626",
                    fontSize: 14,
                    fontWeight: "bold",
                  }}
                >
                  Keluar dari Akun
                </Text>
              )}
            </Pressable>

            {logoutMessage !== "" && (
              <Text
                style={{
                  color: logoutMessage.startsWith("Gagal")
                    ? "#DC2626"
                    : "#666666",
                  fontSize: 12,
                  textAlign: "center",
                  marginTop: 12,
                }}
              >
                {logoutMessage}
              </Text>
            )}
          </View>
        </View>
      </Modal>

      {/* POP-UP PINDAH AKUN */}
      <Modal
        visible={selectedAccount !== ""}
        transparent
        animationType="fade"
        onRequestClose={closeSwitchModal}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.45)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <Pressable
            onPress={closeSwitchModal}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
            }}
          />

          <View
            style={{
              width: "100%",
              maxWidth: 400,
              backgroundColor: "#FFFFFF",
              borderRadius: 18,
              padding: 22,
              elevation: 10,
              shadowColor: "#000000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.2,
              shadowRadius: 10,
            }}
          >
            {/* JUDUL PINDAH AKUN */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <Text
                style={{
                  fontSize: 19,
                  fontWeight: "bold",
                  color: "#171717",
                }}
              >
                Pindah Akun
              </Text>

              <Pressable disabled={switchLoading} onPress={closeSwitchModal}>
                <Text style={{ fontSize: 23, color: "#777777" }}>×</Text>
              </Pressable>
            </View>

            <Text
              style={{
                fontSize: 13,
                color: "#777777",
                marginBottom: 8,
              }}
            >
              Masuk kembali menggunakan akun:
            </Text>

            <Text
              style={{
                fontSize: 14,
                fontWeight: "bold",
                color: "#171717",
                marginBottom: 16,
              }}
            >
              {selectedAccount}
            </Text>

            {/* INPUT PASSWORD */}
            <TextInput
              value={switchPassword}
              onChangeText={(value) => {
                setSwitchPassword(value);
                setSwitchMessage("");
              }}
              placeholder="Masukkan password"
              secureTextEntry
              editable={!switchLoading}
              autoCapitalize="none"
              style={{
                borderWidth: 1,
                borderColor: "#DDDDDD",
                borderRadius: 10,
                padding: 13,
                marginBottom: 12,
                color: "#171717",
              }}
            />

            {/* PESAN */}
            {switchMessage !== "" && (
              <Text
                style={{
                  color:
                    switchMessage.startsWith("Gagal") ||
                    switchMessage.startsWith("Terjadi")
                      ? "#DC2626"
                      : "#666666",
                  fontSize: 12,
                  marginBottom: 12,
                }}
              >
                {switchMessage}
              </Text>
            )}

            {/* TOMBOL MASUK */}
            <Pressable
              onPress={handleSwitchAccount}
              disabled={switchLoading}
              style={{
                backgroundColor: "#171717",
                paddingVertical: 13,
                borderRadius: 10,
                alignItems: "center",
                opacity: switchLoading ? 0.6 : 1,
              }}
            >
              {switchLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text
                  style={{
                    color: "#FFFFFF",
                    fontWeight: "bold",
                  }}
                >
                  Masuk
                </Text>
              )}
            </Pressable>

            {/* BATAL */}
            <Pressable
              onPress={closeSwitchModal}
              disabled={switchLoading}
              style={{
                paddingVertical: 12,
                alignItems: "center",
                marginTop: 5,
              }}
            >
              <Text style={{ color: "#777777" }}>Batal</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
