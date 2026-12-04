# Módulo 9. Incerteza e risco

> Os números dos exemplos e dos exercícios são conferidos por um teste automático (`src/dominio/curso_modulo9.test.ts`), que roda o motor do FCapEx. Se o motor mudar, o teste avisa e o texto é revisto.
>
> **Pontos para revisão especializada** estão marcados com ⚠️. Os números do **Projeto Alfa** (em R$ mil) são didáticos. As **variações** usadas nos testes (±20%, cenários de −10% e +10%) são valores padrão do sistema: a incerteza real de cada premissa deve ser definida por quem conhece o projeto.

**Para quem:** orçamentista, engenheiro de custos, analista de investimentos e gestor.
**Tempo estimado:** 2h (leitura 50 min, exercícios 70 min).
**Pré-requisito:** [Módulo 1](01-estimativa-e-maturidade.md) (estimativa e maturidade), [Módulo 7](07-matematica-financeira.md) e [Módulo 8](08-fluxo-de-caixa.md). Para executar no sistema: [manual, capítulo 18](../manual/18-risco-e-cenarios.md).
**Depois deste módulo você será capaz de:**

- distinguir **incerteza** de **risco** e dizer de onde vem a incerteza de um estudo;
- fazer uma **análise de sensibilidade** e ler um **gráfico tornado**;
- calcular o **ponto de equilíbrio** (preço, volume e CapEx em que o VPL chega a zero) e a **margem de segurança**;
- montar e interpretar **cenários** pessimista, base e otimista;
- explicar por que **a soma dos efeitos isolados não é o efeito combinado**;
- apontar os **limites** dessas ferramentas e apresentar o risco ao decisor.

---

## 1. Incerteza e risco

- **Incerteza** é não saber o valor de uma premissa: o preço de venda em 2035, o CapEx final, a produção do 1º ano.
- **Risco** é o **efeito dessa incerteza no resultado**: *"se o preço cair 10%, o VPL cai R$ 10 mi"*.

Todo estudo de viabilidade é uma previsão, e a previsão erra. O trabalho da análise de risco não é adivinhar, e sim **descobrir quais erros doem** e **o que fazer a respeito** (contratar o preço, reduzir o CapEx incerto, reservar contingência).

### 1.1 De onde vem a incerteza

| Premissa | Fonte da incerteza | Onde o FCapEx a mostra |
|---|---|---|
| **CapEx** | Classe do orçamento, maturidade das cotações, escopo ([módulo 1](01-estimativa-e-maturidade.md)) | Classe AACE e maturidade do Mapa |
| **Preço e volume** | Mercado, contratos, concorrência | Tornado e cenários |
| **OpEx** | Preços de insumos, produtividade, escopo da operação | Tornado e cenários |
| **Prazo** | Obras, entregas, licenças ([módulo 6](06-planejamento-e-cronograma.md)) | Cronograma e ano de transição |
| **Taxa de desconto** | Custo de capital, política financeira | Tornado |

---

## 2. Análise de sensibilidade

A **sensibilidade** responde: *quanto o VPL muda quando uma premissa muda, e as outras ficam como estão?* O método:

1. Parta do caso base (VPL-base).
2. Varie **uma** premissa (por exemplo, o preço −10%).
3. Recalcule o VPL e registre a diferença.
4. Volte ao caso base e repita com outra premissa.

### 2.1 O Projeto Alfa

(R$ mil, VPL-base de **1.199,35**.)

| Variação isolada | VPL | Diferença | Em % do VPL-base |
|---|---|---|---|
| Preço −10% | 171,08 | −1.028,27 | **−85,7%** |
| Preço +10% | 2.227,63 | +1.028,28 | +85,7% |
| Volume −10% | 385,30 | −814,05 | **−67,9%** |
| Volume +10% | 2.013,40 | +814,05 | +67,9% |
| CapEx +20% | 322,21 | −877,14 | −73,1% |
| CapEx −20% | 2.076,49 | +877,14 | +73,1% |
| OpEx fixo +20% | 688,26 | −511,09 | −42,6% |
| OpEx variável +20% | 770,90 | −428,45 | −35,7% |
| Taxa +2 p.p. (12%) | 822,91 | −376,44 | −31,4% |
| Taxa −2 p.p. (8%) | 1.622,22 | +422,87 | +35,3% |

