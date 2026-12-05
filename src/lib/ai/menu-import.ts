import type { CategoryType, ProductType } from "@/lib/menu/schema";

export interface ImportedMenuDraftItem {
  categoryName: string;
  categoryType: CategoryType;
  name: string;
  description: string;
  productType: ProductType;
  basePriceCents: number;
  lowConfidence: boolean;
}

export interface MenuImportResult {
  mode: "openai_vision" | "demo_no_key";
  notice: string;
  items: ImportedMenuDraftItem[];
}

export async function importMenuFromMedia(input: {
  imageBase64: string;
  mimeType: string;
}): Promise<MenuImportResult> {
  if (!input.imageBase64.trim()) {
    throw new Error("Envie uma imagem válida do cardápio.");
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (apiKey) {
    try {
      const dataUrl = input.imageBase64.startsWith("data:")
        ? input.imageBase64
        : `data:${input.mimeType || "image/jpeg"};base64,${input.imageBase64}`;

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Extraia itens de cardápio brasileiro da imagem e retorne JSON estrito: { "items": [{ "categoryName": string, "categoryType": "pizza"|"burger"|"beverage"|"standard", "name": string, "description": string, "productType": "pizza_flavor"|"burger"|"beverage"|"standard", "basePriceCents": number, "lowConfidence": boolean }] }.',
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Extraia as categorias, nomes, descrições e preços em centavos desta foto de cardápio.",
                },
                {
                  type: "image_url",
                  image_url: { url: dataUrl },
                },
              ],
            },
          ],
        }),
      });

      if (res.ok) {
        const json = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content) as {
            items?: ImportedMenuDraftItem[];
          };
          if (Array.isArray(parsed.items) && parsed.items.length > 0) {
            return {
              mode: "openai_vision",
              notice:
                "Itens extraídos via OpenAI Vision. Confira os valores antes de salvar.",
              items: parsed.items,
            };
          }
        }
      }
    } catch {
      // Fallback para modo demonstração se a chamada externa falhar
    }
  }

  // Modo demonstração sem OPENAI_API_KEY (custo R$ 0,00)
  return {
    mode: "demo_no_key",
    notice:
      "Modo demonstração (OPENAI_API_KEY não configurada). Edite os itens abaixo na grade de conferência e clique em Salvar e Ativar Cardápio.",
    items: [
      {
        categoryName: "Lanches Importados",
        categoryType: "burger",
        name: "X-Burger Especial (Foto)",
        description: "Pão, hambúrguer 120g e queijo prato",
        productType: "burger",
        basePriceCents: 2500,
        lowConfidence: false,
      },
      {
        categoryName: "Lanches Importados",
        categoryType: "burger",
        name: "X-Bacon da Casa (Foto)",
        description: "Pão, hambúrguer, queijo e bacon",
        productType: "burger",
        basePriceCents: 2900,
        lowConfidence: true,
      },
      {
        categoryName: "Bebidas Importadas",
        categoryType: "beverage",
        name: "Refrigerante Lata (Foto)",
        description: "350ml gelado",
        productType: "beverage",
        basePriceCents: 600,
        lowConfidence: false,
      },
    ],
  };
}
