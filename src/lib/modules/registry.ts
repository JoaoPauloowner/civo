export type ModuleStatus = "planned" | "foundation_ready" | "implemented";

export interface SystemModule {
  number: number;
  slug: string;
  title: string;
  summary: string;
  plannedStage: string;
  status: ModuleStatus;
  scopeItems: string[];
}

export const SYSTEM_MODULES: SystemModule[] = [
  {
    number: 1,
    slug: "estabelecimento",
    title: "Gestão do estabelecimento",
    summary: "Horários, usuários, permissões, endereço, taxas e configurações.",
    plannedStage: "Etapa 2.1 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Cadastro completo do estabelecimento (Etapa 2.1 — Ativo)",
      "Cadastro e autenticação de usuários da equipe (Etapa 2.2)",
      "Permissões por função (Etapa 2.2)",
    ],
  },
  {
    number: 2,
    slug: "cardapio",
    title: "Cardápio inteligente",
    summary:
      "Produtos, categorias, tamanhos, adicionais, combos, sabores e disponibilidade.",
    plannedStage: "Etapa 2.3 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Regras de pizzaria (tamanhos, sabores, meio a meio, bordas) — Ativo",
      "Regras de lanchonete (montagem, remoções, adicionais) — Ativo",
      "Combos, bebidas e controle de disponibilidade — Ativo",
    ],
  },
  {
    number: 3,
    slug: "loja",
    title: "Loja digital própria",
    summary: "Link de pedidos, carrinho, retirada, entrega, endereço e pagamento.",
    plannedStage: "Etapa 2.6 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Cardápio público responsivo por estabelecimento (Etapa 2.5 — Ativo)",
      "Montagem interativa de pizzas e lanches com preço em tempo real (Etapa 2.5 — Ativo)",
      "Carrinho de compras, checkout e criação persistida de pedidos (Etapa 2.6 — Ativo)",
    ],
  },
  {
    number: 4,
    slug: "atendimento-ia",
    title: "Atendimento com IA",
    summary:
      "Atendimento, sugestões, montagem de pedidos, dúvidas e transferência para humano.",
    plannedStage: "Etapa 4.1 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Simulador interno de conversas para validação — Ativo",
      "Montagem de pedidos integrada ao motor central — Ativo",
      "Importação de cardápio por foto com staging — Ativo",
    ],
  },
  {
    number: 5,
    slug: "pedidos",
    title: "Central de pedidos",
    summary:
      "Pedidos de todos os canais, histórico, pagamentos, status e acompanhamento.",
    plannedStage: "Etapa 3.1 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Recebimento unificado (loja, balcão, manual) — Ativo",
      "Controle de status e histórico por pedido — Ativo",
      "Identificadores únicos preparados para sincronização — Ativo",
    ],
  },
  {
    number: 6,
    slug: "cozinha",
    title: "Painel de cozinha",
    summary: "Fila, prioridades, estações, preparação e conclusão.",
    plannedStage: "Etapa 3.1 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Visualização de fila para forno e chapa — Ativo",
      "Atualização de preparo e conclusão — Ativo",
      "Operação otimizada para tablet e monitor — Ativo",
    ],
  },
  {
    number: 7,
    slug: "capacidade",
    title: "Inteligência operacional",
    summary:
      "Capacidade, tempo de preparo, gargalos e controle de pedidos em horário de pico.",
    plannedStage: "Etapa 3.2 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Previsão dinâmica de tempo de preparo — Ativo",
      "Alertas de gargalo em horários de pico — Ativo",
      "Controle de capacidade de produção — Ativo",
    ],
  },
  {
    number: 8,
    slug: "entregas-relatorios",
    title: "Entregas e relatórios",
    summary: "Entregadores, despacho, vendas, produtos populares e indicadores.",
    plannedStage: "Etapa 3.2 (Ativo)",
    status: "implemented",
    scopeItems: [
      "Despacho e acompanhamento de entregadores — Ativo",
      "Indicadores de vendas e produtos mais pedidos — Ativo",
      "Métricas operacionais do estabelecimento — Ativo",
    ],
  },
  {
    number: 9,
    slug: "contingencia",
    title: "Contingência e sincronização",
    summary:
      "Operação local, fila de eventos, recuperação e sincronização com a nuvem.",
    plannedStage: "Etapa 9 (estrutura iniciada na Etapa 1)",
    status: "foundation_ready",
    scopeItems: [
      "Padrão de UUIDv4 + idempotência já definido na Etapa 1",
      "Esquema de outbox de eventos preparado no PostgreSQL",
      "Sincronização ativa e testes offline previstos para a Etapa 9",
    ],
  },
];

export function getModuleBySlug(slug: string): SystemModule | undefined {
  return SYSTEM_MODULES.find((mod) => mod.slug === slug);
}
