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

test.describe("CIVO Etapa 2.3 — Cardápio pizzaria e lanchonete", () => {
  test("cadastra tamanho, categoria, produto e persiste após recarregar", async ({
    page,
  }) => {
    await loginAsAdmin(page);
    await page.goto("/modulos/cardapio");

    await expect(
      page.getByRole("heading", {
        name: "Cardápio para Pizzaria e Lanchonete",
      }),
    ).toBeVisible();

    // Política meio a meio
    await page.getByLabel(/Política de preço/).selectOption("average");
    await expect(
      page.getByText("Política de cálculo de pizza atualizada."),
    ).toBeVisible();

    // Tamanho de pizza
    await page.getByLabel("Tamanho (ex.: Grande)").fill("Grande");
    await page.getByLabel("Máx. sabores (1 a 4)").fill("2");
    await page.getByRole("button", { name: "Adicionar tamanho" }).click();
    await expect(page.getByText(/Grande · até 2 sabor/).first()).toBeVisible();

    // Categoria
    await page.getByLabel("Nome da categoria").fill("Lanches Artesanais");
    await page.locator("#catType").selectOption("burger");
    await page.getByRole("button", { name: "Criar categoria" }).click();
    await expect(
      page.getByText('Categoria "Lanches Artesanais" criada.'),
    ).toBeVisible();

    // Produto com ingredientes removíveis
    await page.getByLabel("Nome do produto / sabor").fill("X-Bacon");
    await page.locator("#prodType").selectOption("burger");
    await page.getByLabel("Preço base (R$)").fill("32,00");
    await page
      .getByLabel(/Ingredientes removíveis/)
      .fill("Cebola, Tomate");
    await page.getByRole("button", { name: "Cadastrar produto" }).click();
    await expect(
      page.getByText("X-Bacon", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Removíveis: Cebola, Tomate").first(),
    ).toBeVisible();

    // Recarrega e confirma persistência
    await page.reload();
    await expect(
      page.getByText("X-Bacon", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByLabel(/Política de preço/)).toHaveValue("average");
  });
});
