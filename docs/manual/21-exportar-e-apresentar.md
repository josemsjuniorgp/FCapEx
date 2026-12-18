# 21. Exportar e apresentar

**Para que serve:** levar os resultados do FCapEx para fora do sistema: o **Excel do estudo** (um por alternativa) e o **Excel da Carteira** (todos os estudos, com a ordem e o orçamento), para conferir, anexar a um relatório ou apresentar ao comitê de investimento.
**Quem faz:** quem vê a tela exporta. O Excel do estudo está disponível a **todos os papéis**; o da Carteira, a **Administrador** e **Gerência**.
**Quanto tempo leva:** 5 minutos para exportar; 30 minutos a mais para montar uma apresentação.
**Antes de começar:** o estudo (ou a carteira) com os números que você quer apresentar, já conferidos ([capítulos 17 a 20](17-resultados.md)).
**Depois deste capítulo:** você exporta os dois relatórios, sabe o que há em cada aba da planilha e tem um roteiro para apresentar a decisão.

> Os arquivos do exemplo foram gerados pelo roteiro automático do manual, que **abre cada planilha e confere os nomes das abas**.
>
> **Quando o botão Exportar Excel fica desligado.** Em duas situações o sistema não deixa baixar: a empresa está **congelada** pela equipe do FCapEx, ou o plano foi contratado por **pessoa física** e ainda não passaram os **7 dias** de desistência. Em ambos os casos, o texto ao passar o mouse sobre o botão diz o motivo e, no segundo, a data de liberação (a página **Plano** também mostra).
>
> **⚠️ Relatório em PDF.** O sistema **ainda não** gera relatório em PDF do estudo (a tela **Relatório** mostra *"Relatório em PDF: próxima etapa"*). Por enquanto, a apresentação é montada a partir do Excel e das telas.

---

## 1. Excel do estudo

1. Abra o estudo e vá à aba **Relatório**.
2. Clique em **Exportar Excel**.

![Aba Relatório do estudo](img/21-01-relatorio.png)

O arquivo se chama **`Viabilidade_<nome da alternativa>.xlsx`**. No exemplo, *Viabilidade_Alternativa base.xlsx*.

### 1.1 As abas

| Aba | O que tem |
|---|---|
| **Resumo** | Os indicadores (VPL, TIR, taxa, payback simples e descontado, CapEx, reinvestimentos, OpEx e receita de ano cheio, custo do ciclo de vida) e a tabela dos **cenários** (pessimista, base, otimista) |
| **Premissas** | Ano 1, anos de obra e de operação, taxa, IR + CSLL, depreciação, valor residual, rampa, **incentivo fiscal** e **paradas recorrentes** |
| **CapEx** | Os Mapas de Preços (com o Total geral), o adicional, o **desembolso por ano de obra** e os reinvestimentos e paradas. No regime **nominal** ([capítulo 16](16-capex-receitas-e-opex-do-estudo.md)), uma linha **Escalation e câmbio** entra antes do total. Com o desconto na data média do gasto, o Resumo mostra o **momento médio do gasto** e as Premissas registram a opção |
| **OpEx** | Todas as linhas de OpEx do estudo, com fixo ou variável, quantidade, preço, reajuste, origem do preço e valor do 1º ano cheio |
| **Receitas** (ou **Economias**) | As linhas de receita (ou economia), com preço, dedução e reajuste |
| **Fluxo de caixa** | O fluxo **ano a ano**: receita, OpEx, EBITDA, depreciação, IR, alíquota, CapEx, caixa, acumulado, descontado e a parada do ano |
| **Sensibilidade** | O tornado: o VPL em cada lado de cada premissa, em ordem de amplitude |

**Excel do Mapa de Preços: quadro de escalation.** Quando o Mapa tem escalation ou efeito cambial, a aba **Resumo** do Excel do Mapa ganha o **Quadro de custo: custo-base + contingência + escalation** (custo-base = Total parcial; contingência = a provisão de engenharia; escalation; efeito cambial; total com escalation) e as tabelas **Escalation por pacote** e **Escalation por Área**, com custo-base, contingência, escalation, efeito cambial e total com escalation de cada grupo. Sem escalation nem efeito cambial, o Resumo fica como antes.

Cada aba tem um cabeçalho com o **nome do estudo**, a **empresa** e a **data e hora da exportação**.

### 1.2 O que a planilha **não** faz

- **Os valores são números, não fórmulas.** O Excel é um **retrato** do estudo na hora da exportação. Mudou uma premissa no sistema? Exporte de novo.
- **A aba Fluxo de caixa mostra o OpEx e o IR com sinal negativo**, como saídas.
- **Valores em moeda de hoje**, como o estudo.

---

## 2. Excel da Carteira

