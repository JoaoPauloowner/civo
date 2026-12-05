import type {
  FulfillmentType,
  OrderQuoteItemInput,
} from "@/lib/pricing/engine";

export type OrderChannel = "storefront" | "counter" | "whatsapp" | "manual";

export type OrderStatus =
  | "received"
  | "confirmed"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentMethod = "pix" | "credit_card" | "debit_card" | "cash";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  received: "Recebido",
  confirmed: "Confirmado",
  preparing: "Em preparo",
  ready: "Pronto",
  out_for_delivery: "Saiu para entrega",
  delivered: "Entregue",
  cancelled: "Cancelado",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: "Pix",
  credit_card: "Cartão de Crédito",
  debit_card: "Cartão de Débito",
  cash: "Dinheiro",
};

export const VALID_PAYMENT_METHODS = new Set<PaymentMethod>([
  "pix",
  "credit_card",
  "debit_card",
  "cash",
]);

export interface OrderDeliveryAddress {
  zipCode?: string;
  street: string;
  number: string;
  neighborhood: string;
  city?: string;
  state?: string;
  complement?: string;
  reference?: string;
}

export interface CreateOrderInput {
  channel?: OrderChannel;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress?: OrderDeliveryAddress | null;
  paymentMethod: PaymentMethod;
  changeForCents?: number | null;
  notes?: string;
  items: OrderQuoteItemInput[];
  idempotencyKey?: string;
}

export interface PersistedOrderItem {
  id: string;
  orderId: string;
  kind: "pizza" | "burger" | "standard";
  label: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  configuration: Record<string, unknown>;
}

export interface PersistedOrder {
  id: string;
  establishmentId: string;
  orderCode: string;
  channel: OrderChannel;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress: OrderDeliveryAddress | null;
  paymentMethod: PaymentMethod;
  changeForCents: number | null;
  notes: string;
  subtotalCents: number;
  discountCents: number;
  surchargeCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  idempotencyKey: string;
  items: PersistedOrderItem[];
  createdAt: string;
  updatedAt: string;
}