Uma queda de **10% no preço** tira **86%** do VPL do Alfa. O projeto tem **pouca gordura**.

---

## 3. O gráfico tornado

O **tornado** organiza a sensibilidade num gráfico: cada premissa é uma barra horizontal, do **pior** ao **melhor** VPL, e as barras ficam em **ordem de tamanho**: a maior em cima (daí o formato de funil, ou de tornado).

**Projeto Alfa** (variações de ±20%, taxa de ±2 p.p.):

| Premissa | VPL no pior | VPL no melhor | **Amplitude** |
|---|---|---|---|
| **Preço do produto** | −857,20 | 3.205,32 | **4.062,52** |
| **Volume** | −428,75 | 2.804,98 | 3.233,73 |
| **CapEx** | 322,21 | 2.076,49 | 1.754,28 |
| **OpEx fixo** | 688,26 | 1.710,45 | 1.022,19 |
| **OpEx variável** | 770,90 | 1.627,80 | 856,90 |
| **Taxa de desconto** | 822,91 | 1.622,22 | 799,31 |

**Como ler:**

- O que importa é a **amplitude**: preço e volume dominam, e a taxa pesa menos.
- **Em vermelho ficam os VPL negativos**: só o preço, no extremo, leva o Alfa ao prejuízo (VPL de −857).
- **O tornado orienta o esforço.** Se o preço é a barra maior, vale mais **fechar o preço em contrato** do que refinar o orçamento.

### 3.1 O mesmo gráfico, em outro projeto

Na **Planta de Britagem** (vida de 20 anos de operação), a ordem é outra: **preço** (amplitude de R$ 45,3 mi), **volume** (24,1), **OpEx variável** (18,6), **OpEx fixo** (16,9), **taxa** (6,3) e, por último, o **CapEx** (2,8). No Alfa (5 anos de operação), o CapEx fica em **3º**. A razão: num projeto de **vida curta**, o CapEx pesa mais no VPL; num de **vida longa**, o que decide é o que se ganha todo ano. **A ordem do tornado muda de projeto para projeto**, e não se pode copiar de um caso para outro.

> **Limite:** os ±20% do tornado são **iguais** para todas as premissas. Se você sabe que o preço está fechado em contrato e o CapEx é classe 5, o ±20% igual passa uma impressão errada: o CapEx merece uma faixa maior. Leia o tornado **junto com o que você sabe** sobre cada premissa.

---

## 4. Ponto de equilíbrio e margem de segurança

O **ponto de equilíbrio** (*break-even*) de uma premissa é o valor em que **o VPL chega a zero**, mantendo o resto. A **margem de segurança** é a distância entre o previsto e esse ponto.

| | Alfa | Planta de Britagem |
|---|---|---|
| **Preço de equilíbrio** | −11,7% (receita de 4.240,14 em vez de 4.800) | **−9,9%** (R$ **18,02/t** em vez de R$ 20) |
| **Volume de equilíbrio** | | **−17,6%** |
| **CapEx de equilíbrio** | | **+151%** |

**Como ler (Planta):**

- O preço pode cair **9,9%** antes de o projeto deixar de pagar a taxa: **a margem de segurança do preço é de uns 10%**. Com R$ 19/t, o VPL ainda é de R$ 5,3 mi; com **R$ 18/t**, é de **−R$ 0,09 mi** (zero, na prática); com R$ 17/t, de −R$ 6,1 mi.
- O **volume** tem margem maior (17,6%).
- O **CapEx** só quebra o projeto com **+151%**. Um erro de orçamento, mesmo grande, não derruba a Planta; um erro de preço sim.
- A **TIR** acompanha: com preço −10%, cai de 23,5% para **9,9%**, abaixo da taxa de 10%.

