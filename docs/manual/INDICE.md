# Manual do FCapEx — índice (rascunho para aprovação)

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Formato:** Markdown no repositório (`docs/manual/`) → página de Ajuda dentro do app (com busca e links "?" em cada tela) + PDF.
**Fio condutor:** um projeto fictício completo (o kit de teste que já temos), usado em todos os capítulos e reunido no Anexo A.
**Capturas de tela:** geradas pelos testes automáticos, para o manual acompanhar o sistema quando a tela mudar.

## Como cada capítulo é escrito
Para que serve · Quem faz (papel) · Antes de começar · Passo a passo (com telas) · O que observar · Erros comuns · Veja também (módulo do curso).

## Trilhas de leitura por perfil
| Perfil | Capítulos |
|---|---|
| Orçamentista | 1–11 (e 22–24) |
| Engenheiro de custos | 1–14 e 22–24 |
| Analista de investimentos | 1–5, 12–21 |
| Gestor | 1, 3, 4, 17, 20, 21 (leitura rápida: "como ler os resultados") |

---

## Parte A — Começando
1. **O que é o FCapEx e como ele pensa** — do orçamento à decisão de investimento; mapa das telas; os 4 elementos (cliente › projeto › Mapa de Preços › estudo); quem faz o quê.
2. **Primeiros passos** — criar conta, confirmar o e-mail, "esqueci minha senha", criar a empresa, o menu lateral, Termos e Privacidade.
3. **Equipe e permissões** — papéis (Administrador, Orçamentista, Gerência, Somente leitura), convidar por e-mail, "convite pendente", o que cada papel pode alterar.
4. **Clientes e projetos** — criar cliente e projeto, fase e classe AACE, data de partida, o espaço do projeto e suas abas.
5. **Padrões da empresa e parâmetros do projeto** — moedas e câmbio, tributos, fretes, BDIs; "padrão da empresa" × "do projeto"; copiar de outro projeto.

## Parte B — CapEx (Mapas de Preços)
6. **Biblioteca e importação da PQ** — enviar o Excel, escolher a aba, cabeçalho, títulos, linhas com quantidade zero, acrescentar × substituir, Documento de Origem.
7. **Criar um Mapa de Preços** — código, os três modelos (Mapa Padrão, Importar modelo, Montar no sistema), colunas.
8. **A grade de trabalho** — editar células, inserir/excluir itens, títulos, gerenciar colunas, filtros estilo Excel, larguras, desfazer/refazer, totais e indicadores "FILTRADO".
9. **Do preço unitário ao total geral** — moeda e câmbio, tipo de trabalho e natureza, fretes, BDI, tributos linha a linha, provisão, a coluna Check e a fórmula completa.
10. **Maturidade e classe AACE** — origem do preço, meta por classe, aderência, a página Maturidade.
11. **Revisões, comparação e saídas** — emitir revisão, comparar revisões, excluir uma PQ, exportar o Excel do Mapa.

## Parte C — OpEx e cronograma
12. **OpEx do projeto** — orçamentos de OpEx, a grade, fixo × variável, grupo de custo e área, escolher os orçamentos no estudo.
13. **Os montadores** — mão de obra (cargos, turnos, encargos), frota e equipamentos (ativo, locação, diesel, manutenção), energia elétrica (cargas, fator de demanda, MWh).
14. **Cronograma** — EAP, atividades e marcos, dependências, caminho crítico, custo vindo das Áreas do Mapa, desembolso por ano, aplicar aos estudos.

## Parte D — Decisão de investimento
15. **Criar o estudo (Modelo de Negócio)** — tipo (com receita × redução de custo), horizonte, anos de obra e operação, rampa, taxa, IR, depreciação.
16. **CapEx, receitas e OpEx do estudo** — Mapas escolhidos e CapEx adicional, desembolso, receitas ou economias, OpEx adicional.
17. **Resultados** — VPL, TIR, payback, IL, fluxo ano a ano, quadro de custo por tonelada, ano de transição, como ler cada indicador.
18. **Risco e cenários** — tornado, cenários pessimista/otimista, comparar alternativas.
19. **Incentivo fiscal e paradas de manutenção** — incentivo de IR (quando começa, quanto reduz), reinvestimentos pontuais e recorrentes, CapEx de sustentação × despesa.
20. **Carteira de Investimentos** — ranking por IL, orçamento por ano-calendário, decisões (forçar/excluir), "existe combinação melhor", taxa única para comparar.
21. **Exportar e apresentar** — Excel do estudo e da carteira, o que cada aba traz.

## Parte E — Apoio
22. **Roteiros e boas práticas** — checklists: "novo orçamento do zero", "revisar um orçamento recebido", "preparar um estudo para o comitê".
23. **Perguntas frequentes e solução de problemas** — mensagens de erro, Check incompleto ou com erro, câmbio faltando, alíquotas ≥ 100%, estudo sem resultado.
24. **Glossário e atalhos**.

## Anexos
- **A. Caso completo passo a passo** (projeto fictício, do cadastro à carteira, com os números esperados).
- **B. Fórmulas do sistema** (cálculo de linha, BDI, fluxo de caixa, IL).
- **C. Limites do modelo** — o que o FCapEx **não** faz hoje (ex.: compensação de prejuízo fiscal, capital de giro, financiamento do projeto, simulação de Monte Carlo).

## Capítulo-piloto proposto
Capítulo 2 (**Primeiros passos**), por ser o início do início e exercitar o estilo completo (telas, passo a passo, erros comuns).
