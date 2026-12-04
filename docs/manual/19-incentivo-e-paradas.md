# 19. Incentivo fiscal e paradas de manutenção

**Para que serve:** refinar o estudo com dois assuntos que mexem no caixa depois da partida: o **incentivo fiscal sobre o IR** (uma alíquota menor por alguns anos) e os **reinvestimentos** (trocas, reformas e **paradas de manutenção**), pontuais ou recorrentes.
**Quem faz:** **Administrador** e **Orçamentista**. **Gerência** e **Somente leitura** só veem.
**Quanto tempo leva:** 20 minutos para cada assunto.
**Antes de começar:** o estudo com os resultados lidos ([capítulo 17](17-resultados.md)) e a informação da área tributária sobre o incentivo (percentual, prazo, início) e da área de manutenção sobre as paradas (valor, frequência).
**Depois deste capítulo:** você liga o incentivo, lança um reinvestimento pontual e uma parada recorrente, escolhe entre **CapEx de sustentação** e **despesa** e sabe o que cada um muda no VPL.

> O exemplo é a **Alternativa base** da Planta de Britagem (VPL de R$ 10,67 mi). Os números foram conferidos por teste automático. Depois das fotos, o incentivo e os reinvestimentos **são desligados**: o resto do manual usa o estudo sem eles.
>
> **⚠️ Validação tributária e de manutenção.** O incentivo do exemplo (**75%** de redução sobre **25 pontos percentuais** da alíquota, por **10 anos**) segue o formato de benefícios como o da SUDAM e da SUDENE, mas **cada empreendimento tem direito próprio**: enquadramento, percentual, prazo, base de cálculo e obrigações acessórias devem ser confirmados com a **área tributária** e com o ato de concessão. As **paradas** (R$ 600 mil a cada 3 anos) e o **reinvestimento** (R$ 2 mi no ano 12) são **ilustrativos**: use o plano de manutenção real.

---

## 1. Incentivo fiscal sobre o IR

Alguns empreendimentos pagam **menos IR** por um tempo: o governo reduz a parte da alíquota que tem direito ao benefício. O estudo modela isso na aba **Premissas**, no cartão **Incentivo fiscal sobre o IR**, que vem **desligado**.

![Cartão Incentivo fiscal sobre o IR, com a faixa dos anos](img/19-01-incentivo-premissas.png)

### 1.1 Passo a passo

1. Em **Premissas**, marque a caixa **Incentivo fiscal sobre o IR**.
2. Preencha:

| Campo | O que é | No exemplo |
|---|---|---|
| **Redução (%)** | Quanto da parcela deixa de ser paga | 75% |
| **Sobre a parcela da alíquota (%)** | A parte da alíquota de IR + CSLL que recebe a redução (a CSLL, por exemplo, não recebe) | 25 p.p. (o IRPJ) |
| **Duração (anos)** | Por quantos anos vale | 10 |
| **Começa** | **1º ano de operação**, **1º ano com lucro tributável** ou **Ano do projeto…** (digite o ano) | 1º ano de operação |

3. O cartão mostra a **alíquota no período do incentivo** e a faixa de anos.

### 1.2 A conta da alíquota

> alíquota com incentivo = alíquota cheia − (parcela × redução)
> 34% − (25% × 75%) = 34% − 18,75% = **15,25%**

A parte da alíquota **fora** da parcela (os outros 9 pontos, a CSLL) continua **cheia**. Depois do período, a alíquota volta a **34%**.

No exemplo o incentivo vale nos **anos 2 a 11** do projeto (calendário **2028 a 2037**): começa no ano de transição, que é o primeiro ano com operação, e dura 10 anos.

**Quando usar "1º ano com lucro tributável".** Muitos benefícios só contam a partir do primeiro ano em que há **lucro** (EBITDA maior que a depreciação), e não do primeiro ano de operação. Com a rampa e a depreciação, o primeiro ano de operação pode não ter lucro: nesse caso o incentivo só começa a contar depois.

### 1.3 O que o incentivo muda

