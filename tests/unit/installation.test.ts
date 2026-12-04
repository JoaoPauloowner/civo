import { describe, expect, it } from "vitest";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getInstallationConfig,
} from "@/lib/config/installation";

describe("getInstallationConfig", () => {
  it("usa padrões seguros quando variáveis não estão definidas", () => {
    const config = getInstallationConfig({});

    expect(config.installationId).toBe("inst_local_dev");
    expect(config.establishmentName).toBe("Estabelecimento Piloto");
    expect(config.segment).toBe("misto");
    expect(config.nodeRole).toBe("cloud");
    expect(config.nodeId).toBe("node_cloud_01");
    expect(config.timezone).toBe("America/Sao_Paulo");
    expect(config.currency).toBe("BRL");
    expect(config.databaseConfigured).toBe(false);
  });

  it("lê configuração independente de uma pizzaria em nó local", () => {
    const config = getInstallationConfig({
      CIVO_INSTALLATION_ID: "pizzaria_bella_01",
      CIVO_ESTABLISHMENT_NAME: "Pizzaria Bella",
      CIVO_SEGMENT: "pizzaria",
      CIVO_NODE_ROLE: "local_contingency",
      DATABASE_URL: "postgresql://localhost:5432/civo",
    });

    expect(config.installationId).toBe("pizzaria_bella_01");
    expect(config.establishmentName).toBe("Pizzaria Bella");
    expect(config.segment).toBe("pizzaria");
    expect(config.nodeRole).toBe("local_contingency");
    expect(config.nodeId).toBe("node_local_01");
    expect(config.databaseConfigured).toBe(true);
    expect(formatSegmentLabel(config.segment)).toBe("Pizzaria");
    expect(formatNodeRoleLabel(config.nodeRole)).toBe(
      "Nó Local (Contingência)",
    );
  });

  it("faz fallback para valores válidos quando segmento ou papel são inválidos", () => {
    const config = getInstallationConfig({
      CIVO_SEGMENT: "invalido",
      CIVO_NODE_ROLE: "desconhecido",
    });

    expect(config.segment).toBe("misto");
    expect(config.nodeRole).toBe("cloud");
  });
});
