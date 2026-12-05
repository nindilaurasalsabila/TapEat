import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type PropsWithChildren,
} from "react";

import { useAuth } from "./AuthContext";

// Struktur data setiap menu di keranjang
export type CartItem = {
  id: string;
  name: string;
  price: number;
  emoji: string;
  description: string;
  quantity: number;
};

// Struktur data seluruh keranjang
type CartState = {
  items: CartItem[];
  tableNumber: string | null;
};

// Fungsi yang tersedia untuk halaman lain
type CartContextValue = {
  items: CartItem[];
  tableNumber: string | null;
  itemCount: number;
  total: number;

  addItem: (
    item: Omit<CartItem, "quantity">,
    tableNumber: string,
  ) => string | null;

  increaseQuantity: (id: string) => void;
  decreaseQuantity: (id: string) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
};

// Kondisi awal keranjang
const EMPTY_CART: CartState = {
  items: [],
  tableNumber: null,
};

// Membuat Context keranjang
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();

  const [cart, setCart] = useState<CartState>(EMPTY_CART);

  // Menyimpan referensi keranjang terbaru
  const cartRef = useRef<CartState>(EMPTY_CART);

  // Menyimpan ID akun sebelumnya
  const previousUserId = useRef<string | null>(user?.id ?? null);

  // Memperbarui keranjang
  const updateCart = useCallback(
    (updater: (current: CartState) => CartState) => {
      const nextCart = updater(cartRef.current);

      cartRef.current = nextCart;
      setCart(nextCart);
    },
    [],
  );

  // Mengosongkan keranjang ketika pengguna berganti akun
  useEffect(() => {
    const currentUserId = user?.id ?? null;

    if (previousUserId.current !== currentUserId) {
      cartRef.current = EMPTY_CART;
      setCart(EMPTY_CART);

      previousUserId.current = currentUserId;
    }
  }, [user?.id]);

  // Menambahkan menu ke keranjang
  const addItem = useCallback(
    (
      item: Omit<CartItem, "quantity">,
      requestedTable: string,
    ): string | null => {
      const trimmedTable = requestedTable.trim();

      // Memastikan nomor meja valid
      if (!/^\d{1,3}$/.test(trimmedTable)) {
        return "Nomor meja belum tersedia. Silakan scan QR meja terlebih dahulu.";
      }

      const normalizedTable = trimmedTable.padStart(2, "0");

      const currentCart = cartRef.current;

      // Mencegah pencampuran pesanan dari meja berbeda
      if (
        currentCart.items.length > 0 &&
        currentCart.tableNumber !== normalizedTable
      ) {
        return (
          `Keranjang kamu masih terhubung dengan Meja ` +
          `${currentCart.tableNumber}. Kosongkan keranjang terlebih dahulu sebelum mengganti meja.`
        );
      }

      updateCart((current) => {
        // Memeriksa apakah menu sudah ada
        const existingItem = current.items.find(
          (currentItem) => currentItem.id === item.id,
        );

        let nextItems: CartItem[];

        if (existingItem) {
          // Jika sudah ada, tambahkan jumlahnya
          nextItems = current.items.map((currentItem) =>
            currentItem.id === item.id
              ? {
                  ...currentItem,
                  quantity: currentItem.quantity + 1,
                }
              : currentItem,
          );
        } else {
          // Jika belum ada, masukkan sebagai menu baru
          nextItems = [
            ...current.items,
            {
              ...item,
              quantity: 1,
            },
          ];
        }

        return {
          items: nextItems,
          tableNumber: normalizedTable,
        };
      });

      return null;
    },
    [updateCart],
  );

  // Menambah jumlah menu
  const increaseQuantity = useCallback(
    (id: string) => {
      updateCart((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.id === id
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item,
        ),
      }));
    },
    [updateCart],
  );

  // Mengurangi jumlah menu
  const decreaseQuantity = useCallback(
    (id: string) => {
      updateCart((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.id === id
            ? {
                ...item,
                quantity: Math.max(1, item.quantity - 1),
              }
            : item,
        ),
      }));
    },
    [updateCart],
  );

  // Menghapus menu dari keranjang
  const removeItem = useCallback(
    (id: string) => {
      updateCart((current) => {
        const nextItems = current.items.filter((item) => item.id !== id);

        return {
          items: nextItems,
          tableNumber: nextItems.length === 0 ? null : current.tableNumber,
        };
      });
    },
    [updateCart],
  );

  // Mengosongkan seluruh keranjang
  const clearCart = useCallback(() => {
    updateCart(() => EMPTY_CART);
  }, [updateCart]);

  // Menghitung seluruh jumlah item
  const itemCount = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.quantity, 0),
    [cart.items],
  );

  // Menghitung total harga seluruh menu
  const total = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart.items],
  );

  // Menyediakan data dan fungsi keranjang
  const value = useMemo(
    () => ({
      items: cart.items,
      tableNumber: cart.tableNumber,
      itemCount,
      total,
      addItem,
      increaseQuantity,
      decreaseQuantity,
      removeItem,
      clearCart,
    }),
    [
      cart,
      itemCount,
      total,
      addItem,
      increaseQuantity,
      decreaseQuantity,
      removeItem,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// Hook untuk menggunakan keranjang di halaman lain
export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart harus digunakan di dalam CartProvider");
  }

  return context;
}
