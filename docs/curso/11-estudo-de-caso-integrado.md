# Módulo 11. Estudo de caso integrado

> Os números dos exemplos e dos exercícios são conferidos por testes automáticos (`src/dominio/curso_modulo11.test.ts`, mais os testes dos capítulos 9 a 21 do manual e dos módulos 7 a 10), que rodam o motor do FCapEx. Se o motor mudar, os testes avisam e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️. A **Planta de Britagem** é um projeto **fictício**: preços, durações, taxa (10% a.a.), IR + CSLL (34%), depreciação (10 anos) e rampa (70% e 90%) são **ilustrativos**. Em um caso real, use os da sua empresa.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 3h (leitura 60 min, exercícios 120 min).
**Pré-requisito:** os módulos 1 a 10, ao menos de leitura. Para executar no sistema: o [Anexo A do manual](../manual/anexo-a-caso-completo.md).
**Depois deste módulo você será capaz de:**

- conduzir um caso **do orçamento à recomendação**, ligando CapEx, OpEx, cronograma, fluxo de caixa e risco;
- **ler um resultado com ceticismo**: conferir a ordem de grandeza e entender de onde vem cada indicador;
- descobrir **o que mais pesa** na decisão e **qual é a margem de segurança**;
- montar a **recomendação ao comitê**, dizendo o que o modelo não cobre.

---

## 1. O caso

A **Siderúrgica Exemplo** quer instalar uma **planta de britagem** para produzir **1.200.000 t/ano** de brita graduada, vendida a **R$ 20/t**, com **20 anos** de operação. A diretoria pergunta: **"quanto custa, quando começa a render e vale a pena?"**.

| Dado | Valor |
|---|---|
| Projeto | Planta de Britagem · fase FEL 2 · **Classe 4** |
| Partida da obra | 01/03/2027 |
| Câmbio | US$ 1 = R$ 5,20 |
| Taxa de desconto (real) | 10% a.a. |
| IR + CSLL | 34% |
| Depreciação | linear, 10 anos |
| Rampa de produção | 70% no 1º ano de operação, 90% no 2º, 100% depois |
| Dedução sobre a venda | 9,25% |

O caminho tem **oito etapas**. Em cada uma, o módulo diz **que conta se faz**, **que número esperar** e **que pergunta responder**.

---

## 2. Etapa 1: o orçamento de CapEx e a confiança nele

**O que se faz.** Importa-se a PQ, preenche-se a grade (preço, moeda, tipo, natureza, fretes, BDI, provisão) e obtém-se o **Total geral** do Mapa ([módulos 2 e 3](03-do-preco-ao-custo-total.md); [manual, capítulos 6 a 9](../manual/09-do-preco-ao-total-geral.md)).

**Número esperado.** **R$ 8.193.162,87.** Para conferir a conta de uma linha: o concreto (620,50 m³ a R$ 1.150,00, BDI de 14,4493%, tributos de 14,25% e provisão de 5%) dá **R$ 1.000.018,33**.

**Pergunta.** *Quanto confio nesse número?* A resposta vem da **maturidade**: quanto do valor tem **preço firme** ([módulo 1](01-estimativa-e-maturidade.md); [manual, capítulo 10](../manual/10-maturidade-e-classe-aace.md)).

- Só a correia em cotação firme: **R$ 1,14 mi = 14,0%** do valor. A meta da Classe 4 é de 0% a 20%: **Dentro da meta**.
- Com o britador também em cotação firme (uma linha de **63%** do valor), sobe para **76,8%**, o que, para a Classe 4, é **Acima da meta**: o orçamento está **mais firme** do que a classe exige.

> **Lição.** O total **não mudou** (R$ 8,19 mi): mudou a **confiança**. E um percentual de maturidade é muito sensível a **uma** linha grande.

---

## 3. Etapa 2: o custo de operar

**O que se faz.** Monta-se o OpEx com orçamentos livres e os montadores de **mão de obra**, **frota** e **energia** ([módulo 5](05-custos-operacionais.md); [manual, capítulos 12 e 13](../manual/13-montadores.md)).

**Números esperados.**

| | Valor |
|---|---:|
| **OpEx de ano cheio** | **R$ 17.856.232** |
| Parte fixa | R$ 8.344.352 |
| Parte variável | R$ 9.511.880 |
| Frete e SG&A (só no custo até o destino) | R$ 6.900.000 |
| **Custo industrial** | **R$ 10.956.232 (R$ 9,13/t)** |
| **Custo até o destino** | **R$ 14,88/t** (17,856 ÷ 1,2 Mt) |

