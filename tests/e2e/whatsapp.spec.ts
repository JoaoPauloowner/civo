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

test.describe("WhatsApp Evolution API", () => {
  test("configura instância, processa webhook e exibe conversa no painel", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    const putRes = await page.request.put("/api/whatsapp/instance", {
      data: {
        instanceName: "civo-e2e",
        apiUrl: "",
        apiKey: "",
        status: "connected",
      },
    });
    expect(putRes.status()).toBe(200);

    // Simula chegada de mensagem via webhook da Evolution API
    const webhookRes = await page.request.post(
      "/api/whatsapp/evolution/webhook",
      {
        data: {
          event: "messages.upsert",
          instance: "civo-e2e",
          data: {
            key: {
              remoteJid: "5511988887777@s.whatsapp.net",
              fromMe: false,
              id: "MSG-1",
            },
            pushName: "Cliente WPP",
            message: { conversation: "Quero falar com atendente humano" },
          },
        },
      },
    );
    expect(webhookRes.status()).toBe(200);
    const webhookJson = await webhookRes.json();
    expect(webhookJson.processed).toBe(true);
    expect(webhookJson.botPaused).toBe(true);

    await page.goto("/modulos/atendimento-ia");
    await page
      .getByRole("button", { name: /WhatsApp \(Evolution API\)/i })
      .click();

    const convCard = page.getByTestId("wa-conv-5511988887777");
    await expect(convCard).toBeVisible();
    await expect(convCard.getByText("Aguardando Humano")).toBeVisible();
  });
});
