# 11. Revisões, comparação e saídas

**Para que serve:** registrar versões do orçamento (as **revisões**), mostrar o que mudou de uma para outra, tirar linhas de uma PQ inteira de uma vez e levar o Mapa para o **Excel**.
**Quem faz:** **Administrador** e **Orçamentista** emitem revisões, excluem PQs e excluem o Mapa. **Todos os papéis** (inclusive Gerência e Somente leitura) comparam revisões e exportam o Excel.
**Quanto tempo leva:** 20 minutos.
**Antes de começar:** ter um Mapa com itens calculados ([capítulo 9](09-do-preco-ao-total-geral.md)).
**Depois deste capítulo:** você sabe quando emitir uma revisão, o que ela congela (inclusive câmbio, tributos e fretes), como ler a tela de comparação, como excluir uma PQ importada por engano e o que há dentro do arquivo Excel.

> O exemplo continua sendo a **Planta de Britagem** (FEL 2, Classe 4). Os números foram conferidos por teste automático.

---

## 1. O que é uma revisão

Todo Mapa de Preços nasce na **Rev 0**, **em edição**. Enquanto ela está em edição, você altera à vontade. **Emitir** a revisão é tirar uma **fotografia oficial** do orçamento naquele momento: ela fica guardada, e a edição continua numa **cópia** com o número seguinte (Rev 1, Rev 2…).

Use a emissão nos marcos do projeto: antes de enviar o orçamento ao cliente ou à diretoria, ao fechar uma fase, antes de uma rodada grande de mudanças. É o que permite responder, meses depois, *"quanto era o orçamento quando aprovamos?"* e *"o que mudou desde então?"*.

> **Emita com frequência.** O botão **Desfazer** guarda só as últimas **3** ações e o histórico se perde ao sair do Mapa ([capítulo 8](08-a-grade-de-trabalho.md)). A revisão emitida é o seu ponto de retorno de longo prazo.

---

## 2. Emitir uma revisão

1. Abra o Mapa e confira o Check: **linhas incompletas ou com erro não entram no total** ([capítulo 9](09-do-preco-ao-total-geral.md)).
2. Clique em **Emitir nova revisão** (barra de botões).
3. O sistema pergunta, mostrando quantos itens e o total:

![Confirmação de emissão da revisão](img/11-01-confirmar-emissao.png)

   > *Emitir a Rev 0 (6 itens, total R$ 8.193.162,87)? Ela fica congelada e a edição continua na Rev 1.*

   Se existirem linhas com pendência, a mensagem também avisa: *"…, N com pendência"*.
4. Clique em **Emitir Rev 0**. O cabeçalho passa a mostrar **Rev 1 · em edição**:

![Cabeçalho do Mapa na Rev 1](img/11-02-cabecalho-rev1.png)

A lista de revisões fica no painel **Dados do Mapa**, com data, hora e o total de cada revisão emitida:

![Lista de revisões no painel Dados do Mapa](img/11-03-lista-de-revisoes.png)

### O que a emissão congela

| Congelado na emissão |
|---|
| Todas as **linhas** (itens, quantidades, preços, classificação, origem do preço, fretes escolhidos, tributos ligados, provisões) |
| O **total geral** do momento (arredondado a 2 casas) |
| As **composições de BDI** usadas |
| O **câmbio** das moedas |
| As **alíquotas dos tributos** e os **valores dos fretes** |
| As **taxas de escalation** (inclusive por ano e índice mensal), o **câmbio previsto por ano**, as **CPUs usadas** (com a taxa de cada insumo) e as **datas padrão do Mapa** (base e gasto) |

Na prática: depois de emitir a Rev 0, você pode alterar o dólar de R$ 5,20 para R$ 5,50 sem mexer nela. Ao abrir a Rev 0, ela continua mostrando o britador a R$ 4.420.000,00 e o total de R$ 8.193.162,87. O Mapa em edição (Rev 1) passa a usar o dólar novo. A faixa da revisão emitida informa *"Câmbio, tributos e fretes congelados na emissão"*, com o dólar usado.