A margem de segurança é a resposta mais útil para o decisor: *"em que ponto este projeto deixa de valer a pena?"*

---

## 5. Cenários

Os **cenários** variam **várias premissas ao mesmo tempo**. O FCapEx traz três:

| Variação | Pessimista | Base | Otimista |
|---|---|---|---|
| Preço | −10% | 0 | +10% |
| Volume | −10% | 0 | +5% |
| CapEx | +15% | 0 | −5% |
| OpEx | +10% | 0 | −5% |

(Padrão do sistema, ajustável por estudo.)

**Projeto Alfa:**

| | Pessimista | Base | Otimista |
|---|---|---|---|
| CapEx | 6.900 | 6.000 | 5.700 |
| **VPL** | **−1.646,35** | 1.199,35 | **3.094,10** |
| TIR | 0,3% | 17,4% | 28,9% |
| Payback | ano 6 | ano 5 | ano 4 |

**Planta de Britagem:** pessimista **−R$ 18,85 mi** (sem TIR e sem payback), base **+R$ 10,67 mi**, otimista **+R$ 29,52 mi**.

### 5.1 A soma dos efeitos isolados não é o efeito combinado

Na Planta, o cenário pessimista combina quatro mudanças. Isoladamente, cada uma tira do VPL:

| Mudança isolada | Efeito no VPL (R$ mi) |
|---|---|
| Preço −10% | −10,76 |
| Volume −10% | −6,03 |
| CapEx +15% | −1,06 |
| OpEx +10% | −8,92 |
| **Soma** | **−26,76** |
| **Efeito do cenário (tudo junto)** | **−29,52** |

O efeito combinado é **maior** (R$ 2,8 mi a mais) que a soma. **Os efeitos se multiplicam**: o preço menor vezes o volume menor dá uma receita menor que a soma das duas quedas separadas, e o OpEx maior pesa sobre um caixa que já encolheu. Por isso **não se estima o cenário somando as barras do tornado**: rode o cenário. (No otimista, ao contrário, o combinado, +18,85, passa da soma, +18,40.)

### 5.2 O que o cenário é, e o que não é

- **É** um teste de estresse: *"se tudo der errado ao mesmo tempo, o que acontece?"*.
- **Não é** uma previsão, e **não tem probabilidade**. Nada diz que o pessimista é "20% provável".
- **Pessimista com VPL negativo não é "não faça".** É "saiba o risco, e responda quem o assume".
- **Os ajustes são seus.** Ajuste à incerteza real: CapEx classe 5 pede um pessimista bem maior que +15%; um preço fechado em contrato pede menos.

---

## 6. Limites das ferramentas

| Ferramenta | O que faz bem | O que **não** faz |
|---|---|---|
| **Sensibilidade e tornado** | Mostra onde olhar | Varia uma coisa por vez: ignora que preço e volume costumam andar juntos (correlação) |
| **Cenários** | Mostra o efeito do conjunto | Poucos pontos (3); sem probabilidade |
| **Equilíbrio** | Dá a margem de segurança | Também é "uma por vez" |
| **Simulação de Monte Carlo** (⚠️ **não está no FCapEx**) | Sorteia milhares de combinações e dá a probabilidade de VPL negativo | Exige distribuições de probabilidade para cada premissa |

O FCapEx **não** calcula probabilidades. Ele mostra **faixas** (o que acontece se...), e o julgamento sobre quão provável é cada uma é **de quem conhece o projeto**.

**Riscos que as ferramentas não enxergam:** mudança de escopo, risco regulatório, risco de partida (a planta não chega a 100%), eventos raros (acidentes, greves). Eles viram **premissas** (rampa mais longa, CapEx adicional) ou **notas** no estudo.

