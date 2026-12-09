---
name: rda-native-design
description: Identidade visual desktop nativa do Rei do ABS (RDA Native Design). Use ao criar ou alterar UI desktop (PC) — modais, formulários, páginas de OS, campos, botões Cancelar/Salvar — para manter superfícies agrupadas, campos sem contorno, tipografia compacta e consistência com o macOS. Complementa apple-design (motion/gestos) e ui-ux-pro-max (heurísticas gerais). Não aplicar automaticamente a smartphone, tablet ou TV.
---

# RDA Native Design

Referência oficial da identidade visual **desktop (PC)** do sistema Rei do ABS.

Complementa:

- `apple-design` — motion, springs, gestos, reduced-motion.
- `ui-ux-pro-max` — heurísticas gerais de UI/UX e stacks.

**Escopo:** apenas `html[data-device='desktop']` / shell PC. Não modificar layouts de smartphone, tablet ou TV salvo pedido explícito.

## Filosofia

Transmitir software desktop nativo, moderno e profissional (inspiração macOS).

Priorize:

- Superfícies agrupadas.
- Hierarquia por tipografia e espaçamento.
- Campos sem contornos em repouso.
- Contraste equilibrado.
- Componentes compactos.
- Consistência entre telas e modais.
- Poucos elementos decorativos.
- Alta densidade sem poluição visual.

Evite:

- Bordas individuais excessivas.
- Gradientes decorativos.
- Glassmorphism exagerado.
- Sombras pesadas.
- Cabeçalhos excessivamente grandes.
- Ícones sem função.
- Textos explicativos desnecessários.
- Botões com dimensões inconsistentes.
- Aparência de interface mobile ampliada no desktop.

## Tokens

Arquivo canônico: `styles/rda-native-design.css` (variáveis `--rda-*`).

Não espalhe hexadecimais nos componentes — use `var(--rda-*)` ou classes `.rda-native-*`.

### Dark

| Token | Valor |
|-------|-------|
| Canvas | `#151517` → `--rda-canvas` |
| Surface | `#242426` → `--rda-surface` |
| Group | `#2C2C2F` → `--rda-group` |
| Input | `#363639` → `--rda-input` |
| Text primary | `#F5F5F7` → `--rda-text` |
| Text secondary | `#A1A1AA` → `--rda-text-secondary` |
| Primary action | `#007AFF` → `--rda-action` |
| Separator | branco ~6% → `--rda-separator` |

### Light

| Token | Valor |
|-------|-------|
| Canvas | `#E8E8ED` → `--rda-canvas` |
| Surface | `#FFFFFF` → `--rda-surface` |
| Group | `#F5F5F7` → `--rda-group` |
| Input | `#EAEAF0` → `--rda-input` |
| Text primary | `#1C1C1E` → `--rda-text` |
| Text secondary | `#777780` → `--rda-text-secondary` |
| Primary action | `#007AFF` → `--rda-action` |
| Separator | preto ~6% → `--rda-separator` |

Conciliar com `--app-accent` / preferências existentes: a ação primária de formulário RDA usa `--rda-action` (`#007AFF`); o destaque de marca da oficina continua em `--app-accent`.

## Geometria

| Elemento | Token / valor |
|----------|----------------|
| Modal | `--rda-radius-modal` = 17px |
| Cards / seções | `--rda-radius-card` = 12px |
| Grupos internos | `--rda-radius-group` = 11px |
| Campos | `--rda-radius-field` = 7px |
| Botões | `--rda-radius-button` = 8px |
| Altura de campo | `--rda-field-height` = 34px |
| Padding modal | `--rda-modal-pad` = 16px |
| Entre grupos | 12px |
| Entre campos | 8–12px |
| Espaçamento | múltiplos de 4px |

## Tipografia

SF Pro / `--app-font-sans` / `--app-font-display` já no projeto.

| Uso | Tamanho / peso |
|-----|----------------|
| Título de página | 26–28px, semibold/bold |
| Título do modal | 14–15px, semibold |
| Título de seção | 14px, semibold |
| Labels | 11–12px, medium |
| Valores / campos | 13px, regular/medium |
| Botões | 12–13px, semibold |
| Secundário | 11–12px |

Evite uppercase e letter-spacing excessivos.

## Campos

- Fundo sólido suave (`--rda-input`).
- Sem borda em repouso.
- Labels externas acima.
- Padding horizontal 10–12px.
- Foco: anel azul discreto (`--rda-action`).
- Estados error / disabled / readonly claros.

Agrupe campos relacionados em `--rda-group` com radius 11px.

## Botões de formulário

Cancelar e Salvar **exatos**:

- 108 × 34px, radius 8px, font 12–13px / 600, gap 8px.

Salvar: fundo `--rda-action`, texto branco, sem borda/gradiente.  
Cancelar: fundo neutro do tema, texto primary.  
Loading **não** altera dimensões.  
Destrutivo: vermelho só para exclusão real.

Componente: `RdaNativeFormActions` / `RdaNativeButton`.

## Estrutura de modal desktop

1. Cabeçalho ~46px, título à esquerda, X circular à direita.
2. Body com padding 16px e grupos suaves.
3. Footer fixo com Cancelar | Salvar à direita quando houver ações.
4. Largura conforme conteúdo; scroll interno; respeitar viewport.
5. Sem avatares/ilustrações decorativas sem função.

Componentes: `RdaNativeModal`, `RdaNativeModalHeader`, `RdaNativeModalBody`, `RdaNativeModalFooter`, `RdaNativeSection`, `RdaNativeFieldGroup`, `RdaNativeInput`, `RdaNativeTextarea`.

## Motion

- Abertura ~200ms, fechamento ~160ms.
- Opacidade + translateY ~6px.
- Sem bounce/overshoot.
- Respeitar `prefers-reduced-motion`.
- Preservar Metro Turnstile e animações de notificações.

Tokens: `--rda-modal-open-ms`, `--rda-modal-close-ms`, `--rda-modal-ease`.

## Fluxo de trabalho do agente

1. Confirmar que a tarefa é **desktop/PC**.
2. Ler esta skill + tokens em `styles/rda-native-design.css`.
3. Preferir componentes em `components/rdaNative/` antes de inventar markup.
4. Não alterar backend, APIs, permissões ou regras de negócio.
5. Não migrar smartphone/tablet/TV neste padrão.
6. Não inventar campos/abas/funcionalidades.

## Primeira implantação (referência)

- Modal **Dados da ficha** (Pátio PC) — primeiro modal oficial RDA Native.
- Página desktop da OS do Pátio — superfícies/campos alinhados aos tokens, sem mudar estrutura operacional.