> ⚠️ **Revisões antigas.** A foto dos parâmetros só existe nas revisões emitidas **depois** dessa função entrar no sistema. As anteriores não a têm (os valores da época não foram guardados): elas são recalculadas com o câmbio, os tributos e os fretes de **hoje**, e a faixa avisa isso. Nesses casos, o total emitido é o que vale como registro.

> **Boa prática.** Ainda vale anotar a data-base e a premissa de câmbio nas **Observações** do Mapa: o sistema guarda o valor do câmbio, mas não o motivo da escolha.

Duas regras da emissão:

- Uma revisão emitida **não pode ser editada**, mas pode ser **consultada**: abra-a como o Mapa completo, em modo só leitura, ou baixe-a em Excel (seção 3).
- A emissão **não entra no Desfazer** e **zera** o histórico de desfazer.

---

## 3. Comparar revisões

Para ver o que mudou, clique em **Comparar** no cartão do Mapa, na aba **CapEx** do projeto. O botão fica desativado enquanto o Mapa só tem uma revisão. Dentro do Mapa, o painel **Dados do Mapa** também tem **Comparar com a atual** ao lado de cada revisão emitida.

No exemplo, a Rev 1 teve três mudanças: a **quantidade da escavação** subiu de 4.800 para 5.200 m³, o **preço do aço** foi de R$ 9,80 para R$ 10,40 por kg e foi **inserido um item novo**, ainda vazio.

![Tela de comparação de revisões](img/11-04-comparar.png)

De cima para baixo:

| Elemento | O que mostra |
|---|---|
| **De … para …** | As duas revisões comparadas. Por padrão: da **última emitida** para a **atual (em edição)**. Troque nas duas listas |
| **Só diferenças** | Marcado, esconde as linhas iguais. Desmarque para ver todas |
| **Total Rev X · Total Rev Y · Variação** | Os dois totais e a diferença em R$ e em %. Aumento aparece em **vermelho**; redução, em **verde** |
| **Itens** | Quantos itens são **novos**, **removidos** e **alterados** |
| **Variação por Área** | Barras com a diferença em R$ por **Área** (coluna *Área* do Mapa) |
| **Tabela** | Uma linha por item: Nº, Item PQ, descrição, **tipo da mudança** e valores nas duas revisões |

Os números do exemplo:

| Item | Mudança | Rev 0 | Rev 1 | Variação |
|---|---|---:|---:|---:|
| 2 · 1.1.1 Escavação mecanizada de solo | quantidade 4800 → 5200 | 118.520,10 | 128.396,77 | **9.876,67** |
| 6 · 1.2.2 Aço CA-50 | preço 9,8 → 10,4 | 645.126,17 | 684.623,69 | **39.497,52** |
| 10 · (item novo, vazio) | novo | 0,00 | 0,00 | 0,00 |
| **Total** | | **8.193.162,87** | **8.242.537,07** | **49.374,20 (0,6%)** |

### Como o sistema compara

- Os itens são casados pelo **Nº** (coluna da esquerda), que é **copiado** de uma revisão para a outra. Por isso **não reordene nem renumere** à mão: o Nº é a "identidade" da linha.
- **Títulos** (agrupadores) não entram na comparação, só os itens.
- Tipos de mudança: **novo** (existe só na revisão mais nova), **removido** (existe só na mais antiga), **alterado** e **igual**.
- Uma linha é marcada como **alterada** quando muda a **quantidade**, o **preço**, a **descrição**, a **classificação** (moeda, tipo, natureza ou pacote) ou o **BDI/provisão**. O texto ao lado diz o quê.
- O **item novo vazio** aparece como *novo*, mas com **R$ 0,00**: ele é uma linha **Incompleta**, que não entra nos totais ([capítulo 9](09-do-preco-ao-total-geral.md)). Quando você o preencher, o valor aparece.

> ⚠️ **O que a comparação não destaca.** Mudanças em **origem do preço**, **fretes escolhidos** e **tributos ligados** numa linha **não** geram o rótulo *alterado*, e as mudanças de **câmbio, alíquotas e valores de frete** entre as revisões só aparecem **dentro dos valores**, porque cada revisão emitida usa os parâmetros da sua emissão. Se o total mudou e você não vê o motivo na coluna *Mudança*, confira esses pontos. A tela de comparação traz uma nota lembrando isso.

