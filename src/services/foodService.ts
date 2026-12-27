
import type { ApiResponse, Food } from "../types/food";
import { delay } from "../utils/delay";
import { supabase } from "./supabase";

// ==========================================
// 1. DATA MENU LOKAL (FALLBACK UNTUK DEMO)
// ==========================================

const MOCK_FOODS: Food[] = [
  {
    id: 1,
    name: "Mie Ayam",
    description: "Mie kenyal dengan ayam berbumbu dan kuah gurih.",
    price: 12000,
    category: "Makanan",
    emoji: "🍜",
  },
  {
    id: 2,
    name: "Nasi Goreng",
    description: "Nasi goreng spesial dengan telur dan bumbu pilihan.",
    price: 15000,
    category: "Makanan",
    emoji: "🍳",
  },
  {
    id: 3,
    name: "Ayam Geprek",
    description: "Ayam crispy dengan sambal geprek yang pedas.",
    price: 18000,
    category: "Makanan",
    emoji: "🍗",
  },
  {
    id: 4,
    name: "Es Teh",
    description: "Minuman teh manis dingin yang menyegarkan.",
    price: 5000,
    category: "Minuman",
    emoji: "🧋",
  },
];

// ==========================================
// 2. CUSTOM ASYNC FUNCTION
// Promise, resolve(), dan reject()
// ==========================================

export function fetchMenuLocal(
  isSuccess: boolean = true,
): Promise<ApiResponse<Food[]>> {
  return new Promise((resolve, reject) => {
    delay(1000).then(() => {
      if (isSuccess) {
        resolve({
          success: true,
          data: MOCK_FOODS,
          message: "Menu berhasil dimuat",
        });
      } else {
        reject(new Error("Gagal mengambil data menu lokal"));
      }
    });
  });
}

// ==========================================
// 3. CHECK SUPABASE SERVER STATUS
// ==========================================

export async function checkServerStatus(): Promise<{ status: string }> {
  if (!supabase) {
    throw new Error("Supabase belum dikonfigurasi");
  }

  const { error } = await supabase
    .from("tapeat_menu_items")
    .select("id")
    .limit(1);

  if (error) {
    throw new Error("Gagal terhubung ke Supabase: " + error.message);
  }

  return {
    status: "Supabase connected",
  };
}

// ==========================================
// 4. INTERFACE DATA DUMMYJSON
// ==========================================

interface DummyProduct {
  id: number;
  title: string;
  description: string;
  price: number;
  category: string;
  discountPercentage?: number;
}

interface DummyProductsResponse {
  products: DummyProduct[];
  total: number;
  skip: number;
  limit: number;
}

// ==========================================
// 5. CHECK EXTERNAL API STATUS
// async/await dan fetch()
// ==========================================

export async function checkExternalApiStatus(): Promise<{
  status: string;
}> {
  const response = await fetchWithTimeout("https://dummyjson.com/test");

  if (!response.ok) {
    throw new Error("Gagal terhubung ke External API");
  }

  return {
    status: "External API connected",
  };
}

// ==========================================
// 6. MENGAMBIL DATA DARI EXTERNAL API
// DummyJSON - Groceries
// Tetap dipertahankan untuk kebutuhan
// pengujian External API.
// ID dari API ini bukan ID menu Supabase.
// ==========================================

export async function fetchMenuFromExternalAPI(): Promise<ApiResponse<Food[]>> {
  const response = await fetchWithTimeout(
    "https://dummyjson.com/products/category/groceries?limit=30",
  );

  if (!response.ok) {
    throw new Error(
      `Gagal mengambil data External API. Status: ${response.status}`,
    );
  }

  const result: DummyProductsResponse = await response.json();

  if (!result.products || result.products.length === 0) {
    throw new Error("External API tidak mengembalikan data produk");
  }

  const drinkKeywords = [
    "drink",
    "juice",
    "milk",
    "coffee",
    "tea",
    "water",
    "soda",
    "cola",
    "beverage",
  ];

  const foods: Food[] = result.products.map((product) => {
    const productName = product.title.toLowerCase();

    const isDrink = drinkKeywords.some((keyword) =>
      productName.includes(keyword),
    );

    const originalPrice = Math.round(product.price * 16000);
    const discountPercent = Math.round(
      product.discountPercentage ?? 0,
    );

    const hasDiscount =
      discountPercent > 0 && discountPercent < 100;

    const finalPrice = hasDiscount
      ? Math.round(originalPrice * (1 - discountPercent / 100))
      : originalPrice;

    return {
      id: product.id,
      name: product.title,
      description: product.description,
      price: finalPrice,
      originalPrice: hasDiscount ? originalPrice : undefined,
      discountPercent: hasDiscount ? discountPercent : undefined,
      category: isDrink ? "Minuman" : "Makanan",
      emoji: isDrink ? "🥤" : "🍱",
    };
  });

  return {
    success: true,
    data: foods,
    message: "Data berhasil diambil dari External API",
  };
}

// ==========================================
// 7. MENGAMBIL MENU UTAMA
// SUMBER UTAMA: SUPABASE
//
// Penting:
// Menu checkout harus menggunakan ID asli
// dari tabel tapeat_menu_items.
// Jangan gunakan ID DummyJSON atau lokal
// untuk membuat transaksi pembayaran.
// ==========================================

export async function fetchMenuFromAPI(): Promise<ApiResponse<Food[]>> {
  if (!supabase) {
    throw new Error("Konfigurasi Supabase belum tersedia.");
  }

  const { data, error } = await supabase
    .from("tapeat_menu_items")
    .select("id, name, description, price, category, emoji")
    .eq("is_available", true)
    .order("id", { ascending: true });

  if (error) {
    console.error("Gagal mengambil menu Supabase:", error);

    throw new Error(
      "Gagal mengambil menu dari Supabase: " + error.message,
    );
  }

  if (!data || data.length === 0) {
    throw new Error("Belum ada menu tersedia di Supabase.");
  }

  const foods: Food[] = data.map((item) => {
    const menuId = Number(item.id);
    const menuPrice = Number(item.price);

    // ID harus sesuai dengan ID numerik di database.
    if (!Number.isSafeInteger(menuId) || menuId < 1) {
      throw new Error(
        `ID menu ${item.name ?? "tanpa nama"} tidak valid di database.`,
      );
    }

    if (!Number.isSafeInteger(menuPrice) || menuPrice < 1) {
      throw new Error(
        `Harga menu ${item.name ?? "tanpa nama"} tidak valid di database.`,
      );
    }

    return {
      id: menuId,
      name: item.name,
      description: item.description ?? "",
      price: menuPrice,
      category: item.category ?? "Makanan",
      emoji: item.emoji ?? "🍽️",
    };
  });

  console.log("Sumber menu: Supabase");
  console.log("Jumlah menu dari database:", foods.length);

  return {
    success: true,
    data: foods,
    message: "Menu berhasil diambil dari Supabase",
  };
}

// ==========================================
// 8. FETCH DENGAN TIMEOUT
// ==========================================

async function fetchWithTimeout(
  url: string,
  timeoutMs: number = 10000,
): Promise<Response> {
  const controller = new AbortController();

  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
