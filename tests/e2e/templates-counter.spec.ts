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

test.describe("Templates de Nicho e Balcão Ágil", () => {
  test("importa modelo de lanchonete e lança pedido no Balcão Ágil", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    await page.goto("/modulos/cardapio");
    await page
      .getByRole("button", { name: /Importar Modelo Pronto/i })
      .click();
    await page.getByTestId("select-template-lanchonete").click();
    await page
      .getByRole("button", { name: /Salvar e Ativar Cardápio/i })
      .click();

    await expect(page.getByText("Smash Clássico").first()).toBeVisible();
    await page.waitForLoadState("networkidle");

    // Vai para o Balcão Ágil e lança pedido em 3 toques
    await page.goto("/modulos/balcao");
    await page.getByPlaceholder("Telefone / WhatsApp").fill("(11) 95555-4444");
    await page.getByPlaceholder("Nome do cliente").fill("Pedro Balcão");
    await page.getByTestId("pos-product-Smash Clássico").first().click();

    await page
      .getByRole("button", { name: /Lançar na Cozinha/i })
      .click();

    await expect(page.getByTestId("counter-order-success")).toContainText(
      /Pedido PED-/,
    );
  });
});
