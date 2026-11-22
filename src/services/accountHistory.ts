import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const STORAGE_KEY = "tapeat_account_history";
const MAX_ACCOUNTS = 10;

// Mengambil daftar email yang pernah login
export async function getAccountHistory(): Promise<string[]> {
  try {
    const stored =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(STORAGE_KEY)
        : await SecureStore.getItemAsync(STORAGE_KEY);

    if (!stored) return [];

    const accounts: unknown = JSON.parse(stored);

    if (!Array.isArray(accounts)) return [];

    return accounts.filter(
      (email): email is string => typeof email === "string",
    );
  } catch (error) {
    console.error("Gagal mengambil riwayat akun:", error);
    return [];
  }
}

// Menyimpan email setelah berhasil login
export async function saveAccountEmail(email: string): Promise<void> {
  try {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) return;

    const accounts = await getAccountHistory();

    // Hapus email yang sama agar tidak duplikat
    const updatedAccounts = [
      normalizedEmail,
      ...accounts.filter(
        (account) => account.toLowerCase() !== normalizedEmail,
      ),
    ].slice(0, MAX_ACCOUNTS);

    const value = JSON.stringify(updatedAccounts);

    if (Platform.OS === "web") {
      globalThis.localStorage?.setItem(STORAGE_KEY, value);
    } else {
      await SecureStore.setItemAsync(STORAGE_KEY, value);
    }
  } catch (error) {
    console.error("Gagal menyimpan riwayat akun:", error);
  }
}