Se o Mapa ainda não tem revisão emitida, a tela avisa: *"… ainda está na primeira emissão. Use 'Emitir nova revisão' na grade…"*.

---

### Consultar uma revisão anterior

As revisões emitidas ficam guardadas e podem ser consultadas a qualquer momento, sem risco de alterá-las. Há dois caminhos:

- **No cartão do Mapa** (aba **CapEx** do projeto): clique em **Revisões**. A lista mostra cada revisão com data e total, e em cada uma há **Abrir** e **Baixar Excel**.
- **Dentro do Mapa:** abra o painel **Dados do Mapa** e use **Abrir** ao lado da revisão.

Ao abrir uma revisão antiga, o Mapa aparece completo, mas **somente para leitura**: uma faixa avisa *"Você está vendo a Rev 0, emitida em …"* e os botões de edição somem. Use **Voltar para a Rev N (em edição)** para retomar o trabalho.

> **Parâmetros congelados.** Ao abrir uma revisão emitida, os itens, os BDIs, o câmbio, os tributos e os fretes são os da emissão, então o total é o mesmo de quando você emitiu. Só nas revisões emitidas **antes** do congelamento de parâmetros a faixa avisa que o câmbio, os tributos ou os fretes mudaram, mostrando o total recalculado hoje e o emitido na época.

---

## 4. Voltar atrás: o que o histórico de desfazer não faz

Ao clicar em **Voltar ao Mapa**, o **histórico do Desfazer volta a zero**. O botão fica desligado, mesmo que você tenha acabado de fazer alterações:

![Barra de botões depois de voltar da comparação](img/11-07-barra-desfazer.png)

Para desfazer mudanças depois disso, é preciso **restaurar à mão** (neste exemplo, digitando de novo 4.800 e 9,80 e excluindo a linha nova). Por isso, a comparação com a revisão emitida serve também de **mapa do que desfazer**.

---

## 5. Excluir uma PQ inteira

Se você importou a PQ errada ([capítulo 6](06-biblioteca-e-importacao.md)), não é preciso apagar linha por linha. Clique em **Excluir PQ**:

![Janela Excluir PQ](img/11-08-excluir-pq.png)

1. A lista mostra cada **Documento de Origem** (o nome dado na importação), o número de **itens** e o **Total geral**.
2. Marque as PQs que devem sair.
3. O sistema avisa quantos **itens** e **títulos** serão excluídos (*"6 itens e 3 títulos"*). Títulos que ficarem sem item também saem.
4. Clique em **Excluir 1 PQ**.

Pontos importantes:

- O **arquivo continua na Biblioteca**; só as linhas saem do Mapa.
- A exclusão **entra no Desfazer** como **uma única ação**: o botão ↶ traz de volta todas as linhas (enquanto você não sair do Mapa).
- Linhas **inseridas à mão** não têm Documento de Origem e **não** aparecem na lista. Se nenhuma linha tem Documento de Origem, a janela avisa isso.
- Se duas PQs foram importadas com **o mesmo Documento de Origem**, o sistema as trata como **uma só** ([capítulo 6](06-biblioteca-e-importacao.md)).
- Isso vale **só para a revisão em edição**. As revisões emitidas não mudam.

Também existe **Excluir** em cada linha (com confirmação, e desfazível) e **Excluir Mapa**, no painel **Dados do Mapa**, que apaga o Mapa **e todas as revisões dele**. O Excluir Mapa **não** tem desfazer.

---

## 6. Exportar para Excel

Clique em **Exportar Excel** (disponível para todos os papéis). O arquivo é baixado com o nome **`CÓDIGO_RevN.xlsx`**, por exemplo `A1-1000-C-BR-0001_Rev1.xlsx`, e traz **a revisão que está aberta**: a que está em edição ou, se você abriu uma revisão antiga (seção 3), essa revisão. Numa revisão emitida, o câmbio, os tributos e os fretes são os da emissão (nas emitidas antes do congelamento de parâmetros, são os de hoje).

O arquivo tem **três abas**:

