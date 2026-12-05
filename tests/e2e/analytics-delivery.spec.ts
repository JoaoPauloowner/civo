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

test.describe("Entregas, Relatórios e Inteligência Operacional (Etapa 3.2)", () => {
  test("despacha e confirma entrega e exibe métricas e capacidade", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    const catRes = await page.request.post("/api/menu/categories", {
      data: {
        name: `Entregas ${Date.now()}`,
        categoryType: "burger",
      },
    });
    const { category } = await catRes.json();

    const prodRes = await page.request.post("/api/menu/products", {
      data: {
        categoryId: category.id,
        name: "Burger Entrega",
        productType: "burger",
        basePriceCents: 3000,
      },
    });
    const { product } = await prodRes.json();

    const orderRes = await page.request.post("/api/orders", {
      data: {
        channel: "counter",
        customerName: "Lucas Entrega",
        customerPhone: "(11) 94444-3333",
        fulfillmentType: "delivery",
        deliveryAddress: {
          street: "Rua Teste",
          number: "50",
          neighborhood: "Centro",
        },
        paymentMethod: "pix",
        items: [{ kind: "burger", productId: product.id, quantity: 1 }],
      },
    });
    expect(orderRes.status()).toBe(201);
    const { order } = await orderRes.json();

    // Avança para preparing -> ready
    await page.request.patch(`/api/orders/${order.id}/status`, {
      data: { status: "preparing" },
    });
    await page.request.patch(`/api/orders/${order.id}/status`, {
      data: { status: "ready" },
    });

    await page.goto("/modulos/entregas-relatorios");
    const card = page.getByTestId(`delivery-card-${order.orderCode}`);
    await expect(card).toBeVisible();

    await card.getByRole("button", { name: /Despachar Entrega/i }).click();
    await expect(card.getByText("Saiu para entrega")).toBeVisible();

    await card.getByRole("button", { name: /Confirmar Entrega/i }).click();
    await expect(card.getByText("Entregue")).toBeVisible();

    await expect(page.getByTestId("metrics-total-orders")).toBeVisible();

    await page.goto("/modulos/capacidade");
    await expect(page.getByTestId("estimated-prep-minutes")).toBeVisible();
    await expect(page.getByTestId("bottleneck-badge")).toBeVisible();
  });
});
