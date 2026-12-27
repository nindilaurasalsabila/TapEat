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

import BuyerBottomNav from "../components/BuyerBottomNav";
import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import { useMenuSearch } from "../hooks/useMenuSearch";
import {
  getAccountHistory,
  saveAccountEmail,
} from "../services/accountHistory";
import { fetchMenuFromAPI } from "../services/foodService";
import { supabase } from "../services/supabase";
import { styles } from "../styles/styles";
import type { Food } from "../types/food";

// PALET WARNA SAMA DENGAN ADMIN
const COLORS = {
  background: "#FBF7F8",
  surface: "#FFFFFF",
  primary: "#C9829E",
  primaryDark: "#AD7188",
  primaryLight: "#F5E7ED",
  border: "#EBD5DE",
  text: "#563F4B",
  muted: "#947D88",
  success: "#6E9B83",
  successLight: "#EAF3ED",
  warning: "#C29458",
  warningLight: "#F8F0E5",
  danger: "#C56F78",
  dangerLight: "#F8EDEF",
};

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

  // PENCARIAN RXJS
  const { searchQuery, handleSearch } = useMenuSearch();

  const [foods, setFoods] = useState<Food[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // PROFIL
  const [profileVisible, setProfileVisible] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState("");

  // RIWAYAT AKUN
  const [accountHistory, setAccountHistory] = useState<string[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // PINDAH AKUN
  const [selectedAccount, setSelectedAccount] = useState("");
  const [switchPassword, setSwitchPassword] = useState("");
  const [switchMessage, setSwitchMessage] = useState("");
  const [switchLoading, setSwitchLoading] = useState(false);

  // FOTO PROFIL
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // MEMUAT FOTO PROFIL DARI SUPABASE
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

  // MENGAMBIL MENU DARI API
  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(null);

    fetchMenuFromAPI()
      .then((response) => {
        if (active) setFoods(response.data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat mengambil menu",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // MEMUAT RIWAYAT AKUN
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
        if (active) setHistoryLoading(false);
      }
    };

    void loadAccountHistory();

    return () => {
      active = false;
    };
  }, [profileVisible, user?.email]);

  // FILTER KATEGORI DAN PENCARIAN
  const filteredFoods = foods.filter((food) => {
    const matchesCategory =
      selectedCategory === "Semua" || food.category === selectedCategory;

    const keyword = searchQuery.trim().toLowerCase();

    const matchesSearch =
      food.name.toLowerCase().includes(keyword) ||
      food.description.toLowerCase().includes(keyword) ||
      food.category.toLowerCase().includes(keyword);

    return matchesCategory && matchesSearch;
  });

  // MENU FAVORIT: MENAMPILKAN MAKSIMAL 5 MENU
  const favoriteFoods = foods.slice(0, 5);

  // MENU YANG MEMILIKI DISKON
  const discountedFoods = foods.filter(
    (food) =>
      (food.discountPercent ?? 0) > 0 && (food.originalPrice ?? 0) > food.price,
  );

  // MEMBUKA DETAIL MENU
  const openFoodDetail = (food: Food) => {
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
    });
  };

  // MEMILIH AKUN
  const handleSelectAccount = (email: string) => {
    setSelectedAccount(email);
    setSwitchPassword("");
    setSwitchMessage("");
  };

  // PINDAH AKUN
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

  // LOGOUT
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

  // MENUTUP MODAL PINDAH AKUN
  const closeSwitchModal = () => {
    if (switchLoading) return;

    setSelectedAccount("");
    setSwitchPassword("");
    setSwitchMessage("");
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        style={[styles.container, { backgroundColor: COLORS.background }]}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={[styles.header, { backgroundColor: COLORS.background }]}>
          <View>
            <Text style={[styles.logo, { color: COLORS.primaryDark }]}>
              TapEat
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: COLORS.muted,
                marginTop: 3,
              }}
            >
              Kantin Teknik UMM
            </Text>
          </View>

          <Pressable
            style={[
              styles.logoIcon,
              {
                overflow: "hidden",
                backgroundColor: COLORS.primaryLight,
                borderColor: COLORS.border,
                borderWidth: 1,
              },
            ]}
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
        <View
          style={[
            styles.welcomeCard,
            {
              backgroundColor: COLORS.primaryDark,
              borderColor: COLORS.primaryDark,
            },
          ]}
        >
          <Text style={[styles.welcomeSmall, { color: "#F8E9EF" }]}>
            Selamat datang di TapEat 👋
          </Text>

          <Text style={[styles.welcomeTitle, { color: "#FFFFFF" }]}>
            Makan enak,{"\n"}tanpa antre lama.
          </Text>

          <Text style={[styles.welcomeDescription, { color: "#F8E9EF" }]}>
            Temukan makanan dan minuman favoritmu di kantin dengan cara yang
            lebih mudah.
          </Text>
        </View>

        {selectedTable === null ? (
          /* BELUM MEMILIH MEJA */
          <View
            style={{
              backgroundColor: COLORS.surface,
              borderWidth: 1,
              borderColor: COLORS.border,
              borderRadius: 18,
              padding: 22,
              marginTop: 20,
              marginBottom: 20,
              alignItems: "center",
              elevation: 2,
              shadowColor: COLORS.primaryDark,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.06,
              shadowRadius: 10,
            }}
          >
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 20,
                backgroundColor: COLORS.primaryLight,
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
                fontWeight: "800",
                color: COLORS.text,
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
                color: COLORS.muted,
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
                backgroundColor: COLORS.primaryDark,
                padding: 15,
                borderRadius: 12,
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: "#FFFFFF",
                  fontWeight: "700",
                  fontSize: 14,
                }}
              >
                Scan QR Meja
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* MEJA TERPILIH */}
            <View
              style={{
                backgroundColor: COLORS.primaryLight,
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 16,
                padding: 17,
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
                    fontSize: 10,
                    color: COLORS.primaryDark,
                    fontWeight: "700",
                    marginBottom: 4,
                    letterSpacing: 0.7,
                  }}
                >
                  MEJA TERPILIH
                </Text>
                <Text
                  style={{
                    fontSize: 19,
                    color: COLORS.text,
                    fontWeight: "800",
                  }}
                >
                  Meja {selectedTable.padStart(2, "0")}
                </Text>
              </View>

              <Pressable
                onPress={() => router.push("/scan-table" as any)}
                style={{
                  backgroundColor: COLORS.surface,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  borderRadius: 11,
                  paddingVertical: 11,
                  paddingHorizontal: 15,
                }}
              >
                <Text
                  style={{
                    color: COLORS.primaryDark,
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  Ganti Meja
                </Text>
              </Pressable>
            </View>

            {/* KERANJANG */}
            <Pressable
              onPress={() => router.push("/cart" as any)}
              style={{
                backgroundColor: COLORS.surface,
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 16,
                padding: 17,
                marginBottom: 22,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                elevation: 2,
                shadowColor: COLORS.primaryDark,
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.05,
                shadowRadius: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "700",
                    color: COLORS.text,
                  }}
                >
                  🛒 Keranjang Belanja ({itemCount})
                </Text>

                <Text
                  style={{
                    fontSize: 12,
                    color: COLORS.muted,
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
                  fontSize: 13,
                  fontWeight: "800",
                  color: COLORS.primaryDark,
                }}
              >
                {formatPrice(total)} →
              </Text>
            </Pressable>

            {/* MENU FAVORIT */}
            {!loading && !error && favoriteFoods.length > 0 && (
              <View style={{ marginBottom: 24 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <View>
                    <Text style={[styles.sectionTitle, { color: COLORS.text }]}>
                      Menu Favorit
                    </Text>
                    <Text
                      style={[styles.sectionSubtitle, { color: COLORS.muted }]}
                    >
                      Pilihan menu untuk kamu
                    </Text>
                  </View>
                  <Text style={{ fontSize: 20 }}>♡</Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingRight: 8 }}
                >
                  {favoriteFoods.map((food) => (
                    <Pressable
                      key={`favorite-${food.id}`}
                      onPress={() => openFoodDetail(food)}
                      style={{
                        width: 155,
                        backgroundColor: COLORS.surface,
                        borderWidth: 1,
                        borderColor: COLORS.border,
                        borderRadius: 16,
                        padding: 13,
                        marginRight: 12,
                        elevation: 2,
                        shadowColor: COLORS.primaryDark,
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: 0.05,
                        shadowRadius: 7,
                      }}
                    >
                      <View
                        style={{
                          height: 85,
                          borderRadius: 12,
                          backgroundColor: COLORS.primaryLight,
                          justifyContent: "center",
                          alignItems: "center",
                          marginBottom: 10,
                        }}
                      >
                        <Text style={{ fontSize: 43 }}>{food.emoji}</Text>
                      </View>

                      <Text
                        style={{
                          fontSize: 10,
                          color: COLORS.primaryDark,
                          fontWeight: "700",
                          marginBottom: 4,
                        }}
                      >
                        {food.category}
                      </Text>

                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 13,
                          color: COLORS.text,
                          fontWeight: "700",
                          marginBottom: 7,
                        }}
                      >
                        {food.name}
                      </Text>

                      <Text
                        style={{
                          fontSize: 12,
                          color: COLORS.primaryDark,
                          fontWeight: "800",
                        }}
                      >
                        {formatPrice(food.price)}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* PROMO DAN DISKON */}
            {!loading && !error && discountedFoods.length > 0 && (
              <View style={{ marginBottom: 25 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <View>
                    <Text style={[styles.sectionTitle, { color: COLORS.text }]}>
                      Promo & Diskon
                    </Text>
                    <Text
                      style={[styles.sectionSubtitle, { color: COLORS.muted }]}
                    >
                      Menu hemat dengan harga spesial
                    </Text>
                  </View>
                  <Text style={{ fontSize: 21 }}>◇</Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingRight: 8 }}
                >
                  {discountedFoods.map((food) => (
                    <Pressable
                      key={`promo-${food.id}`}
                      onPress={() => openFoodDetail(food)}
                      style={{
                        width: 175,
                        backgroundColor: COLORS.surface,
                        borderWidth: 1,
                        borderColor: COLORS.border,
                        borderRadius: 16,
                        padding: 13,
                        marginRight: 12,
                        elevation: 2,
                        shadowColor: COLORS.primaryDark,
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: 0.05,
                        shadowRadius: 7,
                      }}
                    >
                      <View
                        style={{
                          position: "absolute",
                          top: 10,
                          right: 10,
                          zIndex: 1,
                          backgroundColor: COLORS.primaryDark,
                          paddingHorizontal: 9,
                          paddingVertical: 5,
                          borderRadius: 8,
                        }}
                      >
                        <Text
                          style={{
                            color: "#FFFFFF",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                        >
                          -{food.discountPercent}%
                        </Text>
                      </View>

                      <View
                        style={{
                          height: 85,
                          borderRadius: 12,
                          backgroundColor: COLORS.primaryLight,
                          justifyContent: "center",
                          alignItems: "center",
                          marginBottom: 10,
                        }}
                      >
                        <Text style={{ fontSize: 43 }}>{food.emoji}</Text>
                      </View>

                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 13,
                          color: COLORS.text,
                          fontWeight: "700",
                          marginBottom: 8,
                        }}
                      >
                        {food.name}
                      </Text>

                      <Text
                        style={{
                          fontSize: 11,
                          color: COLORS.muted,
                          textDecorationLine: "line-through",
                          marginBottom: 3,
                        }}
                      >
                        {formatPrice(food.originalPrice ?? food.price)}
                      </Text>

                      <Text
                        style={{
                          fontSize: 13,
                          color: COLORS.primaryDark,
                          fontWeight: "800",
                        }}
                      >
                        {formatPrice(food.price)}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* PENCARIAN MENU DENGAN RXJS */}
            <View
              style={{
                marginBottom: 18,
                backgroundColor: COLORS.surface,
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 13,
                paddingHorizontal: 14,
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 17, marginRight: 9 }}>⌕</Text>
              <TextInput
                placeholder="Cari makanan atau minuman..."
                placeholderTextColor={COLORS.muted}
                value={searchQuery}
                onChangeText={handleSearch}
                autoCapitalize="none"
                style={{
                  flex: 1,
                  color: COLORS.text,
                  paddingVertical: 13,
                  fontSize: 13,
                }}
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => handleSearch("")}>
                  <Text style={{ color: COLORS.muted, fontSize: 18 }}>×</Text>
                </Pressable>
              )}
            </View>

            {/* FILTER KATEGORI */}
            <View
              style={{
                flexDirection: "row",
                marginBottom: 20,
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              {["Semua", "Makanan", "Minuman"].map((cat) => {
                const selected = selectedCategory === cat;

                return (
                  <Pressable
                    key={cat}
                    style={[
                      styles.menuBadge,
                      {
                        backgroundColor: selected
                          ? COLORS.primaryDark
                          : COLORS.surface,
                        borderColor: selected
                          ? COLORS.primaryDark
                          : COLORS.border,
                        borderWidth: 1,
                      },
                    ]}
                    onPress={() => setSelectedCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.menuBadgeText,
                        {
                          color: selected ? "#FFFFFF" : COLORS.muted,
                          fontWeight: selected ? "700" : "600",
                        },
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* HEADER MENU */}
            <View style={styles.menuHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: COLORS.text }]}>
                  Menu Pilihan
                </Text>
                <Text style={[styles.sectionSubtitle, { color: COLORS.muted }]}>
                  {searchQuery.trim()
                    ? `Hasil pencarian: "${searchQuery}"`
                    : `Menampilkan kategori: ${selectedCategory}`}
                </Text>
              </View>

              <View
                style={[
                  styles.menuBadge,
                  {
                    backgroundColor: COLORS.primaryLight,
                    borderColor: COLORS.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.menuBadgeText,
                    {
                      color: COLORS.primaryDark,
                      fontWeight: "700",
                    },
                  ]}
                >
                  {filteredFoods.length} Menu
                </Text>
              </View>
            </View>

            {/* LOADING */}
            {loading && (
              <View style={{ alignItems: "center", marginVertical: 25 }}>
                <ActivityIndicator color={COLORS.primaryDark} size="large" />
                <Text
                  style={{
                    textAlign: "center",
                    color: COLORS.muted,
                    marginTop: 10,
                    fontSize: 12,
                  }}
                >
                  Sedang memuat menu...
                </Text>
              </View>
            )}

            {/* ERROR */}
            {!loading && error && (
              <Text
                style={{
                  color: COLORS.danger,
                  textAlign: "center",
                  marginVertical: 20,
                }}
              >
                {error}
              </Text>
            )}

            {/* MENU KOSONG */}
            {!loading && !error && filteredFoods.length === 0 && (
              <Text
                style={{
                  textAlign: "center",
                  marginVertical: 20,
                  color: COLORS.muted,
                }}
              >
                {searchQuery.trim()
                  ? `Menu "${searchQuery}" tidak ditemukan.`
                  : "Tidak ada menu pada kategori ini."}
              </Text>
            )}

            {/* BENTO GRID MENU */}
            {!loading && !error && filteredFoods.length > 0 && (
              <View style={styles.foodGrid}>
                {filteredFoods.map((food, index) => {
                  const isWide = index === 0;

                  return (
                    <View
                      key={food.id}
                      style={[
                        styles.foodCard,
                        isWide && styles.foodCardWide,
                        {
                          backgroundColor: COLORS.surface,
                          borderColor: COLORS.border,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.foodIcon,
                          isWide && styles.foodIconWide,
                          { backgroundColor: COLORS.primaryLight },
                        ]}
                      >
                        <Text style={styles.foodEmoji}>{food.emoji}</Text>
                      </View>

                      <View
                        style={[
                          styles.foodContent,
                          isWide && styles.foodContentWide,
                        ]}
                      >
                        <Text
                          style={[
                            styles.category,
                            { color: COLORS.primaryDark },
                          ]}
                        >
                          {food.category}
                        </Text>

                        <Text style={[styles.foodName, { color: COLORS.text }]}>
                          {food.name}
                        </Text>

                        <Text
                          style={[
                            styles.foodDescription,
                            { color: COLORS.muted },
                          ]}
                        >
                          {food.description}
                        </Text>

                        <View style={styles.foodBottom}>
                          <View>
                            {food.originalPrice &&
                              food.originalPrice > food.price && (
                                <Text
                                  style={{
                                    fontSize: 10,
                                    color: COLORS.muted,
                                    textDecorationLine: "line-through",
                                    marginBottom: 2,
                                  }}
                                >
                                  {formatPrice(food.originalPrice)}
                                </Text>
                              )}

                            <Text
                              style={[
                                styles.price,
                                { color: COLORS.primaryDark },
                              ]}
                            >
                              {formatPrice(food.price)}
                            </Text>
                          </View>

                          <Pressable
                            style={[
                              styles.button,
                              { backgroundColor: COLORS.primaryDark },
                            ]}
                            onPress={() => openFoodDetail(food)}
                          >
                            <Text
                              style={[styles.buttonText, { color: "#FFFFFF" }]}
                            >
                              Pesan
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}

        {/* FOOTER */}
        <View
          style={[
            styles.footer,
            {
              backgroundColor: COLORS.background,
              borderTopColor: COLORS.border,
            },
          ]}
        >
          <Text style={[styles.footerTitle, { color: COLORS.primaryDark }]}>
            TapEat
          </Text>
          <Text style={[styles.footerText, { color: COLORS.muted }]}>
            Pesan langsung dari meja kantin
          </Text>
          <Text style={[styles.footerCopyright, { color: COLORS.muted }]}>
            © 2026 TapEat • Kantin Teknik UMM
          </Text>
        </View>
      </ScrollView>

      {/* MODAL PROFIL */}
      <Modal
        visible={profileVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProfileVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(40,20,30,0.45)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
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

          <View
            style={{
              width: "100%",
              maxWidth: 400,
              backgroundColor: COLORS.surface,
              borderRadius: 20,
              padding: 22,
              borderWidth: 1,
              borderColor: COLORS.border,
              elevation: 10,
              shadowColor: COLORS.primaryDark,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.15,
              shadowRadius: 12,
            }}
          >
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
                  fontWeight: "800",
                  color: COLORS.text,
                }}
              >
                Profil Akun
              </Text>

              <Pressable onPress={() => setProfileVisible(false)}>
                <Text style={{ fontSize: 23, color: COLORS.muted }}>×</Text>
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
                  backgroundColor: COLORS.primaryLight,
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
                    fontWeight: "700",
                    color: COLORS.text,
                  }}
                >
                  Akun Saya
                </Text>

                <Text
                  style={{
                    fontSize: 12,
                    color: COLORS.muted,
                    marginTop: 4,
                  }}
                >
                  {user?.email ?? "Email tidak tersedia"}
                </Text>

                <Text
                  style={{
                    fontSize: 11,
                    color: COLORS.success,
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
                backgroundColor: COLORS.border,
                marginVertical: 20,
              }}
            />

            {/* RIWAYAT AKUN */}
            <Text
              style={{
                fontSize: 14,
                fontWeight: "700",
                color: COLORS.text,
                marginBottom: 12,
              }}
            >
              Akun yang Pernah Digunakan
            </Text>

            {historyLoading ? (
              <ActivityIndicator color={COLORS.primaryDark} />
            ) : accountHistory.length === 0 ? (
              <Text
                style={{
                  fontSize: 12,
                  color: COLORS.muted,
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
                    borderBottomColor: COLORS.border,
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      backgroundColor: COLORS.primaryLight,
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
                        color: COLORS.text,
                      }}
                    >
                      {email}
                    </Text>

                    <Text style={{ fontSize: 11, color: COLORS.muted }}>
                      Pernah digunakan
                    </Text>
                  </View>

                  <Text style={{ fontSize: 22, color: COLORS.muted }}>›</Text>
                </Pressable>
              ))
            )}

            {/* LOGOUT */}
            <Pressable
              onPress={handleLogout}
              disabled={authLoading}
              style={{
                backgroundColor: COLORS.dangerLight,
                borderWidth: 1,
                borderColor: "#EBD1D5",
                paddingVertical: 12,
                borderRadius: 12,
                alignItems: "center",
                marginTop: 18,
                opacity: authLoading ? 0.6 : 1,
              }}
            >
              {authLoading ? (
                <ActivityIndicator color={COLORS.danger} />
              ) : (
                <Text
                  style={{
                    color: COLORS.danger,
                    fontSize: 14,
                    fontWeight: "700",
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
                    ? COLORS.danger
                    : COLORS.muted,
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

      {/* MODAL PINDAH AKUN */}
      <Modal
        visible={selectedAccount !== ""}
        transparent
        animationType="fade"
        onRequestClose={closeSwitchModal}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(40,20,30,0.45)",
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
              backgroundColor: COLORS.surface,
              borderRadius: 20,
              padding: 22,
              borderWidth: 1,
              borderColor: COLORS.border,
              elevation: 10,
              shadowColor: COLORS.primaryDark,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.15,
              shadowRadius: 12,
            }}
          >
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
                  fontWeight: "800",
                  color: COLORS.text,
                }}
              >
                Pindah Akun
              </Text>

              <Pressable disabled={switchLoading} onPress={closeSwitchModal}>
                <Text style={{ fontSize: 23, color: COLORS.muted }}>×</Text>
              </Pressable>
            </View>

            <Text
              style={{
                fontSize: 13,
                color: COLORS.muted,
                marginBottom: 8,
              }}
            >
              Masuk kembali menggunakan akun:
            </Text>

            <Text
              style={{
                fontSize: 14,
                fontWeight: "700",
                color: COLORS.text,
                marginBottom: 16,
              }}
            >
              {selectedAccount}
            </Text>

            {/* PASSWORD */}
            <TextInput
              value={switchPassword}
              onChangeText={(value) => {
                setSwitchPassword(value);
                setSwitchMessage("");
              }}
              placeholder="Masukkan password"
              placeholderTextColor={COLORS.muted}
              secureTextEntry
              editable={!switchLoading}
              autoCapitalize="none"
              style={{
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 12,
                padding: 13,
                marginBottom: 12,
                color: COLORS.text,
                backgroundColor: COLORS.background,
              }}
            />

            {/* PESAN */}
            {switchMessage !== "" && (
              <Text
                style={{
                  color:
                    switchMessage.startsWith("Gagal") ||
                    switchMessage.startsWith("Terjadi")
                      ? COLORS.danger
                      : COLORS.muted,
                  fontSize: 12,
                  marginBottom: 12,
                }}
              >
                {switchMessage}
              </Text>
            )}

            {/* MASUK */}
            <Pressable
              onPress={handleSwitchAccount}
              disabled={switchLoading}
              style={{
                backgroundColor: COLORS.primaryDark,
                paddingVertical: 13,
                borderRadius: 12,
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
                    fontWeight: "700",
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
              <Text style={{ color: COLORS.muted }}>Batal</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <BuyerBottomNav />
    </View>
  );
}
