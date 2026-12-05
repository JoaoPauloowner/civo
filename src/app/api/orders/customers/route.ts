import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import type { OrderDeliveryAddress } from "@/lib/orders/schema";

export const dynamic = "force-dynamic";

export interface CustomerHistoryEntry {
  name: string;
  phone: string;
  lastAddress: OrderDeliveryAddress | null;
  ordersCount: number;
}

export async function GET(request: Request) {
  const auth = await requireApiPermission("orders.read");
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();

  const res = await auth.client.query<{
    customer_name: string;
    customer_phone: string;
    delivery_address: OrderDeliveryAddress | string | null;
    created_at: string | Date;
  }>(
    `
    SELECT customer_name, customer_phone, delivery_address, created_at
    FROM orders
    WHERE establishment_id = $1
    ORDER BY created_at DESC
    LIMIT 200
    `,
    [auth.session.user.establishmentId],
  );

  const byPhone = new Map<string, CustomerHistoryEntry>();
  for (const row of res.rows) {
    const phoneKey = row.customer_phone.replace(/\D/g, "") || row.customer_phone;
    const existing = byPhone.get(phoneKey);
    const parsedAddr =
      typeof row.delivery_address === "string"
        ? (JSON.parse(row.delivery_address) as OrderDeliveryAddress)
        : row.delivery_address;

    if (!existing) {
      byPhone.set(phoneKey, {
        name: row.customer_name,
        phone: row.customer_phone,
        lastAddress: parsedAddr ?? null,
        ordersCount: 1,
      });
    } else {
      existing.ordersCount += 1;
      if (!existing.lastAddress && parsedAddr) {
        existing.lastAddress = parsedAddr;
      }
    }
  }

  const allCustomers = Array.from(byPhone.values());
  const filtered = query
    ? allCustomers.filter(
        (c) =>
          c.name.toLowerCase().includes(query) ||
          c.phone.toLowerCase().includes(query) ||
          c.phone.replace(/\D/g, "").includes(query.replace(/\D/g, "")),
      )
    : allCustomers;

  return NextResponse.json(
    { customers: filtered.slice(0, 10) },
    { status: 200 },
  );
}
