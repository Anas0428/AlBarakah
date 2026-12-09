import { ROLE_DEFINITIONS } from "@/lib/permissions";
import {
  AdminUser,
  Category,
  Customer,
  InventoryMovement,
  Order,
  OrderItem,
  Product,
  Promotion,
  StoreContent,
} from "@/types/domain";

/**
 * Clean-slate seed data. The store launches empty: no sample products,
 * categories, orders, customers, promotions, or staff beyond the single
 * initial Super Admin account used to log in.
 */
export interface MockDatabaseSnapshot {
  categories: Category[];
  products: Product[];
  customers: Customer[];
  orders: Order[];
  orderItems: OrderItem[];
  inventoryMovements: InventoryMovement[];
  adminUsers: AdminUser[];
  promotions: Promotion[];
  storeContent: StoreContent;
}

export function createInitialMockData(): MockDatabaseSnapshot {
  const adminUsers: AdminUser[] = [
    {
      id: "adm-super-admin",
      name: "Super Admin",
      email: "hamza@albarakahtextile.com",
      role: "SUPER_ADMIN",
      permissions: ROLE_DEFINITIONS.SUPER_ADMIN.permissions,
      status: "active",
      lastActiveAt: new Date().toISOString(),
    },
  ];

  const storeContent: StoreContent = {
    banners: [],
    shippingInfo:
      "Flat Rs 250 nationwide shipping on orders under Rs 10,000. Free delivery on orders Rs 10,000 and above. Standard dispatch within 24 hours of WhatsApp confirmation (2–4 business days delivery).",
    returnPolicy:
      "Unused, unwashed items with original tags may be exchanged or returned within 7 days of delivery. Custom-altered garments are not eligible for return.",
    contactPhone: "+92 42 3576 1120",
    whatsappOrderNumber: "+92 300 0845120",
    contactEmail: "orders@albarakahtextile.com",
    storeAddress: "Suite 12, Liberty Market Textile Arcade, Gulberg III, Lahore",
    faqs: [
      {
        id: "faq-1",
        question: "How do I confirm my WhatsApp order?",
        answer:
          "After submitting your cart on the storefront, our order team replies on WhatsApp to confirm fabric availability, meter quantities, delivery charges, and payment method.",
      },
      {
        id: "faq-2",
        question: "Do you offer Cash on Delivery?",
        answer:
          "Yes, Cash on Delivery is available across Pakistan alongside direct IBFT bank transfer.",
      },
      {
        id: "faq-3",
        question: "How much fabric do I need?",
        answer:
          "A suit requires 4 meters of fabric. A suit with waistcoat requires 5 meters (4 meters for the suit plus 1 meter for the waistcoat).",
      },
    ],
  };

  return {
    categories: [],
    products: [],
    customers: [],
    orders: [],
    orderItems: [],
    inventoryMovements: [],
    adminUsers,
    promotions: [],
    storeContent,
  };
}