---

## 7. Como apresentar o risco

1. **Diga o caso base e a margem de segurança.** *"VPL de R$ 10,7 mi; o preço pode cair 10% antes de zerar."*
2. **Mostre o tornado** e diga a **premissa dominante**.
3. **Mostre o pessimista** e diga **quem assume** esse risco.
4. **Diga o que reduz o risco**: contrato de venda, preço fixo de fornecedores, escopo mais maduro, contingência.
5. **Registre as variações usadas** (nas Observações do estudo).

---

## 8. Boas práticas e armadilhas

- **Olhe primeiro a premissa dominante** e só depois as demais.
- **Calibre os cenários** à incerteza de cada premissa; não use os padrões sem pensar.
- **Rode cenários; não some barras.**
- **Distinga "impacto" de "probabilidade".** Uma premissa de grande impacto e baixa incerteza (preço fechado) pesa menos que uma de impacto médio e incerteza enorme.
- **Não confunda margem de segurança com garantia.**
- **Cuidado com o viés de otimismo.** Estudos tendem a subestimar CapEx e prazo, e superestimar preço e volume.
- **Compare alternativas sob os mesmos cenários.** Uma alternativa de VPL menor e menos sensível pode ser melhor.

---

## Exercícios

Use o **Projeto Alfa** (VPL-base de 1.199,35 mil), exceto onde indicado.

**Exercício 1 (variações).** **a)** Com preço −10%, o VPL do Alfa é 171,08. Qual a diferença e quanto ela representa do VPL-base? **b)** Com volume −10%, o VPL é 385,30. Qual a diferença? **c)** Qual das duas premissas pesa mais?

**Exercício 2 (tornado).** Ordene as seis premissas do Alfa pelo tamanho da barra (amplitude) e diga: **a)** qual é a dominante; **b)** qual a posição do CapEx; **c)** qual a única premissa que leva o VPL a ficar negativo nos extremos do tornado.

**Exercício 3 (comparar projetos).** Na Planta de Britagem, o CapEx é a **última** barra do tornado; no Alfa, é a **terceira**. Explique a diferença.

**Exercício 4 (equilíbrio).** **a)** Qual o preço de equilíbrio do Alfa (em % abaixo do previsto)? **b)** Qual a receita correspondente, em R$ mil? **c)** O preço de equilíbrio da Planta é de R$ 18,02/t contra R$ 20/t. Qual a margem de segurança em %? **d)** O VPL com preço de R$ 19/t, na Planta, é maior ou menor que o base? Em quanto, aproximadamente?

**Exercício 5 (cenários).** Rode, de cabeça, o raciocínio: **a)** O pessimista do Alfa dá VPL de −1.646,35 e CapEx de 6.900. Por que o CapEx é 6.900? **b)** O otimista tem CapEx de 5.700: de que variação vem? **c)** O pessimista do Alfa tem TIR de 0,3%, abaixo da taxa de 10%. O que isso confirma?

**Exercício 6 (soma × combinado).** Na Planta, as quatro mudanças do pessimista isoladas dão −10,76, −6,03, −1,06 e −8,92 (R$ mi). **a)** Qual a soma? **b)** O cenário pessimista dá −29,52. Por que é maior que a soma?

**Exercício 7 (CapEx de classe 5).** Com CapEx 50% maior: **a)** O Alfa tem VPL de −993,50. O projeto ainda vale a pena? **b)** A Planta tem VPL de +7,14 mi. O que isso diz sobre o risco de CapEx em cada projeto? **c)** Que conclusão sobre onde gastar esforço de estimativa?

**Exercício 8 (limites).** O diretor pergunta: *"Qual a probabilidade de o pessimista acontecer?"* O que você responde?

