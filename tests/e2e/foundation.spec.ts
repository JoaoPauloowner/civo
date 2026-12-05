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

test.describe("CIVO Fundação (Etapa 1)", () => {
  test("painel inicial carrega e navega entre módulos", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Painel Administrativo/i }),
    ).toBeVisible();
    await expect(page.getByText("Etapa 1 · Fundação Técnica")).toBeVisible();

    await page
      .getByRole("link", { name: /9\. Contingência e sincronização/i })
      .click();
    await expect(page).toHaveURL(/\/modulos\/contingencia/);
    await expect(
      page.getByRole("heading", { name: "Contingência e sincronização" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Estrutura reservada na Etapa 1/i),
    ).toBeVisible();

    await page.getByRole("link", { name: /Voltar para Visão Geral/i }).click();
    await expect(page).toHaveURL("/");
  });

  test("navegação responsiva funciona em viewport de celular", async ({
    page,
  }) => {
    await loginAsAdmin(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page.getByRole("button", { name: "Abrir menu" }).click();
    await page
      .getByRole("link", { name: /9\. Contingência e sincronização/i })
      .click();

    await expect(page).toHaveURL(/\/modulos\/contingencia/);
    await expect(
      page.getByRole("heading", { name: "Contingência e sincronização" }),
    ).toBeVisible();
  });

  test("endpoints próprios de health e installation respondem corretamente", async ({
    request,
  }) => {
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe("ok");
    expect(healthJson.service).toBe("civo");
    expect(["connected", "not_configured"]).toContain(
      healthJson.database.status,
    );

    const instRes = await request.get("/api/installation");
    expect(instRes.status()).toBe(200);
    const instJson = await instRes.json();
    expect(instJson.installationId).toBe("inst_local_dev");
    expect(instJson.modulesCount).toBe(9);
  });
});
