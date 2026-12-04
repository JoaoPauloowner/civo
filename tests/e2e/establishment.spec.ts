import { expect, test } from "@playwright/test";

test.describe("CIVO Etapa 2.1 — Cadastro do estabelecimento", () => {
  test("cadastra, salva e mantém dados após recarregar a página", async ({
    page,
    request,
  }) => {
    // Valida rejeição no servidor para payload inválido
    const invalidRes = await request.put("/api/establishment", {
      data: { tradeName: "X" },
    });
    expect(invalidRes.status()).toBe(400);

    await page.goto("/modulos/estabelecimento");
    await expect(
      page.getByRole("heading", { name: "Dados e Regras do Estabelecimento" }),
    ).toBeVisible();

    await page.getByLabel("Nome comercial *").fill("Pizzaria Forno Vivo");
    await page
      .getByLabel("Telefone / WhatsApp comercial *")
      .fill("(11) 98888-7777");
    await page.getByLabel("Rua / Avenida *").fill("Rua das Oliveiras");
    await page.getByLabel("Número").fill("250");
    await page.getByLabel("Bairro *").fill("Jardim Sul");
    await page.getByLabel("Cidade *").fill("Campinas");
    await page.getByLabel("UF").fill("SP");

    await page.getByLabel("Nome do bairro atendido").fill("Cambuí");
    await page.getByLabel("Taxa do bairro em reais").fill("9,50");
    await page.getByRole("button", { name: "Adicionar bairro" }).click();
    await expect(page.getByText("Cambuí")).toBeVisible();

    await page.getByRole("button", { name: "Salvar configurações" }).click();
    await expect(
      page.getByText("Cadastro do estabelecimento salvo com sucesso."),
    ).toBeVisible();

    // Recarrega e confirma persistência real no banco
    await page.reload();
    await expect(page.getByLabel("Nome comercial *")).toHaveValue(
      "Pizzaria Forno Vivo",
    );
    await expect(page.getByLabel("Rua / Avenida *")).toHaveValue(
      "Rua das Oliveiras",
    );
    await expect(page.getByText("Cambuí")).toBeVisible();
  });
});
