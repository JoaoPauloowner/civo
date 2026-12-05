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

test.describe("Central de Pedidos e Cozinha (Etapa 3.1)", () => {
  test("pedido criado na loja aparece na central, é confirmado e avança na cozinha", async ({
    page,
  }) => {
    await loginAsAdmin(page);

    // Garante estabelecimento aberto 24h para o teste
    await page.request.put("/api/establishment", {
      data: {
        tradeName: "CIVO Pizzaria & Lanches",
        legalName: "CIVO Alimentos LTDA",
        documentNumber: "12345678000199",
        phone: "(11) 99999-0000",
        address: {
          zipCode: "01001-000",
          street: "Rua Central",
          number: "100",
          neighborhood: "Centro",
          city: "São Paulo",
          state: "SP",
          complement: "",
        },
        operatingHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({
          dayOfWeek,
          label: `Dia ${dayOfWeek}`,
          enabled: true,
          openTime: "00:00",
          closeTime: "23:59",
        })),
        defaultPrepMinutes: 30,
        pickupEnabled: true,
        deliveryEnabled: true,
        defaultDeliveryFeeCents: 600,
        minimumOrderCents: 1000,
        deliveryAreas: [],
        isManuallyClosed: false,
        closureReason: "",
      },
    });

    const catRes = await page.request.post("/api/menu/categories", {
      data: {
        name: `Lanches KDS ${Date.now()}`,
        categoryType: "burger",
        sortOrder: 1,
      },
    });
    expect(catRes.status()).toBe(201);
    const { category } = await catRes.json();

    const prodRes = await page.request.post("/api/menu/products", {
      data: {
        categoryId: category.id,
        name: "X-Cozinha Especial",
        productType: "burger",
        basePriceCents: 3200,
        ingredients: [{ name: "Cebola", removable: true }],
      },
    });
    expect(prodRes.status()).toBe(201);
    const { product } = await prodRes.json();

    // Cria pedido via endpoint público da loja
    const orderRes = await page.request.post(
      "/api/storefront/inst-local-dev/orders",
      {
        data: {
          customerName: "Carlos KDS",
          customerPhone: "(11) 96666-5555",
          fulfillmentType: "pickup",
          paymentMethod: "pix",
          notes: "Caprichar no molho",
          items: [
            {
              kind: "burger",
              productId: product.id,
              removedIngredients: ["Cebola"],
              quantity: 1,
            },
          ],
        },
      },
    );
    expect(orderRes.status()).toBe(201);
    const { order } = await orderRes.json();

    // Acessa Central de Pedidos e confirma o pedido
    await page.goto("/modulos/pedidos");
    const orderCard = page.getByTestId(`order-card-${order.orderCode}`);
    await expect(orderCard).toBeVisible();
    await expect(
      page.getByTestId(`order-status-${order.orderCode}`),
    ).toHaveText("Recebido");

    await orderCard.getByRole("button", { name: "Confirmar" }).click();
    await expect(
      page.getByTestId(`order-status-${order.orderCode}`),
    ).toHaveText("Confirmado");

    // Acessa Painel de Cozinha e avança preparo -> pronto
    await page.goto("/modulos/cozinha");
    const kitchenCard = page.getByTestId(`kitchen-order-${order.orderCode}`);
    await expect(kitchenCard).toBeVisible();
    await expect(kitchenCard).toContainText("Sem: Cebola");

    await kitchenCard
      .getByRole("button", { name: "Iniciar Preparo" })
      .click();
    await expect(
      page
        .getByTestId("kitchen-col-preparing")
        .getByTestId(`kitchen-order-${order.orderCode}`),
    ).toBeVisible();

    await page
      .getByTestId(`kitchen-order-${order.orderCode}`)
      .getByRole("button", { name: "Marcar Pronto" })
      .click();

    await expect(
      page
        .getByTestId("kitchen-col-ready")
        .getByTestId(`kitchen-order-${order.orderCode}`),
    ).toBeVisible();

    // Recarrega e confirma persistência
    await page.reload();
    await expect(
      page
        .getByTestId("kitchen-col-ready")
        .getByTestId(`kitchen-order-${order.orderCode}`),
    ).toBeVisible();
  });
});
