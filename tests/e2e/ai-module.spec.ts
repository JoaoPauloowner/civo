import { expect, type Page, test } from "@playwright/test";

async function loginAsAdmin(page: Page) {
  const setupRes = await page.request.post("/api/auth/setup", {
    data: {
      name: "Admin Teste",
      email: "admin@civo.local",
      password: "Admin123456",
    },
  });

  if (setupRes.status() === 409) {
    const loginRes = await page.request.post("/api/auth/login", {
      data: {
        email: "admin@civo.local",
        password: "Admin123456",
      },
    });
    expect(loginRes.status()).toBe(200);
  } else {
    expect(setupRes.status()).toBe(201);
  }
}

test.describe("Atendimento com IA (Etapa 4.1)", () => {
  test("simulador monta pedido do cardápio e confirma no sistema", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    const catRes = await page.request.post("/api/menu/categories", {
      data: { name: `IA ${Date.now()}`, categoryType: "burger" },
    });
    const { category } = await catRes.json();

    await page.request.post("/api/menu/products", {
      data: {
        categoryId: category.id,
        name: "X-Simulador",
        productType: "burger",
        basePriceCents: 2700,
      },
    });

    await page.goto("/modulos/atendimento-ia");
    await page
      .getByPlaceholder(/Qual o horário/i)
      .fill("Quero pedir 1 X-Simulador");
    await page.getByRole("button", { name: "Enviar" }).click();

    await page
      .getByRole("button", { name: /Confirmar Pedido no Sistema/i })
      .click();

    await expect(page.getByTestId("ai-confirmed-order")).toContainText(
      /Pedido PED-/,
    );
  });
});
