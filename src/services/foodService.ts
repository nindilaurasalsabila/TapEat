
import type { ApiResponse, Food } from "../types/food";
import { delay } from "../utils/delay";

// ==========================================
// 1. DATA MENU LOKAL (FALLBACK)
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
  isSuccess: boolean = true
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
        reject(new Error("Gagal mengambil data menu dari server"));
      }
    });
  });
}

// ==========================================
// 3. PRE-BUILT ASYNC FUNCTION
// async/await dan fetch()
// ==========================================

export async function checkServerStatus(): Promise<{ status: string }> {
  const response = await fetch("https://dummyjson.com/test");

  if (!response.ok) {
    throw new Error("Gagal terhubung ke API dummy");
  }

  return await response.json();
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
}

interface DummyProductsResponse {
  products: DummyProduct[];
}

// ==========================================
// 5. MENGAMBIL MENU DARI EXTERNAL API
// ==========================================

export async function fetchMenuFromAPI(): Promise<ApiResponse<Food[]>> {
  try {
    // Mengambil produk groceries dari DummyJSON
    const response = await fetchWithTimeout(
      "https://dummyjson.com/products/category/groceries?limit=30"
    );

    if (!response.ok) {
      throw new Error("Gagal mengambil menu dari External API");
    }

    const result: DummyProductsResponse = await response.json();

    // Kata kunci untuk mendeteksi minuman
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

    // Mengubah data API menjadi format Food
    const foods: Food[] = result.products.map((product) => {
      const productName = product.title.toLowerCase();

      const isDrink = drinkKeywords.some((keyword) =>
        productName.includes(keyword)
      );

      return {
        id: product.id,
        name: product.title,
        description: product.description,
        price: Math.round(product.price * 16000),
        category: isDrink ? "Minuman" : "Makanan",
        emoji: isDrink ? "🥤" : "🍱",
      };
    });

    return {
      success: true,
      data: foods,
      message: "Menu berhasil diambil dari External API",
    };

  } catch (error) {
    console.error("Gagal mengambil data API:", error);

    // Menggunakan menu lokal jika API gagal
    const fallback = await fetchMenuLocal();

    return {
      success: true,
      data: fallback.data,
      message: "Menggunakan menu lokal karena API tidak dapat dijangkau",
    };
  }
}

// ==========================================
// 6. FETCH DENGAN TIMEOUT
// ==========================================

async function fetchWithTimeout(
  url: string,
  timeoutMs: number = 10000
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