Na aba **Resultados**, o cartão **Incentivo fiscal sobre o IR** compara o estudo **sem** e **com** o benefício.

![Resultado: sem incentivo × com incentivo](img/19-02-incentivo-resultados.png)

| | Sem incentivo | Com incentivo |
|---|---|---|
| **VPL** | R$ 10,67 mi | **R$ 13,13 mi** |
| **TIR** | 23,5% | 26,8% |
| **IR + CSLL pago no horizonte** | | R$ 4,76 mi a menos (sem desconto) |

O incentivo vale **+ R$ 2,46 mi de VPL**. A caixa **Considerar o incentivo no cálculo** liga e desliga o efeito sem perder o que você preencheu.

---

## 2. Reinvestimentos: trocas, reformas e paradas

Equipamentos não duram o horizonte inteiro. Uma planta de 22 anos troca britadores, refaz revestimentos, faz paradas gerais. Esses gastos aparecem na aba **CapEx**, no cartão **Reinvestimentos ao longo da vida**. Existem dois jeitos de lançar.

![Cartão Reinvestimentos, com o lançamento recorrente aberto](img/19-03-reinvestimentos.png)

### 2.1 Reinvestimento pontual

Para um gasto que acontece **uma vez**: escolha **Pontual**, informe o **Ano** do projeto, a **Descrição** e o **Valor (R$)**, e clique em **Adicionar**.

No exemplo: **ano 12**, *Troca do britador primário*, **R$ 2.000.000**.

Ele entra no caixa do ano e **deprecia a partir do ano seguinte**. Efeito no VPL: **− R$ 0,50 mi** (de 10,67 para **10,16**). O índice de lucratividade cai de 1,23 para 1,17: o IL **não** muda o denominador (só o CapEx inicial conta), mas o VPL do numerador já desconta o reinvestimento. O custo do ciclo de vida sobe os R$ 2 mi (de R$ 374,1 para R$ 376,1 mi).

### 2.2 Parada recorrente

Para um gasto que **se repete**: escolha **Recorrente**.

| Campo | O que é | No exemplo |
|---|---|---|
| **Descrição** | Nome da parada | Parada geral |
| **Valor por parada (R$)** | Quanto custa **cada** parada, em moeda de hoje | 600.000 |
| **Primeiro ano** | Em que ano acontece a primeira | 3 |
| **A cada (anos)** | Intervalo | 3 |
| **Até o ano do projeto** | Último ano com parada. Vazio = até o fim | fim |
| **Primeiro ano conta a partir de** | **Início do projeto** (ano 1 do projeto) ou **Início da operação** (1 = 1º ano de operação) | Início da operação |
| **Tratamento** | **CapEx de sustentação** ou **Despesa do ano** (seção 2.3) | CapEx |

Antes de gravar, o sistema **prevê as paradas**: *6 paradas nos anos 5, 8, 11, 14, 17 e 20 (calendário 2031 a 2046), R$ 3,60 mi no total*, e desenha uma faixa com os anos. Confira se é o que a manutenção planejou. Contado a partir da operação, o "ano 3" é o **terceiro ano de operação**, isto é, o ano **5** do projeto (2 de obra + 3).

Depois de gravar, a linha aparece na tabela com a etiqueta *a cada 3 anos* e os botões **Editar** e **Excluir**.

### 2.3 CapEx de sustentação × despesa do ano

A mesma parada pode ser tratada de duas formas, e o resultado muda:

| Tratamento | Como entra | Efeito no IR |
|---|---|---|
| **CapEx de sustentação** | Sai do caixa no ano e **deprecia** em 10 anos | O IR cai **aos poucos**, ao longo da depreciação |
| **Despesa do ano** | Sai do caixa no ano e **abate o lucro** no mesmo ano | O IR cai **no mesmo ano** |

Na aba **Resultados**, o cartão **Paradas de manutenção** põe os três casos lado a lado: **sem parada**, **como CapEx** e **como despesa**.

![Paradas de manutenção: sem parada × CapEx × despesa](img/19-04-paradas-resultados.png)