**Pergunta.** *O custo está na ordem de grandeza certa?* Compare com a receita líquida por tonelada: **R$ 20 × (1 − 9,25%) = R$ 18,15/t**. A margem **até o destino** é de **R$ 3,27/t** (18,15 − 14,88): uns **18%** da receita. É uma margem **estreita**: pequenas mudanças de preço ou custo pesam.

---

## 4. Etapa 3: o tempo e o desembolso

**O que se faz.** Monta-se o cronograma, descobre-se o caminho crítico e distribui-se o CapEx pelos anos de obra ([módulo 6](06-planejamento-e-cronograma.md); [manual, capítulo 14](../manual/14-cronograma.md)).

**Números esperados.** Obra de **530 dias** a partir de 01/03/2027; operação em **12/08/2028**. O CapEx total do estudo é **R$ 9.693.162,87** (Mapa **+ R$ 1.500.000** de licenças e terreno), com desembolso de **82,3% no ano 1** e **17,7% no ano 2** (R$ 7,98 mi e R$ 1,71 mi).

**Pergunta.** *O que a partida no meio do ano faz?* O ano 2 é de **transição**: **ainda recebe CapEx** (R$ 1,71 mi) e **já opera 54,8% do ano**, na rampa de 70%. Ignorar isso tira **R$ 2 mi** do VPL (de 10,67 para 8,66).

---

## 5. Etapa 4: o fluxo de caixa

**O que se faz.** O estudo monta o fluxo ano a ano ([módulo 8](08-fluxo-de-caixa.md); [manual, capítulos 15 a 17](../manual/17-resultados.md)).

**Um ano de operação plena (ano 4)**, em R$ mi:

| Linha | Valor | Conta |
|---|---:|---|
| Receita líquida | 21,78 | 1.200.000 t × R$ 20 × (1 − 9,25%) |
| OpEx | −17,86 | |
| **EBITDA** | **3,92** | margem de **18,0%** |
| Depreciação | 0,97 | 9,69 ÷ 10 |
| Base do IR | 2,95 | 3,92 − 0,97 |
| IR + CSLL (34%) | −1,00 | |
| **Caixa do ano** | **2,92** | EBITDA − IR |

**A forma do fluxo.**

| Ano | Fase | Caixa (R$ mi) | Acumulado (R$ mi) |
|:-:|---|---:|---:|
| 1 | obra | −7,98 | −7,98 |
| 2 | transição | −1,58 | **−9,56** (o fundo do poço) |
| 3 | operação (rampa 90%) | +2,11 | −7,45 |
| 4 | operação plena | +2,92 | −4,53 |
| 5 | operação plena | +2,92 | −1,61 |
| 6 | operação plena | +2,92 | **+1,31** → **payback** |

Duas coisas para notar:

1. **O projeto só "se paga" no ano 6** (no ano 8, descontado), porque nos anos 1 e 2 o fluxo é todo de saída e a rampa atrasa a plena capacidade. O **fundo do poço** é R$ 9,56 mi, um pouco **menos** que o CapEx (R$ 9,69 mi): no ano 2 a operação já gera um EBITDA pequeno (R$ 0,13 mi), mas o caixa do ano ainda é negativo.
2. **A depreciação acaba no ano 12**. Do ano 13 em diante, o IR **sobe** (no ano 14, R$ 1,33 mi) e o caixa cai para R$ 2,59 mi. É um **efeito tributário**, e não operacional.

---

## 6. Etapa 5: os indicadores

**O que se faz.** Lê-se o que o fluxo diz ([módulo 7](07-matematica-financeira.md)).

| Indicador | Valor | Como ler |
|---|---:|---|
| **VPL** | **R$ 10,67 mi** | Cria valor depois de pagar a taxa de 10% |
| **TIR** | **23,5% a.a.** | Bem acima da taxa exigida |
| **Payback** | ano 6 (descontado: ano 8) | Recupera o investimento no meio da vida do projeto |
| **IL** | **1,23** | R$ 1,23 de VPL para cada R$ 1,00 de CapEx (a valor presente: R$ 8,67 mi) |
| **LCC** | R$ 374,1 mi | CapEx + todo o OpEx do horizonte |

**Pergunta.** *O resultado é bom?* Ele é **positivo**, mas **repare**: o VPL de R$ 10,7 mi vem de uma margem de **18%** sobre uma receita de R$ 21,8 mi. O resultado **depende da margem**, e a margem depende do **preço e do volume**. Isso nos leva à etapa seguinte.

---

## 7. Etapa 6: o risco

