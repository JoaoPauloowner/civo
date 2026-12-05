import { NextResponse } from "next/server";
import { importMenuFromMedia } from "@/lib/ai/menu-import";
import { requireApiPermission } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: { imageBase64?: string; mimeType?: string };
  try {
    body = (await request.json()) as {
      imageBase64?: string;
      mimeType?: string;
    };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const result = await importMenuFromMedia({
      imageBase64: String(body.imageBase64 ?? ""),
      mimeType: String(body.mimeType ?? "image/jpeg"),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao analisar imagem do cardápio.",
      },
      { status: 400 },
    );
  }
}
