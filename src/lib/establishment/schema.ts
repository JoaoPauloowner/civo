export interface EstablishmentAddress {
  zipCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export interface OperatingDaySchedule {
  dayOfWeek: number; // 0 = Domingo ... 6 = Sábado
  label: string;
  enabled: boolean;
  openTime: string; // HH:MM
  closeTime: string; // HH:MM
}

export interface DeliveryArea {
  neighborhood: string;
  feeCents: number;
  active: boolean;
}

export interface EstablishmentProfileInput {
  tradeName: string;
  legalName: string;
  documentNumber: string;
  phone: string;
  address: EstablishmentAddress;
  operatingHours: OperatingDaySchedule[];
  defaultPrepMinutes: number;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  defaultDeliveryFeeCents: number;
  minimumOrderCents: number;
  deliveryAreas: DeliveryArea[];
  isManuallyClosed: boolean;
  closureReason: string;
}

export interface EstablishmentProfile extends EstablishmentProfileInput {
  installationId: string;
  persisted: boolean;
  updatedAt: string | null;
}

export const WEEKDAY_LABELS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

export function createDefaultOperatingHours(): OperatingDaySchedule[] {
  return WEEKDAY_LABELS.map((label, dayOfWeek) => ({
    dayOfWeek,
    label,
    enabled: dayOfWeek !== 1, // exemplo padrão: fecha segunda, abre terça a domingo
    openTime: "18:00",
    closeTime: "23:30",
  }));
}

export function createDefaultEstablishmentInput(
  defaultTradeName = "Estabelecimento Piloto",
): EstablishmentProfileInput {
  return {
    tradeName: defaultTradeName,
    legalName: "",
    documentNumber: "",
    phone: "",
    address: {
      zipCode: "",
      street: "",
      number: "",
      complement: "",
      neighborhood: "",
      city: "",
      state: "",
    },
    operatingHours: createDefaultOperatingHours(),
    defaultPrepMinutes: 35,
    pickupEnabled: true,
    deliveryEnabled: true,
    defaultDeliveryFeeCents: 600,
    minimumOrderCents: 2000,
    deliveryAreas: [],
    isManuallyClosed: false,
    closureReason: "",
  };
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: Record<string, string>;
}

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function validateEstablishmentInput(
  raw: unknown,
): ValidationResult<EstablishmentProfileInput> {
  const errors: Record<string, string> = {};
  if (!raw || typeof raw !== "object") {
    return {
      ok: false,
      errors: { form: "Dados do estabelecimento inválidos." },
    };
  }

  const input = raw as Record<string, unknown>;

  const tradeName = String(input.tradeName ?? "").trim();
  if (tradeName.length < 2) {
    errors.tradeName = "Nome comercial deve ter ao menos 2 caracteres.";
  }

  const legalName = String(input.legalName ?? "").trim();
  const documentNumber = String(input.documentNumber ?? "").trim();
  const docDigits = documentNumber.replace(/\D/g, "");
  if (docDigits.length > 0 && docDigits.length !== 11 && docDigits.length !== 14) {
    errors.documentNumber =
      "CPF/CNPJ deve conter 11 (CPF) ou 14 (CNPJ) dígitos.";
  }

  const phone = String(input.phone ?? "").trim();
  const phoneDigits = phone.replace(/\D/g, "");
  if (phoneDigits.length < 8) {
    errors.phone = "Telefone deve conter ao menos 8 dígitos.";
  }

  const rawAddress = (input.address ?? {}) as Record<string, unknown>;
  const address: EstablishmentAddress = {
    zipCode: String(rawAddress.zipCode ?? "").trim(),
    street: String(rawAddress.street ?? "").trim(),
    number: String(rawAddress.number ?? "").trim(),
    complement: String(rawAddress.complement ?? "").trim(),
    neighborhood: String(rawAddress.neighborhood ?? "").trim(),
    city: String(rawAddress.city ?? "").trim(),
    state: String(rawAddress.state ?? "").trim().toUpperCase().slice(0, 2),
  };

  if (address.street.length < 2) {
    errors["address.street"] = "Informe o logradouro (rua/avenida).";
  }
  if (address.neighborhood.length < 2) {
    errors["address.neighborhood"] = "Informe o bairro.";
  }
  if (address.city.length < 2) {
    errors["address.city"] = "Informe a cidade.";
  }

  const defaultPrepMinutes = Number(input.defaultPrepMinutes);
  if (
    !Number.isInteger(defaultPrepMinutes) ||
    defaultPrepMinutes < 5 ||
    defaultPrepMinutes > 240
  ) {
    errors.defaultPrepMinutes =
      "Tempo estimado padrão deve ser um inteiro entre 5 e 240 minutos.";
  }

  const pickupEnabled = Boolean(input.pickupEnabled);
  const deliveryEnabled = Boolean(input.deliveryEnabled);
  if (!pickupEnabled && !deliveryEnabled) {
    errors.fulfillment =
      "Ative ao menos uma modalidade: retirada ou entrega.";
  }

  const defaultDeliveryFeeCents = Number(input.defaultDeliveryFeeCents ?? 0);
  if (
    !Number.isInteger(defaultDeliveryFeeCents) ||
    defaultDeliveryFeeCents < 0
  ) {
    errors.defaultDeliveryFeeCents =
      "Taxa de entrega padrão não pode ser negativa.";
  }

  const minimumOrderCents = Number(input.minimumOrderCents ?? 0);
  if (!Number.isInteger(minimumOrderCents) || minimumOrderCents < 0) {
    errors.minimumOrderCents = "Valor mínimo do pedido não pode ser negativo.";
  }

  const rawHours = Array.isArray(input.operatingHours)
    ? input.operatingHours
    : [];
  if (rawHours.length !== 7) {
    errors.operatingHours =
      "Os horários de funcionamento devem cobrir os 7 dias da semana.";
  }

  const operatingHours: OperatingDaySchedule[] = rawHours.map((item, idx) => {
    const row = (item ?? {}) as Record<string, unknown>;
    const dayOfWeek = Number(row.dayOfWeek ?? idx);
    const enabled = Boolean(row.enabled);
    const openTime = String(row.openTime ?? "18:00").trim();
    const closeTime = String(row.closeTime ?? "23:30").trim();

    if (enabled) {
      if (!TIME_REGEX.test(openTime) || !TIME_REGEX.test(closeTime)) {
        errors[`operatingHours.${idx}`] =
          `Horário inválido em ${WEEKDAY_LABELS[idx] ?? `dia ${idx}`}. Use HH:MM.`;
      } else if (openTime >= closeTime) {
        errors[`operatingHours.${idx}`] =
          `Em ${WEEKDAY_LABELS[idx] ?? `dia ${idx}`}, a abertura deve ser anterior ao fechamento.`;
      }
    }

    return {
      dayOfWeek,
      label: WEEKDAY_LABELS[dayOfWeek] ?? `Dia ${dayOfWeek}`,
      enabled,
      openTime,
      closeTime,
    };
  });

  const rawAreas = Array.isArray(input.deliveryAreas)
    ? input.deliveryAreas
    : [];
  const deliveryAreas: DeliveryArea[] = rawAreas.map((item, idx) => {
    const row = (item ?? {}) as Record<string, unknown>;
    const neighborhood = String(row.neighborhood ?? "").trim();
    const feeCents = Number(row.feeCents ?? 0);
    const active = row.active === undefined ? true : Boolean(row.active);

    if (neighborhood.length < 2) {
      errors[`deliveryAreas.${idx}`] =
        "Nome do bairro/região atendida deve ter ao menos 2 caracteres.";
    }
    if (!Number.isInteger(feeCents) || feeCents < 0) {
      errors[`deliveryAreas.${idx}`] =
        "Taxa do bairro deve ser um valor em centavos maior ou igual a zero.";
    }

    return { neighborhood, feeCents, active };
  });

  const isManuallyClosed = Boolean(input.isManuallyClosed);
  const closureReason = String(input.closureReason ?? "").trim();

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      tradeName,
      legalName,
      documentNumber,
      phone,
      address,
      operatingHours,
      defaultPrepMinutes,
      pickupEnabled,
      deliveryEnabled,
      defaultDeliveryFeeCents,
      minimumOrderCents,
      deliveryAreas,
      isManuallyClosed,
      closureReason,
    },
  };
}
