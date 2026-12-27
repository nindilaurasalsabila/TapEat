
import { create } from "zustand";

export type CartItem = {
  id: string;
  name: string;
  price: number;
  emoji: string;
  description: string;
  quantity: number;
};

type CartStore = {
  items: CartItem[];
  tableNumber: string | null;

  addItem: (
    item: Omit<CartItem, "quantity">,
    tableNumber: string,
  ) => string | null;

  increaseQuantity: (id: string) => void;
  decreaseQuantity: (id: string) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
};

const EMPTY_CART = {
  items: [],
  tableNumber: null,
};

export const useCartStore = create<CartStore>((set, get) => ({
  ...EMPTY_CART,

  addItem: (item, requestedTable) => {
    const trimmedTable = requestedTable.trim();

    if (!/^\d{1,3}$/.test(trimmedTable)) {
      return "Nomor meja belum tersedia. Silakan scan QR meja terlebih dahulu.";
    }

    const normalizedTable = trimmedTable.padStart(2, "0");
    const current = get();

    if (
      current.items.length > 0 &&
      current.tableNumber !== normalizedTable
    ) {
      return (
        `Keranjang kamu masih terhubung dengan Meja ` +
        `${current.tableNumber}. Kosongkan keranjang terlebih dahulu sebelum mengganti meja.`
      );
    }

    const existingItem = current.items.find(
      (currentItem) => currentItem.id === item.id,
    );

    set({
      items: existingItem
        ? current.items.map((currentItem) =>
            currentItem.id === item.id
              ? {
                  ...currentItem,
                  quantity: currentItem.quantity + 1,
                }
              : currentItem,
          )
        : [...current.items, { ...item, quantity: 1 }],
      tableNumber: normalizedTable,
    });

    return null;
  },

  increaseQuantity: (id) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      ),
    }));
  },

  decreaseQuantity: (id) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity - 1) }
          : item,
      ),
    }));
  },

  removeItem: (id) => {
    set((state) => {
      const nextItems = state.items.filter((item) => item.id !== id);

      return {
        items: nextItems,
        tableNumber:
          nextItems.length === 0 ? null : state.tableNumber,
      };
    });
  },

  clearCart: () => set(EMPTY_CART),
}));
