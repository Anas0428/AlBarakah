"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { PurchaseOption } from "@/types/domain";

export interface CartItem {
  /** Unique cart line key: product + color + purchase option. */
  itemKey: string;
  productId: string;
  productName: string;
  /** Display label, e.g. "Emerald · Suit with Waistcoat". */
  itemLabel: string;
  sku: string;
  colorName?: string;
  colorHex?: string;
  purchaseOption: PurchaseOption;
  /** Fabric meters consumed per unit (4 for Suit, 5 for Suit + Waistcoat). */
  metersPerUnit: number;
  imageUrl: string;
  imageAlt: string;
  unitPrice: number;
  quantity: number;
  /** Remaining fabric meters for the whole product. */
  stockMeters: number;
}

export function cartItemKey(
  productId: string,
  colorName: string | undefined,
  purchaseOption: PurchaseOption
): string {
  return `${productId}::${purchaseOption}::${colorName ?? ""}`;
}

/** Max purchasable units for a line given remaining product stock. */
export function maxUnitsForMeters(
  stockMeters: number,
  metersPerUnit: number
): number {
  if (metersPerUnit <= 0) return 0;
  return Math.max(0, Math.floor(stockMeters / metersPerUnit));
}

interface CartStoragePayload {
  items: CartItem[];
  promoCode: string;
}

const CART_STORAGE_KEY = "albarakah_store_cart_v2";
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
  totalMeters: number;
  addItem: (item: CartItem) => { ok: boolean; message: string };
  updateQuantity: (itemKey: string, nextQuantity: number) => void;
  removeItem: (itemKey: string) => void;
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
      const maxUnits = maxUnitsForMeters(
        incoming.stockMeters,
        incoming.metersPerUnit
      );
      if (maxUnits <= 0) {
        notifyStore("This item is currently out of stock.", "error");
        return { ok: false, message: "Out of stock." };
      }

      const current = readCartSnapshot();
      const existingIdx = current.items.findIndex(
        (i) => i.itemKey === incoming.itemKey
      );

      let nextItems: CartItem[];
      if (existingIdx !== -1) {
        const existing = current.items[existingIdx];
        const desiredQty = existing.quantity + incoming.quantity;
        // Account for meters already reserved by other lines of the same product.
        const otherLinesMeters = current.items
          .filter((i) => i.productId === incoming.productId && i.itemKey !== incoming.itemKey)
          .reduce((s, i) => s + i.quantity * i.metersPerUnit, 0);
        const availableForThisLine = Math.max(
          0,
          Math.floor(
            (incoming.stockMeters - otherLinesMeters) / incoming.metersPerUnit
          )
        );
        const effectiveMax = Math.min(maxUnits, availableForThisLine);
        if (desiredQty > effectiveMax) {
          const msg = `Only enough fabric for ${effectiveMax} unit(s) of ${incoming.itemLabel}.`;
          notifyStore(msg, "error");
          return { ok: false, message: msg };
        }
        nextItems = current.items.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                quantity: desiredQty,
                unitPrice: incoming.unitPrice,
                stockMeters: incoming.stockMeters,
              }
            : item
        );
      } else {
        const otherLinesMeters = current.items
          .filter((i) => i.productId === incoming.productId)
          .reduce((s, i) => s + i.quantity * i.metersPerUnit, 0);
        const availableForThisLine = Math.max(
          0,
          Math.floor(
            (incoming.stockMeters - otherLinesMeters) / incoming.metersPerUnit
          )
        );
        const effectiveMax = Math.min(maxUnits, availableForThisLine);
        const clampedQty = Math.min(incoming.quantity, effectiveMax);
        if (clampedQty <= 0) {
          const msg = `Not enough fabric remaining for another ${incoming.itemLabel}.`;
          notifyStore(msg, "error");
          return { ok: false, message: msg };
        }
        nextItems = [...current.items, { ...incoming, quantity: clampedQty }];
      }

      writeCartSnapshot({ ...current, items: nextItems });
      notifyStore(`Added ${incoming.productName} (${incoming.itemLabel}) to cart.`);
      return { ok: true, message: "Added to cart." };
    },
    [notifyStore]
  );

  const updateQuantity = useCallback(
    (itemKey: string, nextQuantity: number) => {
      const current = readCartSnapshot();
      if (nextQuantity <= 0) {
        writeCartSnapshot({
          ...current,
          items: current.items.filter((i) => i.itemKey !== itemKey),
        });
        return;
      }

      const target = current.items.find((i) => i.itemKey === itemKey);
      if (!target) return;

      const otherLinesMeters = current.items
        .filter((i) => i.productId === target.productId && i.itemKey !== itemKey)
        .reduce((s, i) => s + i.quantity * i.metersPerUnit, 0);
      const maxForLine = Math.max(
        0,
        Math.floor(
          (target.stockMeters - otherLinesMeters) / target.metersPerUnit
        )
      );

      const nextItems = current.items.map((item) => {
        if (item.itemKey !== itemKey) return item;
        const clamped = Math.min(nextQuantity, maxForLine);
        if (nextQuantity > maxForLine) {
          notifyStore(
            `Only enough fabric for ${maxForLine} unit(s) of ${item.itemLabel}.`,
            "info"
          );
        }
        return { ...item, quantity: clamped };
      });
      writeCartSnapshot({ ...current, items: nextItems });
    },
    [notifyStore]
  );

  const removeItem = useCallback((itemKey: string) => {
    const current = readCartSnapshot();
    writeCartSnapshot({
      ...current,
      items: current.items.filter((i) => i.itemKey !== itemKey),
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
  const totalMeters = cartState.items.reduce(
    (sum, item) => sum + item.quantity * item.metersPerUnit,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items: cartState.items,
        promoCode: cartState.promoCode,
        totalItemCount,
        subtotal,
        totalMeters,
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
