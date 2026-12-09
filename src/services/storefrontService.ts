import {
  buildFormattedWhatsAppMessage,
  calculateDeliveryFee,
  FREE_SHIPPING_THRESHOLD,
  getEffectiveUnitPrice,
  STANDARD_DELIVERY_FEE,
} from "@/lib/storefrontHelpers";
import {
  Category,
  Customer,
  Order,
  OrderItem,
  Promotion,
  StoreContent,
} from "@/types/domain";
import { apiJson } from "./apiClient";
import type { StorefrontProduct } from "./catalogService";

export {
  buildFormattedWhatsAppMessage,
  calculateDeliveryFee,
  FREE_SHIPPING_THRESHOLD,
  getEffectiveUnitPrice,
  STANDARD_DELIVERY_FEE,
};

export interface StorefrontHomeData {
  featuredProducts: StorefrontProduct[];
  newArrivals: StorefrontProduct[];
  allPublishedProducts: StorefrontProduct[];
  categories: Category[];
  collections: Category[];
  activePromotions: Promotion[];
  storeContent: StoreContent;
}

export interface PromoValidationResult {
  valid: boolean;
  code: string;
  discountAmount: number;
  message: string;
  promotion?: Promotion;
}

export interface WhatsAppCheckoutItemInput {
  productId: string;
  colorName?: string;
  colorHex?: string;
  purchaseOption?: "suit" | "suit_waistcoat";
  quantity: number;
}

export interface SubmitWhatsAppOrderInput {
  customerName: string;
  phone: string;
  deliveryAddress: string;
  city: string;
  orderNotes?: string;
  promotionCode?: string;
  items: WhatsAppCheckoutItemInput[];
}

export interface WhatsAppOrderReceipt {
  order: Order;
  items: OrderItem[];
  customer: Customer;
  whatsappPhone: string;
  formattedMessage: string;
  whatsappUrl: string;
}

export const storefrontService = {
  async getHomeData(): Promise<StorefrontHomeData> {
    return apiJson<StorefrontHomeData>("/api/store/home");
  },

  async listPublishedProducts(): Promise<{
    products: StorefrontProduct[];
    categories: Category[];
  }> {
    return apiJson<{
      products: StorefrontProduct[];
      categories: Category[];
    }>("/api/store/products");
  },

  async getPublishedProductById(productId: string): Promise<{
    product: StorefrontProduct | null;
    relatedProducts: StorefrontProduct[];
    storeContent: StoreContent;
  }> {
    return apiJson<{
      product: StorefrontProduct | null;
      relatedProducts: StorefrontProduct[];
      storeContent: StoreContent;
    }>(`/api/store/products/${encodeURIComponent(productId)}`);
  },

  async getStoreContent(): Promise<StoreContent> {
    return apiJson<StoreContent>("/api/store/content");
  },

  async validatePromotionCode(
    code: string,
    subtotal: number
  ): Promise<PromoValidationResult> {
    return apiJson<PromoValidationResult>("/api/store/promotions/validate", {
      method: "POST",
      body: JSON.stringify({ code, subtotal }),
    });
  },

  async submitWhatsAppOrder(
    input: SubmitWhatsAppOrderInput
  ): Promise<WhatsAppOrderReceipt> {
    return apiJson<WhatsAppOrderReceipt>("/api/store/checkout", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async getOrderConfirmationByNumber(
    orderNumber: string
  ): Promise<WhatsAppOrderReceipt | null> {
    try {
      const data = await apiJson<{ receipt: WhatsAppOrderReceipt | null }>(
        `/api/store/orders/${encodeURIComponent(orderNumber)}`
      );
      return data.receipt;
    } catch {
      return null;
    }
  },
};
