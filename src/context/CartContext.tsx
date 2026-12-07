"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";

export interface CartItem {
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  sku: string;
  size: string;
  color: string;
  imageUrl: string;
  imageAlt: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

interface CartStoragePayload {
  items: CartItem[];
  promoCode: string;
}

const CART_STORAGE_KEY = "albarakah_store_cart_v1";
const EMPTY_CART: CartStoragePayload = { items: [], promoCode: "" };
const cartListeners = new Set<() => void>();

let cachedRawCart: string | null = null;
let cachedParsedCart: CartStoragePayload = EMPTY_CART;

function readCartSnapshot(): CartStoragePayload {
  if (typeof window === "undefined") return EMPTY_CART;
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (raw === cachedRawCart) {
      return cachedParsedCart;
    }
    cachedRawCart = raw;
    if (!raw) {
      cachedParsedCart = EMPTY_CART;
      return cachedParsedCart;
    }
    const parsed = JSON.parse(raw) as CartStoragePayload;
    if (parsed && Array.isArray(parsed.items)) {
      cachedParsedCart = {
        items: parsed.items,
        promoCode: typeof parsed.promoCode === "string" ? parsed.promoCode : "",
      };
      return cachedParsedCart;
    }
  } catch {
    // Ignore storage read errors
  }
  cachedParsedCart = EMPTY_CART;
  return cachedParsedCart;
}

function writeCartSnapshot(next: CartStoragePayload): void {
  const serialized = JSON.stringify(next);
  cachedRawCart = serialized;
  cachedParsedCart = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, serialized);
    } catch {
      // Ignore quota errors
    }
  }
  cartListeners.forEach((listener) => listener());
}

function subscribeCart(callback: () => void): () => void {
  cartListeners.add(callback);
  return () => cartListeners.delete(callback);
}

export interface StoreToast {
  id: string;
  text: string;
  tone: "success" | "error" | "info";
}

interface CartContextValue {
  items: CartItem[];
  promoCode: string;
  totalItemCount: number;
  subtotal: number;
  addItem: (item: CartItem) => { ok: boolean; message: string };
  updateQuantity: (variantId: string, nextQuantity: number) => void;
  removeItem: (variantId: string) => void;
  setPromoCode: (code: string) => void;
  clearCart: () => void;
  toasts: StoreToast[];
  notifyStore: (text: string, tone?: StoreToast["tone"]) => void;
  dismissStoreToast: (id: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const cartState = useSyncExternalStore(
    subscribeCart,
    readCartSnapshot,
    () => EMPTY_CART
  );
  const [toasts, setToasts] = useState<StoreToast[]>([]);

  const dismissStoreToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notifyStore = useCallback(
    (text: string, tone: StoreToast["tone"] = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const addItem = useCallback(
    (incoming: CartItem): { ok: boolean; message: string } => {
      if (incoming.maxStock <= 0) {
        notifyStore("This variant is currently out of stock.", "error");
        return { ok: false, message: "Out of stock." };
      }

      const current = readCartSnapshot();
      const existingIdx = current.items.findIndex(
        (i) => i.variantId === incoming.variantId
      );

      let nextItems: CartItem[];
      if (existingIdx !== -1) {
        const existing = current.items[existingIdx];
        const desiredQty = existing.quantity + incoming.quantity;
        if (desiredQty > incoming.maxStock) {
          const msg = `Maximum ${incoming.maxStock} unit(s) available for ${incoming.variantLabel}.`;
          notifyStore(msg, "error");
          return { ok: false, message: msg };
        }
        nextItems = current.items.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                quantity: desiredQty,
                unitPrice: incoming.unitPrice,
                maxStock: incoming.maxStock,
              }
            : item
        );
      } else {
        const clampedQty = Math.min(incoming.quantity, incoming.maxStock);
        nextItems = [...current.items, { ...incoming, quantity: clampedQty }];
      }

      writeCartSnapshot({ ...current, items: nextItems });
      notifyStore(
        `Added ${incoming.productName} (${incoming.variantLabel}) to cart.`
      );
      return { ok: true, message: "Added to cart." };
    },
    [notifyStore]
  );

  const updateQuantity = useCallback(
    (variantId: string, nextQuantity: number) => {
      const current = readCartSnapshot();
      if (nextQuantity <= 0) {
        writeCartSnapshot({
          ...current,
          items: current.items.filter((i) => i.variantId !== variantId),
        });
        return;
      }

      const nextItems = current.items.map((item) => {
        if (item.variantId !== variantId) return item;
        const clamped = Math.min(nextQuantity, item.maxStock);
        if (nextQuantity > item.maxStock) {
          notifyStore(
            `Only ${item.maxStock} unit(s) available for ${item.variantLabel}.`,
            "info"
          );
        }
        return { ...item, quantity: clamped };
      });
      writeCartSnapshot({ ...current, items: nextItems });
    },
    [notifyStore]
  );

  const removeItem = useCallback((variantId: string) => {
    const current = readCartSnapshot();
    writeCartSnapshot({
      ...current,
      items: current.items.filter((i) => i.variantId !== variantId),
    });
  }, []);

  const setPromoCode = useCallback((code: string) => {
    const current = readCartSnapshot();
    writeCartSnapshot({ ...current, promoCode: code.trim().toUpperCase() });
  }, []);

  const clearCart = useCallback(() => {
    writeCartSnapshot({ items: [], promoCode: "" });
  }, []);

  const totalItemCount = cartState.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  const subtotal = cartState.items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items: cartState.items,
        promoCode: cartState.promoCode,
        totalItemCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        setPromoCode,
        clearCart,
        toasts,
        notifyStore,
        dismissStoreToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
