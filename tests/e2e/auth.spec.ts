import { expect, test } from "@playwright/test";

test.describe("CIVO Etapa 2.2 — Usuários, login e permissões", () => {
  test("protege rotas, cria admin inicial, cria usuário cozinha e bloqueia acesso sem permissão", async ({
    page,
    request,
  }) => {
    // 1. Sem autenticação: API retorna 401 e painel redireciona para /login
    const unauthApi = await request.get("/api/establishment");
    expect(unauthApi.status()).toBe(401);

    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);

    // 2. Cria o administrador inicial pelo formulário de setup (ou faz login se já criado)
    const setupHeading = page.getByRole("heading", {
      name: "Configuração do Administrador Inicial",
    });

    if (await setupHeading.isVisible()) {
      await page.getByLabel("Nome completo").fill("Admin Teste");
      await page.getByLabel("E-mail").fill("admin@civo.local");
      await page.getByLabel(/Senha/).fill("Admin123456");
      await page
        .getByRole("button", { name: "Criar Administrador e Entrar" })
        .click();
    } else {
      await page.getByLabel("E-mail").fill("admin@civo.local");
      await page.getByLabel(/Senha/).fill("Admin123456");
      await page.getByRole("button", { name: "Entrar" }).click();
    }

    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { name: /Painel do Estabelecimento/i }),
    ).toBeVisible();

    // 3. Acessa Usuários e permissões e cria usuário Cozinha
    await page.getByRole("link", { name: "Usuários e permissões" }).click();
    await expect(page).toHaveURL(/\/modulos\/usuarios/);

    const kitchenEmail = `cozinha-${Date.now()}@civo.local`;
    await page.getByLabel("Nome *").fill("Operador Cozinha");
    await page.getByLabel("E-mail *").fill(kitchenEmail);
    await page.getByLabel("Senha (mín. 8) *").fill("Cozinha12345");
    await page.getByLabel("Perfil *").selectOption("kitchen");
    await page.getByRole("button", { name: "Cadastrar usuário" }).click();

    await expect(
      page.getByText("Usuário Operador Cozinha criado com sucesso."),
    ).toBeVisible();

    // 4. Faz logout e entra como usuário Cozinha
    await page.getByRole("button", { name: "Sair" }).first().click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel("E-mail").fill(kitchenEmail);
    await page.getByLabel(/Senha/).fill("Cozinha12345");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL("/");

    // 5. Cozinha não tem permissão para alterar estabelecimento (403) nem acessar /modulos/estabelecimento
    const forbiddenPut = await page.request.put("/api/establishment", {
      data: { tradeName: "Tentativa Sem Permissão" },
    });
    expect(forbiddenPut.status()).toBe(403);

    await page.goto("/modulos/estabelecimento");
    await expect(
      page.getByText(/Você não possui permissão para acessar/i),
    ).toBeVisible();

    // 6. Faz logout para deixar sessão limpa
    await page.getByRole("button", { name: "Sair" }).first().click();
    await expect(page).toHaveURL(/\/login/);
  });
});