**Exercício 9 (reflexão).** O pessimista da Planta dá VPL de −R$ 18,85 mi. O gerente diz: *"Então o projeto é arriscado demais: vamos cancelar."* O que você responde? Que alternativas à decisão de cancelar você apresenta?

### Gabarito

**Exercício 1.** **a)** 171,08 − 1.199,35 = **−1.028,27**, ou **−85,7%** do VPL-base. **b)** 385,30 − 1.199,35 = **−814,05** (−67,9%). **c)** O **preço**.

**Exercício 2.** Ordem: **preço** (4.062,52), **volume** (3.233,73), **CapEx** (1.754,28), **OpEx fixo** (1.022,19), **OpEx variável** (856,90), **taxa** (799,31). **a)** O preço. **b)** **3ª**. **c)** O **preço** (VPL de −857,20 com preço −20%) e o **volume** (−428,75 com volume −20%): são os dois que ficam negativos.

**Exercício 3.** Na Planta há **20 anos de operação**: o que se ganha todo ano (preço, volume, custos) pesa muito mais que o CapEx, gasto uma vez. No Alfa há **5 anos de operação**: o CapEx é uma parte grande do que o projeto precisa recuperar, e pesa mais. **A ordem muda com a vida do projeto.**

**Exercício 4.** **a)** **−11,66%**. **b)** 4.800 × (1 − 0,1166) = **R$ 4.240,14 mil**. **c)** (20 − 18,02) ÷ 20 = **9,9%**: o preço pode cair cerca de 10% antes de o VPL zerar. **d)** **Menor**: **R$ 5,32 mi** contra R$ 10,67 mi, ou seja, uns **R$ 5,3 mi a menos** para cada R$ 1 a menos no preço por tonelada.

**Exercício 5.** **a)** 6.000 × 1,15 = **6.900** (CapEx +15% no pessimista). **b)** 6.000 × 0,95 = **5.700** (CapEx −5% no otimista). **c)** Que, no pessimista, o projeto rende **praticamente zero**: com a TIR abaixo da taxa exigida, o VPL é negativo.

**Exercício 6.** **a)** −10,76 − 6,03 − 1,06 − 8,92 = **−26,77** (−26,76 com os decimais exatos). **b)** Porque os efeitos **se multiplicam**: o preço e o volume menores reduzem a receita **juntos** (a perda é maior que a soma das duas separadas), e o OpEx maior corrói um caixa que já diminuiu.

**Exercício 7.** **a)** **Não**: com VPL negativo, o Alfa deixa de pagar a taxa de 10%. **b)** A Planta **continua** positiva (R$ 7,14 mi): ela suporta um erro de CapEx de +50%. O seu **equilíbrio** é com +151%. **c)** No Alfa, vale **gastar esforço** em melhorar a estimativa de CapEx (e em contingência); na Planta, o esforço rende mais se for para **preço e volume**.

**Exercício 8.** Que o FCapEx **não calcula probabilidades**: o cenário é um **teste de estresse**, não uma previsão. Para uma probabilidade seria preciso modelar a distribuição de cada premissa (por exemplo, por simulação de Monte Carlo), e isso exige dados que o estudo normalmente não tem. O que dá para dizer é: *"se o preço e o volume caírem juntos, o projeto perde R$ 18,9 mi. Quanto isso é provável é um julgamento da área comercial"*.

**Exercício 9.** O pessimista **combina** quatro coisas ruins ao mesmo tempo, e o resultado depende sobretudo de **preço e volume** (o CapEx quase não importa). Em vez de cancelar, **reduza o risco**: (1) **fechar o preço** em contrato de longo prazo, ou com piso; (2) **volume mínimo** garantido (take-or-pay); (3) reduzir o **custo fixo** (terceirizar, escalonar a equipe) para cair menos quando o volume cai; (4) **faseamento** do investimento; (5) verificar se o pessimista é realista: ele combina quatro eventos adversos ao mesmo tempo. A decisão é **quanto risco a empresa aceita**, e o estudo mostra o preço dele.

