import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import BuyerBottomNav from "../components/BuyerBottomNav";
import { useAuth } from "../contexts/AuthContext";
import {
  getAccountHistory,
  saveAccountEmail,
} from "../services/accountHistory";
import { supabase } from "../services/supabase";

export default function Profile() {
  const router = useRouter();
  const { user, authLoading, signOut, signIn } = useAuth();

  const [message, setMessage] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(true);

  // RIWAYAT AKUN
  const [accountHistory, setAccountHistory] = useState<string[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [accountPassword, setAccountPassword] = useState("");
  const [accountMessage, setAccountMessage] = useState("");
  const [switchLoading, setSwitchLoading] = useState(false);

  // MEMUAT FOTO PROFIL DAN RIWAYAT AKUN
  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadProfilePhoto = async () => {
        if (!supabase || !user?.id) {
          if (active) {
            setAvatarUrl(null);
            setPhotoLoading(false);
          }
          return;
        }

        setPhotoLoading(true);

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
        } catch (error) {
          console.error("Gagal memuat foto profil:", error);
          if (active) setAvatarUrl(null);
        } finally {
          if (active) setPhotoLoading(false);
        }
      };

      const loadAccounts = async () => {
        const accounts = await getAccountHistory();

        if (active) {
          setAccountHistory(accounts);
        }
      };

      void loadProfilePhoto();
      void loadAccounts();

      return () => {
        active = false;
      };
    }, [user?.id]),
  );

  // PINDAH AKUN
  const handleSwitchAccount = async () => {
    if (!selectedAccount || !accountPassword.trim()) {
      setAccountMessage("Masukkan password terlebih dahulu.");
      return;
    }

    if (authLoading || switchLoading) return;

    setSwitchLoading(true);
    setAccountMessage("");

    try {
      const error = await signIn(selectedAccount, accountPassword);

      if (error) {
        setAccountMessage("Gagal masuk: " + error);
        return;
      }

      await saveAccountEmail(selectedAccount);

      setAccountPassword("");
      setSelectedAccount(null);

      const accounts = await getAccountHistory();
      setAccountHistory(accounts);

      router.replace("/");
    } catch (error) {
      setAccountMessage(
        error instanceof Error ? error.message : "Terjadi kesalahan.",
      );
    } finally {
      setSwitchLoading(false);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    if (authLoading) return;

    setMessage("Sedang keluar...");

    try {
      const error = await signOut();

      if (error) {
        setMessage("Gagal keluar: " + error);
        return;
      }

      router.replace("/auth");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#FBF7F8" }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 30 }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <Pressable onPress={() => router.back()} style={{ marginBottom: 25 }}>
          <Text style={{ fontSize: 15, color: "#AD7188" }}>← Kembali</Text>
        </Pressable>

        <Text
          style={{
            fontSize: 23,
            fontWeight: "bold",
            color: "#563F4B",
            marginBottom: 20,
          }}
        >
          Profil Akun
        </Text>

        {/* AKUN AKTIF DAN FOTO PROFIL */}
        <View
          style={{
            backgroundColor: "#FFFFFF",
            padding: 18,
            borderRadius: 18,
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#EBD5DE",
          }}
        >
          <View
            style={{
              width: 58,
              height: 58,
              borderRadius: 29,
              backgroundColor: "#FCEEF3",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {photoLoading ? (
              <ActivityIndicator color="#C66D8E" />
            ) : avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: 58, height: 58, borderRadius: 29 }}
                resizeMode="cover"
              />
            ) : (
              <Text style={{ fontSize: 27 }}>👤</Text>
            )}
          </View>

          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text
              style={{ fontSize: 15, fontWeight: "bold", color: "#563F4B" }}
            >
              Akun Saya
            </Text>

            <Text
              style={{
                fontSize: 12,
                color: "#947D88",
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

        {/* LOKASI PENGANTARAN */}
        <Pressable
          onPress={() => router.push("/location-access" as any)}
          style={{
            backgroundColor: "#FFFFFF",
            padding: 17,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EBD5DE",
            marginTop: 14,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 43,
              height: 43,
              borderRadius: 13,
              backgroundColor: "#FCEEF3",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 13,
            }}
          >
            <Text style={{ fontSize: 22 }}>📍</Text>
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{ fontSize: 14, fontWeight: "bold", color: "#563F4B" }}
            >
              Lokasi Pengantaran
            </Text>
            <Text style={{ fontSize: 11, color: "#947D88", marginTop: 4 }}>
              Akses lokasi perangkat
            </Text>
          </View>

          <Text style={{ fontSize: 22, color: "#AD7188" }}>›</Text>
        </Pressable>

        {/* FOTO PROFIL */}
        <Pressable
          onPress={() => router.push("/profile-photo" as any)}
          style={{
            backgroundColor: "#FFFFFF",
            padding: 17,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EBD5DE",
            marginTop: 11,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 43,
              height: 43,
              borderRadius: 13,
              backgroundColor: "#FCEEF3",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 13,
            }}
          >
            <Text style={{ fontSize: 22 }}>📷</Text>
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{ fontSize: 14, fontWeight: "bold", color: "#563F4B" }}
            >
              Foto Profil
            </Text>
            <Text style={{ fontSize: 11, color: "#947D88", marginTop: 4 }}>
              Lihat atau ubah foto profil
            </Text>
          </View>

          <Text style={{ fontSize: 22, color: "#AD7188" }}>›</Text>
        </Pressable>

        {/* RIWAYAT PESANAN */}
        <Pressable
          onPress={() => router.push("/order-history")}
          style={{
            backgroundColor: "#FFFFFF",
            padding: 17,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#EBD5DE",
            marginTop: 16,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 43,
              height: 43,
              borderRadius: 13,
              backgroundColor: "#FCEEF3",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 13,
            }}
          >
            <Text style={{ fontSize: 22 }}>🧾</Text>
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{ fontSize: 14, fontWeight: "bold", color: "#563F4B" }}
            >
              Riwayat Pesanan
            </Text>
            <Text style={{ fontSize: 11, color: "#947D88", marginTop: 4 }}>
              Lihat makanan yang pernah kamu pesan
            </Text>
          </View>

          <Text style={{ fontSize: 22, color: "#AD7188" }}>›</Text>
        </Pressable>

        {/* FITUR TAMBAHAN */}
        <View style={{ marginTop: 27 }}>
          <Text
            style={{
              fontSize: 17,
              fontWeight: "bold",
              color: "#563F4B",
              marginBottom: 5,
            }}
          >
            Fitur Tambahan
          </Text>

          <Text style={{ fontSize: 12, color: "#947D88", marginBottom: 13 }}>
            Fitur pendukung aplikasi TapEat
          </Text>

          {/* DOCUMENT PICKER */}
          <Pressable
            onPress={() => router.push("/document-acces" as any)}
            style={{
              backgroundColor: "#FFFFFF",
              padding: 16,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EBD5DE",
              flexDirection: "row",
              alignItems: "center",
              marginBottom: 11,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 13,
                backgroundColor: "#FCEEF3",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 13,
              }}
            >
              <Text style={{ fontSize: 22 }}>📄</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={{ fontSize: 14, fontWeight: "bold", color: "#563F4B" }}
              >
                Document Picker
              </Text>
              <Text style={{ fontSize: 11, color: "#947D88", marginTop: 4 }}>
                Pilih dan lihat informasi dokumen PDF
              </Text>
            </View>

            <Text style={{ fontSize: 22, color: "#AD7188" }}>›</Text>
          </Pressable>

          {/* NOTIFIKASI */}
          <Pressable
            onPress={() => router.push("/notifications" as any)}
            style={{
              backgroundColor: "#FFFFFF",
              padding: 16,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: "#EBD5DE",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 13,
                backgroundColor: "#FCEEF3",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 13,
              }}
            >
              <Text style={{ fontSize: 22 }}>🔔</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={{ fontSize: 14, fontWeight: "bold", color: "#563F4B" }}
              >
                Notifikasi TapEat
              </Text>
              <Text style={{ fontSize: 11, color: "#947D88", marginTop: 4 }}>
                Uji notifikasi langsung dan terjadwal
              </Text>
            </View>

            <Text style={{ fontSize: 22, color: "#AD7188" }}>›</Text>
          </Pressable>
        </View>

        {/* DAFTAR AKUN DAN PINDAH AKUN */}
        <Text
          style={{
            fontSize: 15,
            fontWeight: "bold",
            marginTop: 27,
            marginBottom: 12,
            color: "#563F4B",
          }}
        >
          Akun yang Pernah Digunakan
        </Text>

        <View
          style={{
            backgroundColor: "#FFFFFF",
            padding: 16,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: "#EBD5DE",
          }}
        >
          {accountHistory.length === 0 ? (
            <Text style={{ fontSize: 13, color: "#947D88", lineHeight: 20 }}>
              Belum ada akun yang tersimpan. Akun akan muncul setelah berhasil
              login.
            </Text>
          ) : (
            accountHistory.map((account) => (
              <Pressable
                key={account}
                onPress={() => {
                  console.log("AKUN DIPILIH:", account);

                  setSelectedAccount((current) =>
                    current === account ? null : account,
                  );

                  setAccountPassword("");
                  setAccountMessage("");
                }}
                style={{
                  padding: 13,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor:
                    selectedAccount === account ? "#C66D8E" : "#EBD5DE",
                  backgroundColor:
                    selectedAccount === account ? "#FCEEF3" : "#FFFFFF",
                  marginBottom: 9,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text style={{ fontSize: 21, marginRight: 10 }}>👤</Text>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "bold",
                        color: "#563F4B",
                      }}
                    >
                      {account}
                    </Text>

                    <Text
                      style={{
                        fontSize: 11,
                        color: "#947D88",
                        marginTop: 3,
                      }}
                    >
                      {user?.email?.toLowerCase() === account.toLowerCase()
                        ? "Akun sedang digunakan"
                        : "Ketuk untuk masuk"}
                    </Text>
                  </View>

                  <Text style={{ color: "#AD7188", fontSize: 20 }}>
                    {selectedAccount === account ? "⌄" : "›"}
                  </Text>
                </View>

                {selectedAccount === account && (
                  <View style={{ marginTop: 14 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        color: "#563F4B",
                        marginBottom: 7,
                        fontWeight: "600",
                      }}
                    >
                      Masukkan password akun
                    </Text>

                    <TextInput
                      value={accountPassword}
                      onChangeText={(value) => {
                        setAccountPassword(value);
                        setAccountMessage("");
                      }}
                      placeholder="Password akun"
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={{
                        borderWidth: 1,
                        borderColor: "#EBD5DE",
                        borderRadius: 10,
                        padding: 12,
                        color: "#563F4B",
                        backgroundColor: "#FFFFFF",
                      }}
                    />

                    <Pressable
                      onPress={handleSwitchAccount}
                      disabled={switchLoading || authLoading}
                      style={{
                        backgroundColor: "#C66D8E",
                        padding: 13,
                        borderRadius: 10,
                        alignItems: "center",
                        marginTop: 10,
                        opacity: switchLoading || authLoading ? 0.6 : 1,
                      }}
                    >
                      {switchLoading ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={{ color: "#FFFFFF", fontWeight: "bold" }}>
                          Masuk ke Akun Ini
                        </Text>
                      )}
                    </Pressable>
                  </View>
                )}
              </Pressable>
            ))
          )}

          {accountMessage !== "" && (
            <Text
              style={{
                color: accountMessage.startsWith("Gagal")
                  ? "#DC2626"
                  : "#16A34A",
                fontSize: 12,
                marginTop: 8,
              }}
            >
              {accountMessage}
            </Text>
          )}
        </View>

        {/* LOGOUT */}
        <Pressable
          onPress={handleLogout}
          disabled={authLoading}
          style={{
            backgroundColor: "#FFF1F0",
            padding: 15,
            borderRadius: 14,
            alignItems: "center",
            marginTop: 25,
            borderWidth: 1,
            borderColor: "#FFD6D3",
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

        {message !== "" && (
          <Text
            style={{
              marginTop: 12,
              textAlign: "center",
              color: "#666",
              fontSize: 12,
            }}
          >
            {message}
          </Text>
        )}
      </ScrollView>

      {/* NAVIGASI BAWAH */}
      <BuyerBottomNav />
    </View>
  );
}