**O que se faz.** Tornado, equilíbrio e cenários ([módulo 9](09-incerteza-e-risco.md); [manual, capítulo 18](../manual/18-risco-e-cenarios.md)).

**O tornado** (amplitude em R$ mi): **preço 45,3** · volume 24,1 · OpEx variável 18,6 · OpEx fixo 16,9 · taxa 6,3 · **CapEx 2,8**. O que mais pesa é o **preço de venda**; o que menos pesa, o **CapEx**: errar o CapEx em 20% mexe só R$ 1,4 mi para cada lado, ao passo que errar o preço em 20% mexe **R$ 22,6 mi**.

**A margem de segurança.** O VPL zera quando o preço cai para **R$ 18,02/t**: uma queda de **9,9%**.

| Preço (R$/t) | VPL (R$ mi) |
|---:|---:|
| 20,00 | 10,67 |
| 19,00 | 5,32 |
| 18,50 | 2,65 |
| 18,02 | 0,00 |
| 17,00 | −6,11 |

**Os cenários.** Pessimista **−R$ 18,85 mi** (sem TIR e sem payback) · base **R$ 10,67 mi** · otimista **R$ 29,52 mi**.

**Pergunta.** *O que dizer à diretoria?* Que **o projeto é bom, mas frágil ao preço**: com uma queda de 10% o valor some, e no pessimista perde-se quase o dobro do que se ganha no caso base. A conversa deve ser sobre **como proteger o preço** (contrato de longo prazo, piso) e o **volume** (contratos de fornecimento), e muito menos sobre refinar o orçamento de CapEx.

---

## 8. Etapa 7: as alternativas

**O que se faz.** Cria-se a **Alternativa terceirizada** (carregamento por contrato de R$ 4,2 mi/ano no lugar da frota própria) e compara-se ([manual, capítulo 18](../manual/18-risco-e-cenarios.md)).

| | Base (frota própria) | Terceirizada |
|---|---:|---:|
| CapEx | R$ 9,69 mi | R$ 9,69 mi |
| **VPL** | **R$ 10,67 mi** | R$ 8,70 mi |
| TIR | 23,5% | 20,9% |
| Payback | ano 6 | ano 7 |
| IL | 1,23 | 1,00 |

**Pergunta.** *Qual escolher?* Pelos números, a **base**. O contrato custa **R$ 4,2 mi por ano** contra **R$ 3,86 mi** da frota própria. ⚠️ Antes de concluir, compare as duas **sob os mesmos cenários**: uma alternativa de VPL menor pode ser menos sensível a preço e volume ([módulo 9](09-incerteza-e-risco.md)).

---

## 9. Etapa 8: a decisão em portfólio

**O que se faz.** Leva-se o estudo à **Carteira**, com os outros projetos e o orçamento por ano ([módulo 10](10-decisao-em-portfolio.md); [manual, capítulo 20](../manual/20-carteira-de-investimentos.md)).

- Com **R$ 12 mi em 2027 e R$ 8 mi em 2028**, entram a **Planta (base)** e o **Peneiramento enxuto**: VPL de **R$ 17,88 mi**, **93%** do orçamento, IL da carteira **1,08**.
- Com **R$ 8 mi em cada ano**, o ranking financia só a Planta (**R$ 10,67 mi**), mas **Peneiramento enxuto + Pátio** rendem **R$ 11,86 mi**: **R$ 1,19 mi a mais**.

**Pergunta.** *A Planta cabe?* Cabe com folga no primeiro cenário, e **disputa o orçamento** no segundo. A resposta depende de **quanto orçamento** a diretoria disponibiliza e de quanto ela valoriza **concentrar** em um projeto grande ou **dividir** em dois menores.

---

## 10. A recomendação ao comitê (modelo)

> ⚠️ **Modelo de texto**, para adaptar. Troque os números pelos do seu estudo e confira as premissas com quem as definiu.
>
> **Recomendação.** Aprovar a **Planta de Britagem, alternativa base** (frota própria): investimento de **R$ 9,7 mi** (R$ 8,2 mi dos Mapas, Classe 4, mais R$ 1,5 mi de licenças e terreno), com obra de 530 dias a partir de 01/03/2027.
>
> **Resultado.** VPL de **R$ 10,7 mi** a 10% a.a. real, TIR de **23,5%**, payback no **ano 6** e IL de **1,23**.
>
> **Risco.** O resultado é **sensível ao preço de venda**: o VPL zera com preço de **R$ 18,02/t** (queda de 9,9%). No cenário pessimista (preço e volume −10%, CapEx +15%, OpEx +10%) o VPL é de **−R$ 18,9 mi**. O CapEx é a premissa que **menos** pesa.
>
> **Condições.** Proteger o preço (contrato de longo prazo ou piso) e o volume antes do investimento. Reavaliar com cotações firmes dos equipamentos principais.
>
> **O que o modelo não cobre.** Compensação de prejuízo fiscal, capital de giro, financiamento e variação do câmbio ao longo do tempo ([Anexo C do manual](../manual/anexo-c-limites.md)).
>
> **Alternativa considerada.** A terceirização do carregamento (VPL de R$ 8,7 mi, TIR de 20,9%) tem retorno menor com o mesmo CapEx.