---

## Autoavaliação

1. **Risco**, na análise de investimento, é:
   a) não saber o valor de uma premissa b) o efeito dessa incerteza no resultado c) o VPL negativo d) a taxa de desconto
2. O **gráfico tornado** mostra:
   a) cada premissa variando sozinha, em ordem de efeito no VPL b) o fluxo de caixa c) o payback d) a probabilidade de cada cenário
3. A **premissa dominante** do tornado é a que:
   a) tem a maior barra b) tem a menor barra c) vem primeiro na tela d) está em dólar
4. O **preço de equilíbrio** é o preço em que:
   a) o VPL é máximo b) o VPL é zero c) a TIR é 100% d) o payback é 1 ano
5. A **soma dos efeitos isolados** das mudanças do cenário pessimista:
   a) sempre é igual ao efeito combinado b) pode ser diferente do efeito combinado, porque os efeitos se multiplicam c) é sempre maior d) não existe
6. Os **cenários** do FCapEx:
   a) têm probabilidade calculada b) são testes de estresse sem probabilidade c) substituem a sensibilidade d) são fixos
7. Em um projeto de **vida curta**, comparado a um de vida longa, o **CapEx** tende a pesar:
   a) menos b) mais c) igual d) nada
8. Um cenário pessimista com **VPL negativo** significa:
   a) que o projeto deve ser cancelado b) que se deve conhecer e tratar o risco antes de decidir c) que o estudo está errado d) que a taxa é alta

**Gabarito:** 1-b · 2-a · 3-a · 4-b · 5-b · 6-b · 7-b · 8-b.

---

## Erros típicos

| Erro | Por que é um problema | Como evitar |
|---|---|---|
| Somar as barras do tornado para estimar o cenário | Os efeitos se multiplicam | Rode o cenário no sistema |
| Usar os ±20% iguais para todas as premissas | Passa a impressão de igual incerteza | Leia o tornado com o que você sabe sobre cada premissa |
| Tomar o cenário como previsão | Cenário não tem probabilidade | Chame de "teste de estresse" |
| Cancelar por causa do pessimista, sem olhar a causa | Perde a chance de reduzir o risco | Veja a premissa dominante e as salvaguardas |
| Gastar esforço no que pouco mexe | Refinar CapEx quando o preço manda | Comece pela maior barra |
| Esquecer correlações (preço e volume juntos) | Subestima o risco combinado | Use cenários |
| Copiar o tornado de outro projeto | A ordem muda com a vida e a estrutura de custos | Rode para cada estudo |
| Não registrar as variações usadas | Ninguém sabe de onde vieram | Anote nas **Observações** do estudo |

---

## No FCapEx

- **Tornado e cenários:** [manual, capítulo 18](../manual/18-risco-e-cenarios.md) (abas **Resultados** e **Risco e cenários**).
- **Ajustar as variações dos cenários:** [manual, capítulo 18](../manual/18-risco-e-cenarios.md), seção 2.
- **Classe e maturidade do CapEx (a incerteza do orçamento):** [manual, capítulo 10](../manual/10-maturidade-e-classe-aace.md).
- **Comparar alternativas sob os mesmos cenários:** [manual, capítulo 18](../manual/18-risco-e-cenarios.md), seção 3.

---

## Para ir além

- Estude a **simulação de Monte Carlo** e as **distribuições triangulares** (mínimo, mais provável, máximo), que dão a **probabilidade** de VPL negativo. ⚠️ Não faz parte do FCapEx; é uma extensão comum na prática.
- Estude **opções reais** (flexibilidade de adiar, expandir ou abandonar), que a análise de VPL tradicional ignora.
- Estude como a sua empresa define **contingência** de CapEx por classe de estimativa ([módulo 1](01-estimativa-e-maturidade.md)).
- Próximo módulo: **10. Decisão em portfólio** (como escolher entre vários projetos com orçamento limitado).
