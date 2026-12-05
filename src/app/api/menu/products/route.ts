import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import { createProduct } from "@/lib/menu/repository";
import type { ProductIngredient, ProductVariation } from "@/lib/menu/schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: {
    categoryId?: string;
    name?: string;
    description?: string;
    productType?: string;
    basePriceCents?: number;
    imageUrl?: string;
    ingredients?: ProductIngredient[];
    variations?: ProductVariation[];
    availableFrom?: string;
    availableUntil?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const product = await createProduct(auth.client, config, {
      categoryId: String(body.categoryId ?? ""),
      name: String(body.name ?? ""),
      description: body.description,
      productType: String(body.productType ?? "standard"),
      basePriceCents: Number(body.basePriceCents ?? 0),
      imageUrl: body.imageUrl,
      ingredients: body.ingredients,
      variations: body.variations,
      availableFrom: body.availableFrom,
      availableUntil: body.availableUntil,
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar produto." },
      { status: 400 },
    );
  }
}