| | Sem paradas | Como CapEx | Como despesa |
|---|---|---|---|
| **VPL** | R$ 10,67 mi | R$ 9,67 mi (− 1,00) | **R$ 9,86 mi (− 0,81)** |
| **Paradas somadas** | | R$ 3,6 mi | R$ 3,6 mi |
| **Custo do ciclo de vida** | R$ 374,1 mi | R$ 377,7 mi | R$ 377,7 mi |

O gasto é o **mesmo** (o custo do ciclo de vida não muda), mas como **despesa** o imposto cai **antes** e o VPL perde menos: **R$ 0,19 mi de diferença**. Quanto mais cedo o abatimento do IR, melhor para o VPL.

**Qual escolher?** A regra tributária e contábil manda: manutenção que **só mantém** o ativo no que ele já era é **despesa**; gasto que **aumenta a vida útil, a capacidade ou a eficiência** é **CapEx**. O sistema calcula os dois, mas **a escolha é da contabilidade** (⚠️ confirme com a área contábil).

---

## 3. Desligar o que não vale mais

- **Incentivo:** desmarque **Incentivo fiscal sobre o IR** (ou **Considerar o incentivo no cálculo**). Os campos ficam guardados.
- **Reinvestimento ou parada:** clique em **Excluir** na linha do cartão **Reinvestimentos ao longo da vida**. Para mudar uma parada recorrente, use **Editar**.

Ao excluir, o VPL volta ao valor anterior (R$ 10,67 mi no exemplo).

---

## O que observar

- **Incentivo não é desconto no CapEx.** Ele só reduz o **IR**, e só nos anos em que **há lucro**. Se o projeto não paga IR, o incentivo vale pouco.
- **A parcela fora do benefício continua cheia.** Informe a **parcela** certa (25 p.p. do IRPJ), não a alíquota toda.
- **Contagem a partir da operação.** Na dúvida sobre o ano de uma parada, olhe a **previsão** (anos e calendário) antes de gravar.
- **Parada recorrente em valores de hoje.** Como todo o estudo, é em termos reais. Para aumento real do custo, use o **reajuste** nas linhas, não na parada.
- **O IL não acompanha os reinvestimentos no denominador.** Ele continua dividindo pelo CapEx **inicial**.
- **Uma parada grande no fim do horizonte pesa pouco.** Descontada por 20 anos, vale pouco; mas o **custo do ciclo de vida** a mostra por inteiro.
- **Mesmo gasto, tratamentos diferentes.** O que muda é só o **momento** do imposto. Não "escolha" o que dá o melhor VPL: siga a contabilidade.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| *Nenhum ano do estudo usa o incentivo* | O início e a duração caem fora do horizonte | Confira **Começa** e **Duração** |
| O incentivo não mudou o VPL | O IR é 0, ou a caixa está desligada | Confira **IR + CSLL** (Premissas) e a caixa do incentivo |
| *Nenhuma parada cai dentro do horizonte* | O primeiro ano está depois do fim do projeto | Corrija o **Primeiro ano** ou a base (**projeto** ou **operação**) |
| A parada caiu no ano errado | A base está como **Início do projeto**, e não **Início da operação** (ou o contrário) | Edite a parada e troque **Primeiro ano conta a partir de** |
| O VPL caiu mais do que esperado | A parada entrou como **CapEx** (deprecia devagar) | Veja o cartão **Paradas de manutenção** e confirme o tratamento com a contabilidade |
| O botão **Adicionar** está cinza | Falta o **Ano** ou o **Valor** | Preencha os dois |
| Os botões **Editar** e **Excluir** não aparecem | Seu papel é Gerência ou Somente leitura | Peça a um Administrador ou Orçamentista |

## Veja também

- Capítulo anterior: [18. Risco e cenários](18-risco-e-cenarios.md). Próximo: [20. Carteira de Investimentos](20-carteira-de-investimentos.md).
- No curso: [Módulo 8. Fluxo de caixa do projeto](../curso/08-fluxo-de-caixa.md) (depreciação, IR, incentivos, reinvestimentos e paradas).
