# Padrão de Identificação e Futura Sincronização (Nuvem ↔ Nó Local)

> **Importante:** na Etapa 1, definimos os contratos de identificação, o envelope de eventos e a tabela de outbox. A sincronização ativa e a operação offline completa serão implementadas e testadas na **Etapa 9**.

## 1. Padrão de Identificação Única

Para permitir que o **nó na nuvem** e o **nó local de contingência** criem pedidos e eventos sem colisão mesmo quando desconectados:

1. **Chave primária global (`UUIDv4`):**
   - Gerada via `generateGlobalId()` (`crypto.randomUUID()`).
   - Nunca usamos sequências numéricas globais (`SERIAL`/`AUTO_INCREMENT`) como chave primária de pedidos ou eventos.
2. **Identificação do nó de origem (`originNodeId`):**
   - Cada instância conhece seu `CIVO_NODE_ID` (ex.: `node_cloud_01` ou `node_local_01`).
3. **Código curto de cozinha/atendimento (`formatNodeOrderCode`):**
   - Para leitura humana e impressão na cozinha sem conflito visual, o código curto inclui o prefixo do nó:
     - Nuvem: `C1-0001`, `C1-0002`...
     - Local: `L1-0001`, `L1-0002`...
4. **Chave de idempotência (`idempotencyKey`):**
   - Formato determinístico: `<originNodeId>:<entityType>:<aggregateId>:<action>[:sequence]`.
   - Garante que reenvios por instabilidade de rede ou replay da fila não dupliquem pedidos nem eventos (`UNIQUE` na tabela `sync_outbox_events`).

## 2. Envelope de Eventos e Tabela Outbox

Toda mutação relevante para a operação gerará um registro em `sync_outbox_events` (`db/migrations/001_foundation.sql`) seguindo a interface `DomainEvent` (`src/lib/sync/events.ts`):

- `eventId` (UUIDv4)
- `installationId`
- `originNodeId`
- `aggregateType` (`order`, `menu`, `establishment`, `kitchen`, `delivery`)
- `aggregateId` (UUIDv4)
- `eventType` (ex.: `order.created`, `order.status_changed`)
- `schemaVersion` (`1`)
- `occurredAt` (ISO-8601 UTC)
- `idempotencyKey` (única)
- `payload` (JSONB)
- `syncStatus` (`pending`, `synced`, `conflict`, `failed`)

## 3. Como a sincronização funcionará na Etapa 9

1. **Operação normal (online):**
   - O nó principal na nuvem processa pedidos e publica deltas/snapshots de cardápio e configurações para o nó local manter uma cópia atualizada.
2. **Queda de internet (contingência interna):**
   - Os dispositivos na rede Wi-Fi/local do estabelecimento apontam para o servidor local (`CIVO_NODE_ROLE=local_contingency`).
   - Pedidos internos (balcão/telefone/salão) e atualizações de cozinha continuam funcionando e gravam eventos com `sync_status = 'pending'` na outbox local.
3. **Retorno da internet (reconciliação):**
   - O worker de sincronização do nó local envia os eventos `pending` em ordem cronológica (`occurred_at ASC`) para a API da nuvem.
   - A nuvem valida `installationId` e `idempotencyKey`: eventos já processados são ignorados com segurança (idempotência).
   - **Regras de conflito previstas:**
     - **Pedidos novos:** nunca colidem porque usam `UUIDv4` + código por nó (`L1-*` vs `C1-*`).
     - **Cardápio e preços:** a nuvem é a fonte de verdade administrativa (nuvem prevalece sobre alterações conflitantes de catálogo).
     - **Mudanças de status de pedido:** registradas por eventos ordenados por timestamp e estado terminal (ex.: `cancelado` ou `concluido` exige registro de conflito para revisão se houver divergência simultânea).

## 4. Limitações explícitas do modo offline

- **WhatsApp / Atendimento por IA externa, pagamentos online (PIX/cartão via gateway) e pedidos recebidos pela internet** dependem de conectividade externa e **não funcionam offline**.
- A contingência protege a **operação interna** do estabelecimento (atendimento local e painel de cozinha).
