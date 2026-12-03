# DESIGN.md — No Excuses

Fonte da verdade: `src/index.css` (variáveis CSS em `:root` e `:root[data-tema='escuro']`). Este ficheiro descreve as decisões; **as páginas usam os nomes das variáveis, nunca valores soltos**. Direção herdada do que já existe (inspirada em valorfinal.com.br: branco, Inter, azul); **não foi comparada com sites reais via UXKIN** (ferramenta não ligada).

## Sensação
Disciplina sem agressividade: limpo, direto, muito legível no telemóvel. Tom da copy: tu, PT-PT, frases curtas, sem gritar.

## Cor (claro / escuro)
| Papel | Variável | Claro | Escuro |
|---|---|---|---|
| Fundo | `--bg` | #ffffff | #172033 |
| Superfície (cartões) | `--surface` | #f9fafb | #0e1522 |
| Texto | `--text` | #111827 | #f1f5f9 |
| Texto secundário | `--muted` | #6b7280 | #a3afc2 |
| Bordas | `--border` | #e5e7eb | #2c3a52 |
| Ação principal (botões, links) | `--primary` / `--primary-hover` | #2563eb / #1d4ed8 | #60a5fa / #93c5fd |
| Fundo suave da ação | `--primary-soft` | #eff6ff | #1b2f4f |
| Texto sobre a ação | `--primary-on` | #ffffff | #0b1220 |
| Acento único: streak/XP | `--amber*` | #f59e0b | #f59e0b |
| Sucesso / erro | `--success*` / `--danger*` | ver CSS | ver CSS |
| Boneco | `--b-*` | azuis | azuis claros |
Regras: um só acento (âmbar) e só para streak/XP; **toda a cor nova entra nos dois temas**; contraste ≥ 4,5:1 (o axe corre no CI em claro e escuro). Animações só de posição/tamanho, nunca opacidade.

## Tipografia
Inter (`--font`, variável). Corpo ≥ 16 px; linhas ≤ 75 caracteres. Títulos em negrito, sem gradientes no texto.

## Forma e profundidade
`--radius-card` 12 px, `--radius-cta` 16 px, `--radius-chip` 999 px. Sombras `--shadow-md` e `--shadow-lg` só em sobreposições; cartões com borda, não com sombra.

## Componentes existentes (reutilizar, não recriar)
`.cta` (botão principal), `.btn` / `.btn--ghost`, `.segmented`, `.page-title` / `.page-lead`, `.muted`, `.alert`, `.wordmark`, cartões `--surface` com borda. Ícones: **lucide-react** apenas (sem emojis como ícones).

## Imagens
Sem fotografias de stock nem ficheiros externos (a CSP só permite o próprio site). A assinatura visual é o **boneco animado** (`src/boneco/`), desenhado em SVG pelo próprio site. Capturas reais da app só se forem do próprio produto.

## Evitar
Gradientes roxo-azul, vidro fosco em tudo, três cartões idênticos, emojis como ícones, números/testemunhos/logos inventados.
