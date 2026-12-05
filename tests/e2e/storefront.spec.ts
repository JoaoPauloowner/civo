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

test.describe("Loja digital pública (Etapa 2.5)", () => {
  test("exibe apenas itens ativos sem exigir login e calcula personalização", async ({
    page,
    browser,
  }) => {
    await loginAsAdmin(page);

    // Garante estabelecimento persistido
    const estRes = await page.request.put("/api/establishment", {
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
        minimumOrderCents: 2000,
        deliveryAreas: [{ neighborhood: "Centro", feeCents: 600, active: true }],
        isManuallyClosed: false,
        closureReason: "",
      },
    });
    expect(estRes.status()).toBe(200);

    const catRes = await page.request.post("/api/menu/categories", {
      data: {
        name: "Especiais Loja Pública",
        description: "Categoria pública",
        categoryType: "burger",
        sortOrder: 1,
        active: true,
      },
    });
    expect(catRes.status()).toBe(201);
    const { category } = await catRes.json();

    const uniqueTag = Date.now();
    const activeName = `Burger Público Ativo ${uniqueTag}`;
    const inactiveName = `Burger Oculto Inativo ${uniqueTag}`;

    const activeProdRes = await page.request.post("/api/menu/products", {
      data: {
        categoryId: category.id,
        name: activeName,
        description: "Hambúrguer artesanal",
        productType: "burger",
        basePriceCents: 2800,
        ingredients: [{ name: "Cebola", removable: true }],
        variations: [{ name: "Duplo", priceDeltaCents: 600 }],
        active: true,
      },
    });
    expect(activeProdRes.status()).toBe(201);

    const inactiveProdRes = await page.request.post("/api/menu/products", {
      data: {
        categoryId: category.id,
        name: inactiveName,
        description: "Não deve aparecer na loja",
        productType: "burger",
        basePriceCents: 3000,
      },
    });
    expect(inactiveProdRes.status()).toBe(201);
    const { product: inactiveProduct } = await inactiveProdRes.json();

    const deactivateRes = await page.request.patch(
      `/api/menu/products/${inactiveProduct.id}`,
      { data: { active: false } },
    );
    expect(deactivateRes.status()).toBe(200);

    // Abre contexto totalmente anônimo (sem cookies de sessão)
    const publicContext = await browser.newContext();
    const publicPage = await publicContext.newPage();

    try {
      await publicPage.goto("/loja");
      await expect(publicPage).toHaveURL(/\/loja\/inst-local-dev/);

      await expect(
        publicPage.getByRole("heading", { name: "CIVO Pizzaria & Lanches" }),
      ).toBeVisible();
      await expect(
        publicPage.getByTestId("storefront-open-badge"),
      ).toContainText("Aberto agora");

      await expect(publicPage.getByText(activeName)).toBeVisible();
      await expect(
        publicPage.getByText(inactiveName),
      ).toHaveCount(0);

      // Abre customização do produto, adiciona à sacola e conclui pedido
      const productCard = publicPage
        .locator("article")
        .filter({ hasText: activeName })
        .first();
      await productCard
        .getByRole("button", { name: /Adicionar ao pedido/i })
        .click();

      await expect(
        publicPage.getByTestId("product-calculated-price"),
      ).toContainText("34,00");

      await publicPage
        .getByRole("button", { name: /Adicionar à sacola/i })
        .click();

      await expect(
        publicPage.getByTestId("cart-estimated-total"),
      ).toContainText("40,00");

      await publicPage.getByPlaceholder("Ex: Maria Silva").fill("Maria E2E");
      await publicPage
        .getByPlaceholder("(11) 99999-9999")
        .fill("(11) 97777-6666");
      await publicPage.getByPlaceholder("Rua / Avenida").fill("Av. Paulista");
      await publicPage.getByPlaceholder("Número").fill("1000");
      await publicPage.getByPlaceholder("Bairro").fill("Centro");

      await publicPage
        .getByRole("button", { name: /Enviar Pedido/i })
        .click();

      await expect(
        publicPage.getByTestId("order-confirmation-card"),
      ).toBeVisible();
      await expect(
        publicPage.getByTestId("confirmed-order-code"),
      ).toContainText(/^PED-/);

      // Slug inexistente retorna 404
      const missingRes = await publicPage.request.get(
        "/api/storefront/slug-inexistente",
      );
      expect(missingRes.status()).toBe(404);
    } finally {
      await publicContext.close();
    }
  });
});
