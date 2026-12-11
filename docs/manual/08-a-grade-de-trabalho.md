# 8. A grade de trabalho

**Para que serve:** conhecer a tabela onde o orçamento é montado: editar linhas, criar e agrupar itens, filtrar, ajustar colunas, desfazer e acompanhar os totais.
**Quem faz:** **Administrador** e **Orçamentista** editam. **Gerência** e **Somente leitura** veem a grade com filtros e colunas, mas sem os campos de edição.
**Quanto tempo leva:** 20 minutos para conhecer; é a tela em que você mais vai trabalhar.
**Antes de começar:** ter um Mapa com itens ([capítulo 7](07-criar-um-mapa-de-precos.md) e [capítulo 6](06-biblioteca-e-importacao.md)).
**Depois deste capítulo:** você edita qualquer célula com segurança, sabe o que são as colunas calculadas, organiza e filtra a grade e sabe voltar atrás.

> **O exemplo deste capítulo** é o Mapa da **Planta de Britagem**, com a PQ do capítulo 6 e os seis itens já com tipo, natureza, moeda e preço (tabela na [seção 8](#8-o-exemplo-completo)). Ainda **sem BDI e sem frete**: eles entram no [capítulo 9](09-do-preco-ao-total-geral.md). Os números são conferidos por teste automático.

---

## 1. Um passeio pela grade

Cada linha da grade é um item da PQ (ou um título de grupo). As colunas aparecem agrupadas por assunto, na faixa escura do topo (*Identificação*, *Código EAP*, *Item*, *Quantidades*…). Como são muitas, a grade **rola para os lados**; a coluna **Nº** fica fixa à esquerda.

**Identificação, Código EAP, Item e Quantidades** (a parte que vem da PQ):

![Grade: região esquerda](img/08-01-grade-esquerda.png)

**Contratação e Frete** (o que você preenche para classificar cada linha):

![Grade: região do meio](img/08-02-grade-meio.png)

**Preço, Tributos e Totais** (calculados pelo sistema), mais os botões de cada linha, no fim:

![Grade: região direita](img/08-03-grade-direita.png)

### Três tipos de coluna

| Tipo | Como reconhecer | O que fazer |
|---|---|---|
| **De entrada** | Fundo branco; campos ou listas | Você (ou a importação) preenche |
| **Calculada** | Fundo cinza e a etiqueta **fx** no cabeçalho | Não se digita. Passe o mouse no cabeçalho para ver a **fórmula** |
| **Check** | Etiqueta colorida em cada linha | É o semáforo da linha; passe o mouse para ler o motivo |

---

## 2. Editar células

**As alterações são salvas na hora**, uma a uma, no banco de dados. Não existe botão Salvar na grade (só na ficha da linha, descrita na [seção 2.1](#21-a-ficha-da-linha-todos-os-campos-numa-janela)).

| Tipo de célula | Como editar |
|---|---|
| **Texto** (Descrição, Unid, Área, Pacote…) | Clique, digite e **saia do campo** ou aperte **Enter**. A célula cresce para mostrar todo o texto; Enter não quebra linha |
| **Número** (Quantidade, Preço unit., HH, Provisão) | Digite no formato brasileiro (`1.234,56`) ou simples (`1234.56`). Em **Provisão eng.** digite a porcentagem: `5` vira 5% |
| **Lista** (Tipo de Trabalho, Natureza, Moeda, Frete, BDI, Origem do preço, CPU, Taxa de escalation) | Escolha na caixa. As opções de Moeda vêm das moedas do projeto; as de Frete, BDI, CPU e Escalation, dos cadastros do projeto |
| **Data** (Data-base do preço, Data do gasto) | Escolha no calendário do campo (ou digite). Em branco, a linha usa a data padrão do Mapa (painel **Dados do Mapa**) |
| **Caixinha de tributo** | Liga ou desliga aquele tributo só nesta linha ([capítulo 9](09-do-preco-ao-total-geral.md)) |

**Esc** cancela a edição da célula e restaura o valor anterior.

> **Linha com CPU.** Quando você escolhe uma CPU na coluna **CPU**, o **Preço unit.** e a **Origem do preço** daquela linha vêm da composição e ficam travados (escolha *sem CPU* para voltar a digitar). Se a CPU mudar depois, a célula mostra **⚠** e aparece o botão **Atualizar preços das CPUs** ([capítulo 5, seção 7](05-padroes-e-parametros.md#7-cpu-composição-de-preços-unitários)).

Se não for possível gravar (por exemplo, a conexão caiu), o valor volta ao que estava e o sistema mostra o motivo.

### 2.1 A ficha da linha: todos os campos numa janela

Quando a grade tem muitas colunas, a linha não cabe na tela. A **ficha da linha** reúne **todos os campos daquela linha numa janela só**, inclusive os de colunas que você ocultou ou que não fazem parte do Mapa.

**Como abrir**

- Dê **dois cliques** na linha, em qualquer parte que não seja um campo de digitação (por exemplo, no Check ou no Total geral); ou
- clique no **número da linha** (coluna **Nº**), que funciona como um link.

![Ficha da linha, com um campo alterado](img/08-08-ficha-da-linha.png)

**O que aparece**

- Os campos ficam **agrupados como na grade** (Identificação, Código EAP, Item, Quantidades, Contratação, Frete, Cotação, Preço, Tributos, Totais).
- Os campos **calculados** (frete em R$, BDI em R$, tributos, totais, Check) aparecem só para leitura e **se recalculam enquanto você digita**: dá para ver o efeito no Total geral antes de salvar.
- A etiqueta **oculta na sua tela** marca os campos de colunas que você escondeu em *Gerenciar colunas*. A etiqueta **fora do Mapa** marca os de colunas que o Mapa não usa; o valor continua guardado. Nas colunas Unid, Provisão eng., HH, Pacote, Tipo de Trabalho, Natureza, Moeda, BDI, Frete, Origem do preço e CPU, o cálculo ignora o valor guardado enquanto a coluna não fizer parte do Mapa.
- Nas linhas de **título**, só **Item PQ** e **Descrição** podem ser preenchidos.

**Como editar**

1. Altere os campos que quiser. Os números seguem o mesmo formato da grade (`1.234,56`; em **Provisão eng.** digite a porcentagem).
2. O botão **Salvar** só fica habilitado **quando há alguma alteração**, e o rodapé diz quantos campos mudaram. Se você voltar um campo ao valor original, ele deixa de contar.
3. Clique em **Salvar**: todas as alterações são gravadas de uma vez e a janela fecha.
4. **Cancelar** (ou Esc, ou clicar fora) fecha a janela. Havendo alterações, o sistema pergunta *"Descartar as alterações desta linha?"* antes de perdê-las.

Salvar pela ficha vale **uma ação** no histórico: **Desfazer** (Ctrl+Z, fora dos campos de texto) volta todos os campos da ficha de uma vez.

Em **revisão emitida**, ou para quem tem permissão só de leitura, a ficha abre em **somente leitura**, sem o botão Salvar: serve para consultar a linha inteira.

### Os destaques de preenchimento

- Uma célula **obrigatória vazia** aparece com fundo destacado (*Descrição*, *Quantidade*, *Preço unit.*).
- Nas listas **Tipo de Trabalho**, **Natureza** e **Moeda**, o contorno fica **amarelo** quando está vazio e **vermelho** quando traz um valor que o sistema não reconhece (aparece como *"(X) inválido"*).

### A coluna Check

O **Check** diz se a linha está pronta para ser somada:

| Check | Significa |
|---|---|
| **OK** (verde) | Linha completa e classificada corretamente. Entra nos totais |
| **Incompleto** (amarelo) | Falta preencher algum campo obrigatório para o cálculo: Quantidade, Preço unit., Moeda, Natureza ou Tipo de Trabalho |
| **Erro de classificação** (vermelho) | Há um valor inválido: natureza ou tipo desconhecidos, moeda sem câmbio, tributos ligados somando 100% ou mais |
| **Título** (cinza) | Linha de agrupamento: não entra nos totais |

Passe o mouse sobre o Check: o sistema explica o que falta ou o que está errado, e, quando a linha está **OK**, mostra os tributos ligados, o frete e o BDI usados. Mais sobre isso no [capítulo 9](09-do-preco-ao-total-geral.md).

---

## 3. Inserir, excluir e transformar linhas

Todas as ações abaixo aparecem para quem pode editar.

### Inserir item

1. Clique em uma linha para **selecioná-la** (ela fica destacada).
2. Clique em **Inserir item**. A nova linha entra **logo abaixo** da selecionada. Sem linha selecionada, entra **no fim**.
3. A linha nasce vazia, com o próximo número em **Nº**, e fica selecionada para você preencher.

### Excluir

No fim de cada linha, o botão **Excluir** pergunta *"Excluir este item?"*. Confirme em **Excluir**. A exclusão pode ser desfeita ([seção 6](#6-desfazer-e-refazer)).

### Virar título / Virar item

Um **título** é uma linha de agrupamento, como *OBRAS CIVIS*, sem quantidade nem preço. O botão **Virar título** transforma a linha em título; **Virar item** faz o caminho inverso. **Nada se perde**: os valores digitados ficam guardados e reaparecem se você voltar a transformar em item.

### Como os títulos se comportam

- Nos títulos, só **Item PQ** e **Descrição** são editáveis.
- A cor e o recuo mostram o **nível**: o sistema lê a numeração do Item PQ (`1.1` abrange `1.1.1`, `1.1.2`…; cada ponto a mais é um nível abaixo, até 4 níveis).
- Na coluna **Total geral**, o título mostra o **subtotal do grupo** (a soma dos itens e dos subníveis dele). Com a grade filtrada, o subtotal soma só os itens que estão visíveis.

---

## 4. Filtros por coluna

Cada coluna tem um **funil** no cabeçalho, como no Excel. Clique nele para abrir a janela de filtro:

![Janela de filtro de uma coluna](img/08-04-filtro.png)

Há duas formas de filtrar a mesma coluna:

1. **Lista de valores.** Marque ou desmarque os valores que quer ver. Cada valor mostra **quantas linhas** o têm; há **Pesquisar** e **Selecionar tudo**. Valores em branco aparecem como **(Vazias)**. A lista já leva em conta os filtros das **outras** colunas.
2. **Condição.** Escolha uma condição e informe o valor. **A condição substitui a lista de valores.**

| Colunas de texto | Colunas de número |
|---|---|
| contém · começa com · termina com · é igual a | é igual a · é maior que · é menor que · está entre · **10 maiores valores** · **acima da média** |

> **Dica:** em **Item PQ**, a condição **começa com** `1.2` mostra o grupo inteiro (1.2, 1.2.1, 1.2.2…).

Clique em **OK** para aplicar. **Limpar filtro** tira o filtro daquela coluna. Pode-se combinar filtros de várias colunas: a linha precisa atender a **todos**.

### O que muda na tela

Com algum filtro ativo:

![Grade filtrada com os indicadores FILTRADO](img/08-05-grade-filtrada.png)

- Uma faixa **Filtros ativos** lista cada filtro em uma etiqueta, com **✕** para tirar e **Limpar todos os filtros**.
- O funil da coluna filtrada fica **preenchido**.
- Surge uma segunda fileira de indicadores, **FILTRADO**, com o total das linhas visíveis e **que parte do projeto** elas representam. No exemplo, os itens 1.2.x somam **R$ 1,46 mi, 19,0%** do Total Geral Bruto.
- Os **títulos** aparecem enquanto houver item visível dentro deles; os demais somem.
- A **ordem da PQ é mantida**: filtrar não reordena.

Os contadores **ok / incompletas / com erro**, acima da grade, são atalhos: um clique filtra a coluna Check por aquele estado, e outro clique tira o filtro.

> **Os filtros ficam guardados neste navegador**, por Mapa. Se você sair e voltar, eles continuam. Não valem para os colegas, e não mudam os dados: servem só para enxergar.

---

## 5. Colunas e larguras

### Largura

O sistema ajusta a largura de cada coluna ao conteúdo. Para mudar, **arraste** a borda direita do cabeçalho; **dê um duplo clique** nela para voltar ao automático. As larguras ficam guardadas neste navegador, por Mapa.

### Gerenciar colunas

O botão **Gerenciar colunas** abre um painel com duas partes:

![Painel Gerenciar colunas](img/08-07-gerenciar-colunas.png)

| Parte | O que faz | Vale para |
|---|---|---|
| **Colunas deste Mapa** (só para quem edita) | **Insere** ou **exclui** colunas do Mapa. As seis colunas obrigatórias aparecem travadas (*sempre*) | **Todos** que abrem o Mapa |
| **Ocultar só na minha tela** | Esconde colunas para você ver a grade mais enxuta | **Só você**, neste navegador |

> **Excluir uma coluna não apaga os valores.** Se você excluir *Pacote* e inseri-la de novo, os dados voltam. A exclusão e a inserção entram no desfazer.

Além das colunas do Mapa Padrão, o painel permite inserir uma coluna **por tributo** (por exemplo, *PIS (R$)*, *COFINS (R$)*), com a caixinha para ligar ou desligar o tributo em cada linha.

---

## 6. Desfazer e refazer

Na barra de botões há as setas **↶ Desfazer** e **↷ Refazer**:

![Barra de ferramentas da grade](img/08-06-barra-de-ferramentas.png)

- O pequeno número no botão é a **quantidade de ações** que podem ser desfeitas (ou refeitas).
- **O histórico guarda as últimas 3 ações.** Passe o mouse no botão para ver qual ação será desfeita (por exemplo, *"Preço unit. da linha 5 (1.150 → 1.200)"*).
- Atalhos: **Ctrl+Z** (desfazer) e **Ctrl+Y** ou **Ctrl+Shift+Z** (refazer). Eles só funcionam **fora** dos campos de texto, que têm o desfazer próprio.
- **Entram no histórico:** editar uma célula, salvar a ficha da linha (as alterações de uma vez, como uma ação), inserir ou excluir item, virar título ou item, ligar ou desligar tributo, importar PQ, excluir PQ, inserir ou excluir coluna.
- **Não entram:** emitir revisão, renomear o Mapa e alterar os dados do Mapa. O histórico é zerado ao sair do Mapa ou emitir revisão.

> Se precisa de mais de 3 passos para trás, a saída é a **comparação com a revisão anterior** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)). Por isso, **emita revisões com frequência**.

---

## 7. Os indicadores acima da grade

| Indicador | O que é |
|---|---|
| **Total Geral Bruto (R$)** | Soma do **Total geral** das linhas: com BDI, fretes, tributos e provisão |
| **Total Geral Líquido (R$)** | Só **quantidade × preço × câmbio**, sem BDI, fretes nem tributos |
| **Total Geral Bruto / Líquido (US$)** | Os mesmos valores divididos pelo câmbio do dólar do projeto. Sem câmbio do dólar cadastrado, aparece "—" |
| **Itens** | Quantidade de itens, sem contar os títulos |
| **Maturidade** | Percentual do valor com preço firme e a leitura frente à meta da classe ([capítulo 10](10-maturidade-e-classe-aace.md)) |
| **ok / incompletas / com erro** | Contagem do Check; clicar filtra a grade |
| **Câmbio** | O câmbio de cada moeda usada; **Editar câmbio** leva aos Parâmetros do projeto |

Valores a partir de um milhão aparecem abreviados (*R$ 7,66 mi*). Passe o mouse no indicador para ver a explicação; os valores exatos estão na grade.

---

## 8. O exemplo completo

O Mapa **A1-1000-C-BR-0001** (Planta de Britagem), com a PQ do capítulo 6 e câmbio e tributos de uma empresa nova (USD = R$ 5,20; PIS 1,65%, COFINS 7,60%, ISS 5,00% só em serviço; os demais, zero ou fora das regras). Sem BDI e sem frete:

| Nº | Item PQ | Descrição | Tipo | Nat. | Moeda | Qtd | Preço unit. | Total geral (R$) |
|:-:|:--|:--|:-:|:-:|:-:|--:|--:|--:|
| 1 | 1.1 | **TERRAPLENAGEM** (título) | | | | | | **222.973,76** |
| 2 | 1.1.1 | Escavação mecanizada de solo | C | N | BRL | 4.800,00 | 18,50 | 103.556,85 |
| 3 | 1.1.2 | Aterro compactado | C | N | BRL | 3.200,00 | 32,00 | 119.416,91 |
| 4 | 1.2 | **OBRAS CIVIS** (título) | | | | | | **1.458.493,52** |
| 5 | 1.2.1 | Concreto estrutural fck 30 MPa | C | N | BRL | 620,50 | 1.150,00 | 832.157,43 |
| 6 | 1.2.2 | Aço CA-50 (armadura) | F | N | BRL | 58.000,00 | 9,80 | 626.336,09 |
| 7 | 1.3 | **EQUIPAMENTOS** (título) | | | | | | **5.981.267,22** |
| 8 | 1.3.1 | Britador de mandíbulas | F | I | USD | 1,00 | 850.000,00 | 4.870.523,42 |
| 9 | 1.3.2 | Correia transportadora | F | N | BRL | 240,00 | 4.200,00 | 1.110.743,80 |

*(Tipo: C = Construção, F = Fornecimento. Nat.: N = Nacional, I = Importado.)*

- **Total Geral Líquido:** R$ 6.901.175,00.
- **Total Geral Bruto:** R$ 7.662.734,50 (os tributos somam R$ 761.559,50).
- **Check:** 6 OK, 0 incompletas, 0 com erro.

Repare no **britador**: o preço é em dólar (US$ 850.000), e o sistema o converte pelo câmbio do projeto: 1 × 850.000 × 5,20 = **R$ 4.420.000,00** de valor líquido, antes dos tributos.

---

## O que observar

- **A grade é a fonte de tudo.** O estudo de viabilidade, a maturidade e a Carteira leem o que está aqui. Uma linha **Incompleta** ou com **Erro** não entra nos totais, por isso confira o Check antes de apresentar números.
- **Ordem da PQ.** O Mapa mantém a ordem em que as linhas entraram. Itens repetidos na PQ continuam repetidos; o **Nº** é o identificador da linha.
- **Mais de uma pessoa editando.** O FCapEx não bloqueia a edição simultânea e **não atualiza a tela sozinho**: cada célula é gravada individualmente, e quem já está com o Mapa aberto só vê as alterações de um colega ao recarregar a página. Se duas pessoas alterarem a **mesma célula**, vale a última gravação. Combine quem cuida de cada Mapa.
- **Filtro não é exclusão.** Linhas escondidas por um filtro continuam no Mapa e nos totais gerais; o que muda é só o que você enxerga e os indicadores **FILTRADO**.
- **Quem só consulta** pode filtrar e ocultar colunas na própria tela.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| Os totais estão zerados | Todas as linhas estão incompletas | Preencha preço, moeda, tipo e natureza |
| Uma linha está **Incompleta** | Falta algum campo obrigatório | Passe o mouse no Check: ele lista os campos |
| Uma linha está com **Erro de classificação** | Valor inválido, moeda sem câmbio ou tributos somando 100% | Passe o mouse no Check; corrija conforme a mensagem |
| Sumiram linhas da grade | Há um filtro ativo | Olhe a faixa **Filtros ativos** e clique em **Limpar todos os filtros** |
| Falta uma coluna que eu via antes | Ela foi excluída do Mapa ou ocultada | **Gerenciar colunas**: reinsira ou reexiba |
| O Ctrl+Z não funciona | O cursor está dentro de um campo de texto, ou já passaram mais de 3 ações | Clique fora do campo; o histórico guarda só as últimas 3 ações |
| Não aparecem os botões de edição | O seu papel é de consulta | Peça a um Administrador ou Orçamentista ([capítulo 3](03-equipe-e-permissoes.md)) |

## Veja também

- Capítulo anterior: [7. Criar um Mapa de Preços](07-criar-um-mapa-de-precos.md). Próximo: [9. Do preço unitário ao total geral](09-do-preco-ao-total-geral.md).
- No curso: [Módulo 4. Analisar um orçamento](../curso/04-analisar-um-orcamento.md).