---

## Exercícios

Use os números das seções anteriores.

**Exercício 1 (maturidade).** Com 76,8% de preço firme, o selo da Classe 4 é *Acima da meta*. **a)** O que isso quer dizer? **b)** O que o orçamentista deveria considerar?

**Exercício 2 (ordem de grandeza).** **a)** Qual a receita líquida por tonelada? **b)** O OpEx até o destino por tonelada? **c)** A margem por tonelada e em % da receita?

**Exercício 3 (um ano cheio).** Refaça, em R$ mi: EBITDA, base do IR, IR e caixa do ano 4. Dados: receita 21,78; OpEx 17,86; depreciação 0,97.

**Exercício 4 (transição).** Por que o ano 2 tem **receita** e **CapEx** ao mesmo tempo? O que muda no VPL se isso for ignorado?

**Exercício 5 (payback).** **a)** Em que ano o acumulado é mais negativo, e quanto? **b)** Por que ele é um pouco **menor** que o CapEx (R$ 9,69 mi)? **c)** Em que ano é o payback?

**Exercício 6 (IL).** O VPL é R$ 10,67 mi e o VP do CapEx, R$ 8,67 mi. **a)** Qual o IL? **b)** Por que o VP do CapEx é menor que R$ 9,69 mi?

**Exercício 7 (equilíbrio).** **a)** Qual o preço de equilíbrio e a margem de segurança? **b)** Qual o VPL com R$ 19/t? **c)** O comitê aceita assumir o risco de preço?

**Exercício 8 (tornado).** Por que o CapEx é a **última** barra no tornado da Planta, se é o maior desembolso inicial?

**Exercício 9 (impostos).** **a)** Por que o caixa cai de R$ 2,92 mi para R$ 2,59 mi a partir do ano 13? **b)** Isso é um problema do projeto?

**Exercício 10 (a recomendação).** O pessimista dá −R$ 18,85 mi. Em uma frase, o que você diz ao comitê, e que **duas** ações propõe?

### Gabarito

**Exercício 1.** **a)** O orçamento tem **mais preço firme** do que a Classe 4 exige (0% a 20%): ele está **mais maduro** que a classe. **b)** Se a classe do projeto pode ser **revista** (por exemplo, para a 2, em que 76,8% estaria *Dentro da meta*), e se há **menos contingência** a reservar. É uma informação de **confiança**: o total do Mapa não mudou.

**Exercício 2.** **a)** 20 × (1 − 0,0925) = **R$ 18,15/t**. **b)** 17,856 ÷ 1,2 = **R$ 14,88/t**. **c)** 18,15 − 14,88 = **R$ 3,27/t**, ou 3,27 ÷ 18,15 = **18,0%** da receita.

**Exercício 3.** EBITDA = 21,78 − 17,86 = **3,92**. Base do IR = 3,92 − 0,97 = **2,95**. IR = 34% × 2,95 = **1,00**. Caixa = 3,92 − 1,00 = **2,92**.

**Exercício 4.** Porque a obra termina **no meio do ano** (12/08/2028): ele ainda **recebe CapEx** (R$ 1,71 mi) e **já opera 54,8% do ano**, com a rampa de 70%. Se ignorado (operação só a partir do ano 3), o VPL cai de **R$ 10,67 mi para R$ 8,66 mi** (e o payback vai do ano 6 para o 7).

**Exercício 5.** **a)** No **ano 2**: **−R$ 9,56 mi**. **b)** Porque no ano 2 a operação em transição já gera **EBITDA de R$ 0,13 mi** (sem IR), que abate parte do CapEx de R$ 1,71 mi do ano: o caixa do ano é −R$ 1,58 mi, e não −R$ 1,71 mi. **c)** No **ano 6**, em que o acumulado passa a **+R$ 1,31 mi**.

**Exercício 6.** **a)** 10,67 ÷ 8,67 = **1,23**. **b)** Porque o VP **desconta** o CapEx do ano 2 (R$ 1,71 mi), pago mais tarde. O IL usa só o CapEx **inicial**.