| Aba | Conteúdo |
|---|---|
| **Mapa** | O cabeçalho (empresa, projeto, cliente, modelo, data), os totais em R$ e US$, todas as **colunas do modelo** do Mapa, os **subtotais por grupo** e a linha **TOTAL**. Vem pronta para imprimir em A3 paisagem, com filtro e cabeçalho congelado |
| **Resumo** | Totais **por grupo** (títulos da PQ), **por tipo de trabalho**, **por natureza**, **por BDI**, **por moeda** e, se o Mapa tem a coluna *Origem do preço*, o quadro **Maturidade do Mapa** e o total **por origem do preço** ([capítulo 10](10-maturidade-e-classe-aace.md)) |
| **Parâmetros** | Câmbio, fretes, **BDIs usados no Mapa**, tributos e as **fórmulas** do cálculo, para que quem lê o arquivo saiba como chegar nos números |

No exemplo, o Resumo traz: Terraplenagem **R$ 255.191,92** (3,1%), Obras civis **R$ 1.645.144,50** (20,1%), Equipamentos **R$ 6.292.826,45** (76,8%); e, na maturidade, **14,0%** firme (*Dentro da meta*) e total geral bruto de **R$ 8.193.162,87**.

> **O arquivo traz valores, não fórmulas.** Todos os números já vêm calculados. Alterar uma quantidade no Excel **não** recalcula o resto, e nada volta ao FCapEx. O Excel é uma **saída** (para apresentar, imprimir ou arquivar), não um formato para continuar o trabalho.
>
> **Colunas ocultas aparecem.** O arquivo traz todas as colunas do modelo do Mapa, mesmo as que você ocultou na sua tela ([capítulo 8](08-a-grade-de-trabalho.md)). Os filtros ativos na grade **não** limitam o que é exportado.

> **Para guardar a Rev 0 em Excel**, exporte **antes** de emitir. Depois da emissão, o arquivo gerado é o da Rev 1 (que começa igual, mas passa a mudar).

---

## O que observar

- **Revisão emitida é definitiva.** Ela não volta a ser editada, mas continua disponível para consulta. Se emitiu cedo demais, siga editando a revisão seguinte e use a comparação.
- **Câmbio, alíquotas e fretes são congelados na emissão.** Mudá-los depois afeta só a revisão em edição. Anote a premissa do câmbio nas **Observações**.
- **Não renumere o Nº das linhas.** É ele que casa os itens entre revisões.
- **Linhas incompletas ficam de fora do total** que a emissão grava. A confirmação avisa quantas existem.
- **Excluir Mapa é permanente** e leva todas as revisões junto.
- **O histórico de desfazer é curto (3 ações) e se perde ao sair do Mapa.**
- **Quem só lê** pode comparar e exportar, mas não emite nem exclui.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| *"… ainda está na primeira emissão"* | Só existe a Rev 0 | Emita a revisão atual; a comparação aparece a partir da Rev 1 |
| O botão **Emitir nova revisão** não aparece | Seu papel é Gerência ou Somente leitura | Peça a um Administrador ou Orçamentista |
| O total da Rev 0 mudou na comparação | O câmbio, as alíquotas ou os fretes foram alterados depois | Confira em **Parâmetros** ([capítulo 5](05-padroes-e-parametros.md)) |
| A comparação mostra variação, mas nenhuma linha "alterada" | A mudança foi em origem, frete, tributo ligado ou nos parâmetros | Veja o aviso da [seção 3](#3-comparar-revisões) |
| Um item novo aparece com R$ 0,00 | A linha está incompleta | Preencha as colunas obrigatórias ([capítulo 9](09-do-preco-ao-total-geral.md)) |
| O botão **Desfazer** está desligado | Você saiu do Mapa ou emitiu revisão | Restaure à mão; use a comparação como guia |
| **Excluir PQ** não lista nada | As linhas não têm Documento de Origem | Exclua as linhas uma a uma, com o botão **Excluir** de cada linha |
| O Excel não recalcula ao eu mudar um número | O arquivo traz valores, não fórmulas | Altere no FCapEx e exporte de novo |

## Veja também

- Capítulo anterior: [10. Maturidade e classe AACE](10-maturidade-e-classe-aace.md). Próximo: [12. OpEx do projeto](12-opex-do-projeto.md).
- No curso: [Módulo 4. Analisar um orçamento](../curso/04-analisar-um-orcamento.md) (ler revisões e variações com senso crítico).
