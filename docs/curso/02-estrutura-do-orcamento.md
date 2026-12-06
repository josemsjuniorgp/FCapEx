# Módulo 2. Estrutura do orçamento

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo2.test.ts`). Se o motor do FCapEx ou a PQ de exemplo mudarem, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️ (valores usuais de referência de engenharia e a citação da literatura de EAP).

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 1h30 (leitura 40 min, exercícios 50 min).
**Pré-requisito:** o vocabulário do [Módulo 0B](00-nivelamento.md) (PQ, EAP, pacote, documento de origem). O [Módulo 1](01-estimativa-e-maturidade.md) ajuda, mas não é obrigatório.
**Depois deste módulo você será capaz de:**

- explicar por que a **estrutura** do orçamento é o que o torna auditável, comparável e reaproveitável;
- ler e montar uma **EAP** (estrutura analítica) com níveis coerentes, sem lacunas e sem sobreposição;
- avaliar a qualidade de uma **PQ** (códigos, descrição, unidade, quantidade) e achar seus defeitos mais comuns;
- usar **títulos e itens**, **códigos hierárquicos** e **subtotais por grupo** para agrupar o orçamento;
- fazer verificações simples de **consistência dos quantitativos** (unidades, balanços, taxas);
- manter a **rastreabilidade** de cada linha (de onde veio) e entre **revisões**.

---

## 1. Por que a estrutura importa

Dois orçamentos podem somar o mesmo valor e ter qualidade muito diferente. A diferença está na **estrutura**: como os itens estão organizados, codificados e ligados à sua origem.

Um orçamento bem estruturado permite:

| Pergunta | O que a estrutura permite |
|---|---|
| "Quanto custa a terraplenagem?" | Somar um **grupo** (subtotal) sem pescar linha por linha |
| "Por que subiu R$ 200 mil desde a última versão?" | **Comparar** versões linha a linha, porque cada linha mantém a sua identidade |
| "De onde veio esta quantidade?" | Voltar ao **documento de origem** (desenho, especificação, PQ do cliente) |
| "Esquecemos alguma coisa?" | Conferir se a estrutura **cobre todo o escopo**, sem lacunas |
| "Posso usar este orçamento como base para outro projeto?" | **Reaproveitar** uma estrutura conhecida e já validada |

Uma planilha com mil linhas soltas, sem agrupamento nem códigos, soma igual, mas **não se audita, não se compara e não se defende**.

---

## 2. A EAP (estrutura analítica do projeto)

A **EAP** (em inglês, **WBS**, *Work Breakdown Structure*) divide o projeto em partes cada vez menores, até um nível em que cada parte possa ser **orçada, contratada e controlada**.

### Princípios de uma boa EAP

1. **Cobre 100% do escopo.** O que não está na EAP não está no orçamento. Se a soma das partes não é o todo, falta algo.
2. **Sem sobreposição.** Cada entrega aparece em **um só lugar**. Se "obras civis da britagem" está em dois ramos, o custo será contado duas vezes (ou ninguém cuidará dele).
3. **Orientada a entregas.** Os ramos descrevem **o que será entregue** (uma fundação, uma correia instalada), não só atividades soltas ("coordenar", "acompanhar").
4. **Níveis coerentes.** Os itens do mesmo nível têm natureza parecida e um tamanho razoavelmente comparável.
5. **Termina onde dá para estimar e controlar.** Dividir demais gera trabalho sem ganho; dividir de menos esconde riscos.

> ⚠️ **Citação a confirmar.** Estes princípios são a prática consolidada em gerenciamento de projetos (por exemplo, o *Practice Standard for Work Breakdown Structures*, do PMI). Confirmar edição e redação com o especialista antes de citar a norma na versão final.

### Formas de dividir

Não existe uma única EAP "certa". As formas mais comuns:

| Critério | Exemplo | Quando é útil |
|---|---|---|
| Por **área física** | Britagem · Peneiramento · Pátio · Utilidades | Projetos industriais com unidades bem definidas |
| Por **disciplina** | Civil · Mecânica · Elétrica · Instrumentação · Tubulação | Quando as equipes e os contratos seguem as disciplinas |
| Por **fase ou entrega** | Projeto · Aquisições · Construção · Comissionamento | Projetos com marcos de pagamento |
| **Mista** (área primeiro, disciplina depois) | Britagem › Civil · Mecânica · Elétrica | O mais usado em orçamento de CapEx |

A escolha depende do que a organização precisa **acompanhar**. O importante é que seja **a mesma** do início ao fim e entre as revisões.

---

## 3. A PQ (planilha de quantidades)

A **PQ** é a lista dos itens a orçar, com **quantidades**. Ela costuma vir do projeto (engenharia) ou do cliente, e é a **matéria-prima** do Mapa de Preços do FCapEx ([manual, capítulo 6](../manual/06-biblioteca-e-importacao.md)).

### O que uma boa PQ tem

| Campo | Por que importa | Exemplo |
|---|---|---|
| **Código do item** | Identifica e ordena; dá a hierarquia | `1.1.1` |
| **Descrição** | Diz **o que é**, com especificação suficiente para cotar | *Concreto estrutural fck 30 MPa* |
| **Unidade** | Dá sentido à quantidade e ao preço unitário | `m3`, `kg`, `un`, `m` |
| **Quantidade** | Quanto, **na mesma unidade** do preço | `620,5` |
| **Observação** | Premissas, exclusões, restrições | *Solo de 1ª categoria* |
| **Área** | Agrupa para análise (por área ou disciplina) | `10`, `20`, `30` |

### A PQ de exemplo (Planta de Britagem)

É a mesma usada no manual. As duas primeiras linhas são o título da planilha e o cabeçalho; depois vêm **10 linhas**: **3 títulos** (grupos) e **7 itens**.

| Código | Área | Descrição | Un. | Quantidade | Observação |
|---|:-:|---|:-:|---:|---|
| **1.1** | 10 | **TERRAPLENAGEM** | | | |
| 1.1.1 | 10 | Escavação mecanizada de solo | m³ | 4.800 | Solo de 1ª categoria |
| 1.1.2 | 10 | Aterro compactado | m³ | 3.200 | |
| 1.1.3 | 10 | Bota-fora de material excedente | m³ | 0 | Sem previsão nesta revisão |
| **1.2** | 20 | **OBRAS CIVIS** | | | |
| 1.2.1 | 20 | Concreto estrutural fck 30 MPa | m³ | 620,5 | |
| 1.2.2 | 20 | Aço CA-50 (armadura) | kg | 58.000 | |
| **1.3** | 30 | **EQUIPAMENTOS** | | | |
| 1.3.1 | 30 | Britador de mandíbulas | un | 1 | |
| 1.3.2 | 30 | Correia transportadora | m | 240 | |

---

## 4. Títulos, itens e códigos

### Título × item

- **Item** é uma linha **orçável**: tem quantidade, unidade e preço. É ela que gera custo.
- **Título** é uma linha de **agrupamento**: dá nome a um grupo e **soma** os itens abaixo dele. Não tem quantidade nem preço próprios.

No FCapEx, uma linha vira título com **Virar título** e volta a ser item com **Virar item** ([manual, capítulo 8](../manual/08-a-grade-de-trabalho.md)). Os títulos mostram o **subtotal do grupo** na coluna do Total geral.

### Códigos hierárquicos

O código `1.1.2` diz, sem precisar de mais nada: **grupo 1.1, item 2**. A regra é simples: **o código do pai é o prefixo do código do filho**.

| Código | Quem é | Pai |
|---|---|---|
| `1.1` | Título: Terraplenagem | (nível acima) |
| `1.1.1` | Item: Escavação | `1.1` |
| `1.1.2` | Item: Aterro | `1.1` |
| `1.2.2` | Item: Aço CA-50 | `1.2` |

Boas práticas de codificação:

- **Nunca reaproveite** um código para outra coisa. Um código aposentado fica aposentado.
- **Não use o significado do código como informação** (por exemplo, "o 3 quer dizer elétrica") a menos que isso esteja documentado.
- **Mantenha a profundidade enxuta.** Dois ou três níveis atendem a maioria dos orçamentos de CapEx.
- **Deixe a numeração prever crescimento** (1.1, 1.2, 1.3… sem "buracos" desnecessários e sem repetir números).

### O número da linha é a identidade

Além do código da PQ, o FCapEx dá a cada linha um **Nº** (a coluna da esquerda), que é **copiado** de uma revisão para a próxima. É ele que o sistema usa para **comparar revisões** ([manual, capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md)). Por isso: **o Nº não se edita nem se reordena** à mão.

---

## 5. Pacotes

**Pacote** é um conjunto de itens que serão **contratados ou comprados juntos**, por exemplo o "pacote de civil", o "pacote de equipamentos eletromecânicos".

A **EAP** reflete **o que o projeto entrega**; o **pacote** reflete **como será comprado**. Podem coincidir, mas não precisam. Um mesmo grupo da EAP pode ser dividido em dois pacotes (equipamento importado e equipamento nacional), e um pacote pode juntar itens de áreas diferentes.

Por que o pacote importa para o orçamento:

- cada pacote tem **um fornecedor e um preço** a negociar, o que define quando um preço pode virar **firme** ([Módulo 1](01-estimativa-e-maturidade.md));
- é a unidade natural para **acompanhar compras** e analisar o orçamento por contrato.

No Mapa de Preços, a coluna **Pacote** permite filtrar e somar por pacote ([manual, capítulo 8](../manual/08-a-grade-de-trabalho.md)).

---

## 6. Quantitativos: o que verificar

A quantidade é metade de toda linha: **valor = quantidade × preço**. Um erro de quantidade tem o mesmo efeito de um erro de preço, e é muito mais difícil de enxergar. Verifique sempre:

### 6.1 Unidade coerente

O **preço unitário** e a **quantidade** têm que estar **na mesma unidade**. O erro clássico é lançar a quantidade em toneladas e o preço em R$/kg (ou o contrário).

Exemplo com o aço da PQ (preço de **R$ 9,80 por kg**):

| Lançamento | Valor da linha | Leitura |
|---|---:|---|
| 58.000 kg × R$ 9,80/kg | **R$ 568.400,00** | Correto |
| **58** (toneladas, por engano) × R$ 9,80/kg | R$ 568,40 | **1.000 vezes menor** |
| 58.000 kg × R$ 9.800 (preço por **tonelada**, por engano) | R$ 568.400.000,00 | **1.000 vezes maior** |

O sistema **não percebe** o erro: a linha fica "OK" no Check. Quem percebe é você, comparando com a ordem de grandeza esperada.

### 6.2 Balanços e consistência entre itens

Itens que se relacionam devem **fechar**. Na PQ de exemplo:

- Escavação: **4.800 m³**. Aterro: **3.200 m³**. A diferença, **1.600 m³**, é material que sai da escavação e **não volta como aterro**. O item **Bota-fora** está com **quantidade 0** e a observação *"Sem previsão nesta revisão"*.

Isso **não é necessariamente um erro**: pode haver reaproveitamento em outra área, venda do material ou empolamento (o solo escavado ocupa mais volume do que no terreno). Mas é uma **pergunta que o orçamentista tem que fazer** à engenharia. Um zero na quantidade com observação é uma **decisão registrada**; um zero sem observação é uma **lacuna**.

> ⚠️ O fator de empolamento e de compactação depende do solo e do equipamento; o balanço de terraplenagem real deve ser feito pela engenharia, não pela diferença simples acima.

### 6.3 Taxas e índices de referência

Dividir uma quantidade por outra dá uma **taxa** que pode ser comparada com a experiência. No exemplo:

> **Taxa de armadura = 58.000 kg ÷ 620,5 m³ = 93,5 kg/m³.**

Para estruturas de concreto armado, taxas na casa de **algumas dezenas até pouco mais de cem quilos por metro cúbico** são usuais. Um valor de 9 ou de 900 kg/m³ seria sinal de erro de unidade ou de digitação. ⚠️ Faixas usuais variam com o tipo de estrutura (fundação, laje, pilar, bloco de equipamento) e com a norma de projeto; **confirme com o engenheiro estrutural** antes de adotar uma faixa como critério da sua empresa.

### 6.4 Zeros, vazios e duplicidades

| Sintoma | Possível causa |
|---|---|
| Quantidade **vazia** | Ainda não levantada; a linha fica **Incompleta** e fora dos totais |
| Quantidade **zero** | Decisão (com observação) ou omissão |
| **Mesma descrição** em duas linhas | Duplicidade ou desmembramento legítimo (por área)? |
| Unidades **diferentes** para o mesmo tipo de item | Mistura de critérios (m² numa linha e m³ noutra) |
| Descrições como "**Diversos**" ou "**Outros**" | Preço sem especificação: impossível de cotar e de auditar |

---

## 7. Subtotais e leitura por grupo

Com títulos e itens, o orçamento se lê **de cima para baixo**: do total para os grupos e dos grupos para os itens. Na Planta de Britagem (valor **líquido**: quantidade × preço, sem BDI, fretes e tributos):

| Grupo | Cálculo | Subtotal (R$) | % do total |
|---|---|---:|---:|
| 1.1 Terraplenagem | 4.800 × 18,50 + 3.200 × 32,00 + 0 | 191.200,00 | 2,77% |
| 1.2 Obras civis | 620,5 × 1.150,00 + 58.000 × 9,80 | 1.281.975,00 | 18,58% |
| 1.3 Equipamentos | 1 × US$ 850.000 × 5,20 + 240 × 4.200,00 | 5.428.000,00 | 78,65% |
| **Total líquido** | | **6.901.175,00** | **100%** |

Duas verificações que sempre valem:

1. **A soma dos subtotais é o total.** Se não fecha, há linha fora de qualquer grupo (ou grupo contado duas vezes).
2. **O maior grupo mostra onde está o risco.** Aqui, **quase 79%** do valor está em dois equipamentos. É nesses itens que o esforço de cotação firme rende mais ([Módulo 1](01-estimativa-e-maturidade.md)) e onde um erro pesa mais. Esse raciocínio vira método no [Módulo 4](04-analisar-um-orcamento.md).

---

## 8. Rastreabilidade e revisões

### De onde veio cada linha

Cada linha deve poder responder: **"de onde você veio?"**. No FCapEx isso é o **Documento de Origem**, que, na importação, recebe o nome do arquivo da PQ ([manual, capítulo 6](../manual/06-biblioteca-e-importacao.md)). Se a PQ for reemitida pelo cliente (Rev B), a rastreabilidade permite saber **quais linhas vieram de qual versão**.

### Quando a PQ muda

A engenharia reemite a PQ. Há dois caminhos no FCapEx, com consequências diferentes:

| Caminho | Quando usar | Cuidado |
|---|---|---|
| **Editar as linhas** do Mapa existente | Poucas mudanças de quantidade ou de descrição | Mantém **preços, classificação e Nº**: a comparação entre revisões continua fiel |
| **Substituir todos os itens** (importar a PQ nova) | A PQ mudou muito | **Apaga os preços e a classificação** digitados nas linhas atuais; o Nº das linhas também recomeça. Só use com o histórico emitido (revisão) como segurança |

Por isso o hábito recomendado é **emitir uma revisão antes** de aplicar uma PQ nova: a revisão emitida é o seu registro do "antes" ([manual, capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md)).

---

## Exercícios

Resolva primeiro, sem olhar o gabarito.

**Exercício 1 (EAP).** Uma EAP tem, no primeiro nível, *Britagem* e *Pátio de estocagem*. Alguém sugere acrescentar um terceiro ramo, *Obras civis*, reunindo as obras civis da britagem **e** do pátio. Qual princípio de EAP isso viola? Como corrigir?

**Exercício 2 (PQ).** Encontre os defeitos nestas linhas de uma PQ:

| Código | Descrição | Un. | Quantidade |
|---|---|:-:|---:|
| 2.1 | Bomba centrífuga | un | 3 |
| 2.2 | Bomba centrífuga | un | 3 |
| 2.3 | Tubulação de aço carbono DN 200 | | 480 |
| 2.4 | Diversos | vb | 1 |
| 2.5 | Concreto de fundação | m² | 150 |
| 2.6 | Concreto de lajes | m³ | 90 |

**Exercício 3 (taxas).** Na Planta de Britagem, o concreto estrutural é de 620,5 m³ e o aço, de 58.000 kg. Calcule a taxa de armadura em kg/m³. Se o aço tivesse sido lançado como **58** (em toneladas), qual seria a taxa lida pelo orçamentista? O que isso mostra?

**Exercício 4 (subtotais).** Calcule o valor **líquido** do grupo 1.2 (Obras civis) e a **participação** dele no total líquido de R$ 6.901.175,00. Depois diga qual grupo concentra mais valor e quanto, em pontos percentuais, ele passa do segundo colocado.

**Exercício 5 (balanço).** O que a PQ de exemplo diz sobre os 1.600 m³ de diferença entre escavação e aterro? Escreva **duas perguntas** que o orçamentista deve fazer à engenharia antes de aceitar o **bota-fora = 0**.

**Exercício 6 (erro de unidade).** O preço do aço na cotação veio em **R$ 9.800 por tonelada**. O orçamentista digitou **9.800** na coluna Preço unit., mas deixou a quantidade em **58.000** (kg). Qual valor a linha mostra? Quantas vezes o valor correto isso representa? Por que o Check não avisa?

**Exercício 7 (reflexão).** O cliente reemitiu a PQ com 40 linhas alteradas, entre 600. Você tem um Mapa com todos os preços e classificações já digitados. Qual caminho você escolhe, e que cuidados toma antes?

### Gabarito

**Exercício 1.** Viola o princípio **"sem sobreposição"** (e o da orientação a entregas): as obras civis passariam a existir em dois lugares, no ramo da britagem e no ramo *Obras civis*, e o mesmo custo seria contado duas vezes (ou escapará de quem controla cada área). Correção: manter as obras civis **dentro** de cada área (*Britagem › Civil*, *Pátio › Civil*) e, se for preciso ver o total civil, usar a coluna **Área/disciplina** e um filtro, em vez de criar um ramo concorrente.

**Exercício 2.** (1) **Duplicidade provável**: 2.1 e 2.2 têm a mesma descrição, unidade e quantidade. Pode ser engano de digitação ou desmembramento legítimo; precisa ser conferido. (2) **Unidade ausente** em 2.3: 480 de quê (m? kg?). (3) **"Diversos"** em 2.4: sem especificação e com unidade **"vb"** (verba): impossível de cotar e de auditar. (4) **Unidades incoerentes** em 2.5 e 2.6: concreto de fundação em **m²** e de lajes em **m³**; o concreto se quantifica em volume (m³). Quantidade 150 em m² não permite calcular custo com preço por m³.

**Exercício 3.** Taxa correta: 58.000 ÷ 620,5 = **93,5 kg/m³**. Com 58 (toneladas lidas como kg): 58 ÷ 620,5 = **0,09 kg/m³**, algo claramente inviável para concreto armado. Isso mostra o valor do **índice de referência**: ele denuncia um erro de unidade que o Check não vê.

**Exercício 4.** Obras civis: 620,5 × 1.150,00 = R$ 713.575,00; 58.000 × 9,80 = R$ 568.400,00; total **R$ 1.281.975,00**. Participação: 1.281.975 ÷ 6.901.175 = **18,58%**. O grupo que concentra mais valor é **Equipamentos**, com R$ 5.428.000,00 = **78,65%**, que passa das Obras civis em cerca de **60 pontos percentuais** (78,65% contra 18,58%).

**Exercício 5.** A PQ registra *"Sem previsão nesta revisão"*: o bota-fora foi **deliberadamente** deixado em zero, mas a PQ não explica por quê. Perguntas possíveis: **(a)** O material excedente (1.600 m³ pela diferença simples, antes de empolamento) será **reaproveitado** em outra área ou vendido, ou precisa de **destinação** com custo de transporte e de disposição? **(b)** O balanço de terraplenagem considerou o **fator de empolamento** e a compactação, ou a diferença de volumes deve ser refeita? Uma terceira pergunta possível: o bota-fora está **fora do escopo** deste orçamento (por exemplo, a destinação é de responsabilidade do cliente)? Nesse caso, isso deve estar escrito nas premissas.

**Exercício 6.** 58.000 × 9.800 = **R$ 568.400.000,00** (568,4 milhões), ou **1.000 vezes** o valor correto de R$ 568.400,00. O Check **não avisa** porque a linha está **completa e classificada**: o Check só detecta campos vazios, valores inválidos, moeda sem câmbio e tributos impossíveis. Não sabe que a unidade está trocada. O que denuncia o erro é o **valor da linha** absurdo para o orçamento (o total líquido do Mapa saltaria de R$ 6,9 milhões para cerca de R$ 575 milhões) ou o índice de referência.

**Exercício 7.** **Editar as linhas** alteradas no Mapa existente (40 de 600), porque isso preserva preços, classificações e Nº. Substituir todos os itens apagaria o trabalho já feito. Cuidados: (1) **emitir uma revisão** antes, para guardar o "antes"; (2) anotar nas **Observações** do Mapa qual versão da PQ foi aplicada; (3) depois, usar **Comparar** (no cartão do Mapa) para conferir que só mudaram as 40 linhas esperadas; (4) se houver linhas novas, inseri-las com o **Documento de Origem** da nova PQ.

---

## Autoavaliação

1. Uma boa EAP:
   a) Pode ter o mesmo custo em dois ramos, desde que somados uma vez
   b) Cobre todo o escopo, sem sobreposição
   c) Tem sempre cinco níveis
   d) Segue sempre a divisão por disciplina
2. No código `1.2.2`, o pai do item é:
   a) `1` b) `1.2` c) `2.2` d) `1.2.2.1`
3. Um **título** na PQ é uma linha que:
   a) tem quantidade e preço próprios
   b) agrupa itens e mostra o subtotal
   c) representa um fornecedor
   d) só aparece em revisões emitidas
4. A quantidade 58 (toneladas) multiplicada por um preço de R$ 9,80/kg dá um valor:
   a) correto b) 1.000 vezes menor que o esperado c) 1.000 vezes maior d) igual ao de 58.000 kg
5. Por que não se reordena o **Nº** das linhas à mão?
   a) Porque o Excel proíbe
   b) Porque é ele que permite comparar uma revisão com a outra
   c) Porque define o BDI
   d) Porque muda a moeda

**Gabarito:** 1-b · 2-b · 3-b · 4-b · 5-b.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Unidade do preço diferente da unidade da quantidade | Valor da linha errado por fatores como 1.000, sem aviso no Check | Confira a **unidade** da cotação e compare com um índice de referência |
| Mesmo escopo em dois grupos | Custo contado em duplicidade | Princípio "sem sobreposição": cada entrega em um só lugar |
| Linha "Diversos" com valor relevante | Impossível de cotar, defender e auditar | Especifique o que é; se for provisão, trate como provisão |
| Quantidade zero sem observação | Não se sabe se é decisão ou esquecimento | Exija a observação ou volte à engenharia |
| Substituir a PQ inteira quando só 40 linhas mudaram | Perde preços e classificação já digitados | Edite as linhas alteradas e use a comparação para conferir |
| Reordenar ou renumerar as linhas à mão | A comparação entre revisões perde o vínculo | Insira novas linhas; o sistema dá o Nº seguinte |
| Não registrar a versão da PQ usada | Ninguém sabe de qual PQ o Mapa veio | Use o **Documento de Origem** e as **Observações** do Mapa |

---

## No FCapEx

- **Importar a PQ e o Documento de Origem:** [capítulo 6](../manual/06-biblioteca-e-importacao.md).
- **Criar o Mapa e montar as colunas:** [capítulo 7](../manual/07-criar-um-mapa-de-precos.md).
- **Títulos, itens, grupos e pacote na grade:** [capítulo 8](../manual/08-a-grade-de-trabalho.md).
- **Revisões, comparação e excluir uma PQ inteira:** [capítulo 11](../manual/11-revisoes-comparacao-e-saidas.md).

---

## Para ir além

- Project Management Institute, *Practice Standard for Work Breakdown Structures*. ⚠️ Confirmar edição e citação na versão final.
- Próximo módulo: **3. Do preço ao custo total** (câmbio, fretes, BDI, tributos e provisão, passo a passo).