1. Abra **Carteira de Investimentos**.
2. Confira o **orçamento**, a **taxa de comparação** e as **decisões** ([capítulo 20](20-carteira-de-investimentos.md)): a planilha sai **exatamente como a tela**.
3. Clique em **Exportar Excel** (o botão fica ao lado de **Novo estudo**).

O arquivo se chama **`Carteira_AAAA-MM-DD.xlsx`** (a data do dia).

| Aba | O que tem |
|---|---|
| **Ranking** | Todos os estudos na ordem do IL: **#**, projeto, alternativa, tipo, CapEx, VP do CapEx, VPL, **IL**, TIR, taxa, classe AACE, % de preço firme, partida e **situação** (financiado, sem orçamento e quanto estoura, alternativa, VPL negativo, excluído). No fim, o **CapEx e o VPL da carteira financiada** |
| **Orçamento por ano** | Por ano-calendário: **orçamento**, **usado**, **folga** e **% usado** |
| **CapEx por ano** | O CapEx de **cada estudo em cada ano-calendário** |

O cabeçalho da planilha diz se a comparação usou a **taxa de cada estudo** ou uma **taxa única**, e lembra que *IL = VPL ÷ VP do CapEx*.

---

## 3. Roteiro para apresentar a decisão

Uma boa apresentação ao comitê responde, nesta ordem, a cinco perguntas. O FCapEx tem a resposta de cada uma:

| Pergunta | De onde vem |
|---|---|
| **1. O que estamos propondo e quanto custa?** | **Resumo** (CapEx) e **CapEx** do Excel do estudo; classe e maturidade do orçamento ([capítulo 10](10-maturidade-e-classe-aace.md)) |
| **2. Vale a pena?** | **VPL, TIR, payback** e **índice de lucratividade** ([capítulo 17](17-resultados.md)) |
| **3. O que pode dar errado?** | **Tornado** e **cenários** ([capítulo 18](18-risco-e-cenarios.md)), na aba **Sensibilidade** e no **Resumo** |
| **4. Há alternativa melhor?** | **Comparar alternativas** ([capítulo 18](18-risco-e-cenarios.md)) |
| **5. Cabe no orçamento e em que ordem?** | **Carteira** (ranking, orçamento por ano, combinação) ([capítulo 20](20-carteira-de-investimentos.md)) |

### 3.1 Dicas

- **Mostre o resultado com a margem de segurança**, e não só o caso base. No exemplo: *"VPL de R$ 10,7 mi, mas o preço pode cair só 10% antes de o VPL chegar a zero"*.
- **Diga de onde vêm as premissas.** O campo **Observações** do estudo e a coluna **Origem do preço** existem para isso.
- **Mostre o que ficou de fora.** *"Sem orçamento: Pátio de estocagem, VPL de R$ 4,65 mi"* ajuda a diretoria a decidir se amplia o orçamento.
- **Guarde o arquivo da decisão.** O Excel é o retrato do que foi apresentado. Registre a data e as premissas na pasta do projeto.
- **Revisões do orçamento.** Antes de apresentar, emita a **revisão** do Mapa ([capítulo 11](11-revisoes-comparacao-e-saidas.md)), para o CapEx apresentado ficar **congelado** e rastreável.

---

## O que observar

- **A exportação é um retrato.** Não atualiza sozinha. Confira a **hora** no cabeçalho.
- **O Excel da carteira reflete a tela**: filtro de cliente, orçamento, taxa única e decisões (forçar ou excluir) entram como estão.
- **Valores reais.** Se alguém na reunião perguntar *"isso é em reais de quando?"*: **de hoje**, sem inflação.
- **O nome do arquivo vem do nome do estudo.** Nomes de estudo com caracteres como `/ \ : * ? " < > |` têm esses caracteres trocados por hífen.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| O botão **Exportar Excel** da Carteira está cinza | Não há estudos na carteira (ou no filtro de cliente escolhido) | Crie estudos ou troque o filtro |
| A planilha não tem as paradas ou o incentivo | Não estavam ligados na hora da exportação | Ligue-os e exporte de novo ([capítulo 19](19-incentivo-e-paradas.md)) |
| Os números da planilha diferem da tela | A planilha é um retrato antigo | Exporte de novo |
| Procuro o relatório em PDF | O recurso ainda não existe | Use o Excel e as telas ([seção 3](#3-roteiro-para-apresentar-a-decisão)) |
| Não vejo **Exportar Excel** na Carteira | Seu papel não vê a Carteira | Peça a um Administrador ou à Gerência |

## Veja também

- Capítulo anterior: [20. Carteira de Investimentos](20-carteira-de-investimentos.md). Próximo: [22. Roteiros e boas práticas](22-roteiros-e-boas-praticas.md).
- Também: [11. Revisões, comparação e saídas](11-revisoes-comparacao-e-saidas.md) (o Excel do Mapa de Preços).