**Exercício 7.** **a)** **R$ 18,02/t**, queda de **9,9%** (a margem de segurança). **b)** **R$ 5,32 mi**. **c)** É uma decisão de **apetite a risco**: o estudo mostra o preço da decisão. A ação sensata é **proteger o preço** (contrato, piso) antes de investir.

**Exercício 8.** Porque a vida é longa (20 anos de operação): o que se ganha **todo ano** (preço, volume, custos) pesa muito mais que o CapEx, gasto **uma vez**. Um erro de 20% no CapEx mexe R$ 1,4 mi para cada lado, e no preço R$ 22,6 mi.

**Exercício 9.** **a)** Porque a **depreciação acaba no ano 12** e a base do IR deixa de ser reduzida: o IR passa a ser 34% do EBITDA (R$ 1,33 mi). **b)** **Não**: é um efeito **tributário** esperado, e não operacional. O fluxo "sobe" nos anos de depreciação e "desce" depois.

**Exercício 10.** *"O projeto é bom, mas frágil ao preço: se o preço e o volume caírem 10% ao mesmo tempo, e o CapEx e o OpEx subirem, ele destrói R$ 18,9 mi."* Ações: **(1)** proteger o **preço** com contrato de longo prazo ou piso; **(2)** garantir **volume mínimo** (contratos de fornecimento) ou reduzir o custo fixo.

---

## Autoavaliação

1. A **margem de segurança** do preço da Planta é, aproximadamente:
   a) 2% b) 10% c) 25% d) 50%
2. O **fundo do poço** do fluxo acumulado é de R$ 9,56 mi e ocorre no:
   a) ano 1 b) ano 2 c) ano 6 d) ano 12
3. O ano de **transição** tem:
   a) só CapEx b) só receita c) CapEx e receita ao mesmo tempo d) nada
4. A premissa que **mais** pesa no VPL da Planta é:
   a) CapEx b) taxa de desconto c) preço de venda d) OpEx fixo
5. O VPL da Planta **cai** quando:
   a) o preço cai b) o preço sobe c) o volume sobe d) o CapEx cai
6. O IR **sobe** a partir do ano 13 porque:
   a) a alíquota mudou b) a depreciação acabou c) o OpEx caiu d) o câmbio mudou
7. Um selo **Acima da meta** de maturidade indica:
   a) que o orçamento está errado b) que o orçamento está mais firme que a classe exige c) que falta cotação d) que o projeto não vale
8. Na recomendação ao comitê, é obrigatório dizer:
   a) só o VPL b) o VPL, o risco e o que o modelo não cobre c) só o payback d) só a TIR

**Gabarito:** 1-b · 2-b · 3-c · 4-c · 5-a · 6-b · 7-b · 8-b.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Apresentar só o VPL | Esconde a fragilidade e a margem de segurança | Mostre o tornado, o equilíbrio e os cenários |
| Gastar esforço em refinar o CapEx quando o preço manda | O CapEx pesa pouco no VPL dessa planta | Comece pela maior barra do tornado |
| Esquecer a transição | Subestima o VPL em R$ 2 mi | Vincule o estudo ao Cronograma |
| Confundir confiança com valor (maturidade × total) | O total não mudou | Leia a maturidade como medida de **confiança** |
| Estranhar a queda do caixa quando a depreciação acaba | É efeito tributário | Olhe o IR por ano |
| Comparar alternativas só no caso base | A mais barata pode ser a mais frágil | Compare sob os mesmos cenários |
| Omitir o que o modelo não cobre | O comitê supõe o que não existe | Cite o Anexo C |

---

## No FCapEx

- **Refazer o caso inteiro no sistema, com os números esperados:** [Anexo A do manual](../manual/anexo-a-caso-completo.md).
- **Fórmulas de cada conta:** [Anexo B do manual](../manual/anexo-b-formulas.md).
- **Limites do modelo:** [Anexo C do manual](../manual/anexo-c-limites.md).
- **Roteiro para preparar o estudo do comitê:** [manual, capítulo 22](../manual/22-roteiros-e-boas-praticas.md).

---

## Para ir além

- Refaça o caso com **o seu** projeto: use a lista do [capítulo 22 do manual](../manual/22-roteiros-e-boas-praticas.md) e o [banco de exercícios](anexo-banco-de-exercicios.md).
- Estude **opções reais**, **fluxo do acionista** e **compensação de prejuízo fiscal**, que ficam fora do modelo ([Anexo C](../manual/anexo-c-limites.md)).
- Leia as **leituras sugeridas** do [anexo do curso](anexo-leituras.md).
