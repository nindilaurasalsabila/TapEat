import { useEffect, useRef, type PropsWithChildren } from "react";

import { useCartStore, type CartItem } from "../stores/cartStore";
import { useAuth } from "./AuthContext";

export type { CartItem };

export function CartProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();

  const previousUserId = useRef<string | null>(user?.id ?? null);

  useEffect(() => {
    const currentUserId = user?.id ?? null;

    if (previousUserId.current !== currentUserId) {
      useCartStore.getState().clearCart();
      previousUserId.current = currentUserId;
    }
  }, [user?.id]);

  return <>{children}</>;
}

export function useCart() {
  const items = useCartStore((state) => state.items);
  const tableNumber = useCartStore((state) => state.tableNumber);

  const addItem = useCartStore((state) => state.addItem);
  const increaseQuantity = useCartStore((state) => state.increaseQuantity);
  const decreaseQuantity = useCartStore((state) => state.decreaseQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);

  const itemCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0),
  );

  const total = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
  );

  return {
    items,
    tableNumber,
    itemCount,
    total,
    addItem,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    clearCart,
  };
}
