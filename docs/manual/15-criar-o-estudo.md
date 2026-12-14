# 15. Criar o estudo

**Para que serve:** abrir um **estudo de viabilidade** (a aba **Modelo de Negócio** do projeto) e definir as **premissas** que valem para o fluxo de caixa inteiro: tipo do projeto, horizonte, rampa de partida, taxa de desconto, IR + CSLL, depreciação e valor residual.
**Quem faz:** **Administrador** e **Orçamentista** criam e alteram. **Gerência** e **Somente leitura** veem tudo, mas não editam.
**Quanto tempo leva:** 15 minutos para um estudo novo, com as premissas já definidas pela área financeira.
**Antes de começar:** ter o projeto criado ([capítulo 4](04-clientes-e-projetos.md)), de preferência com o **Mapa de Preços** do CapEx ([capítulo 9](09-do-preco-ao-total-geral.md)), os **orçamentos de OpEx** ([capítulos 12 e 13](12-opex-do-projeto.md)) e o **Cronograma** ([capítulo 14](14-cronograma.md)). Saber a **taxa de desconto** (a TMA ou o WACC da empresa) e a alíquota de **IR + CSLL**.
**Depois deste capítulo:** você cria o estudo, escolhe o tipo certo (com receita ou redução de custo), preenche o horizonte, a rampa e as finanças, e sabe o que cada premissa muda no resultado.

> O exemplo continua sendo a **Planta de Britagem**: 1.200.000 t/ano de brita graduada, obra de 2 anos com partida em 01/03/2027 e 20 anos de operação. Os números do texto foram conferidos por teste automático.
>
> **⚠️ Premissas para validação.** A **taxa de 10% a.a.**, o **IR + CSLL de 34%**, a **depreciação em 10 anos** e a **rampa de 70% e 90%** são os valores **padrão** do sistema e do exemplo. Use as da sua empresa: taxa e alíquotas dependem do regime tributário, do setor e da política financeira, e devem ser confirmadas com a área financeira ou tributária.

---

## 1. O que é um estudo

Um **estudo** reúne, para **uma alternativa** do projeto, tudo o que a decisão de investimento precisa:

- o **CapEx** (vem dos Mapas de Preços, mais o que for adicional);
- o **OpEx** (vem dos orçamentos de OpEx do projeto, mais o que for adicional);
- a **receita** (ou a **economia**, no caso de redução de custo);
- as **premissas** financeiras, que este capítulo explica.

Com isso o sistema monta o **fluxo de caixa** ano a ano e calcula **VPL, TIR, payback, índice de lucratividade** e **custo do ciclo de vida** ([capítulo 17](17-resultados.md)).

Um projeto pode ter **vários estudos**: são as **alternativas**. No exemplo, a **Alternativa base** (frota própria) e a **Alternativa terceirizada** (carregamento por contrato). O sistema compara as duas ([capítulo 18](18-risco-e-cenarios.md)) e a Carteira escolhe entre elas ([capítulo 20](20-carteira-de-investimentos.md)).

![Modelo de Negócio do projeto, com a lista de estudos](img/15-01-modelo-de-negocio.png)

---

## 2. Passo a passo: criar o estudo

1. Abra o **projeto** e vá à aba **Modelo de Negócio**.
2. Clique em **Novo estudo**.
3. Escolha o **Projeto** (já vem o atual), escreva o **Nome da alternativa** (ex.: *Alternativa terceirizada*) e marque o **tipo** do projeto (seção 3).
4. Clique em **Criar estudo**. O estudo abre na aba **Premissas**.

![Janela Novo estudo de viabilidade](img/15-03-novo-estudo.png)

**O que já vem pronto.** O estudo novo começa com **todos os Mapas de Preços** do projeto marcados no CapEx e **todos os orçamentos de OpEx** marcados no OpEx, com as premissas padrão. Você desmarca o que não pertence a esta alternativa ([capítulo 16](16-capex-receitas-e-opex-do-estudo.md)).

![Duas alternativas do mesmo projeto na lista](img/15-04-duas-alternativas.png)

---

## 3. O tipo do estudo: com receita ou redução de custo

O **tipo** muda o que o estudo mede. Escolha com cuidado, porque ele troca o significado da terceira aba (**Receitas** ou **Economias**).

| Tipo | Quando usar | O que entra como "ganho" | Exemplo |
|---|---|---|---|
| **Com receita** (vende produto ou serviço) | O projeto cria um negócio que **vende** algo | A **receita líquida**: preço × quantidade, menos as deduções sobre a venda | A Planta de Britagem vende brita graduada |
| **Redução de custo** (economia sem × com o projeto) | O projeto não vende nada novo; ele **corta um custo** que a empresa já tem | A **economia**: os custos de hoje que **deixam de existir** | Trocar frota a diesel por correia transportadora |

**Como pensar a redução de custo.** Nas **Economias** você lança os **custos atuais que acabam** com o projeto. No **OpEx** você lança só os **custos novos** que o projeto cria (a manutenção do sistema novo, por exemplo). O que conta no caixa é a diferença.

**Exemplo numérico.** Um sistema novo custa R$ 8.000.000 de CapEx, elimina R$ 2.400.000 por ano de diesel e cria R$ 300.000 por ano de manutenção. Em 1 ano de obra e 10 de operação, com taxa de 10% e IR de 34%, o estudo dá **VPL de R$ 1,99 mi, TIR de 16,0%, payback no ano 6 e índice de lucratividade de 0,27**. O VPL é positivo (o projeto paga a taxa e ainda sobra), mas o índice é baixo: cada real investido cria só 27 centavos de valor. Compare com o índice de 1,23 da Planta de Britagem.

---

## 4. As premissas, cartão por cartão

A aba **Premissas** tem três cartões e, abaixo deles, o incentivo fiscal ([capítulo 19](19-incentivo-e-paradas.md)).

![Aba Premissas: Estudo, Horizonte e Finanças](img/15-02-premissas.png)

### 4.1 Cartão Estudo

- **Nome da alternativa:** aparece nas listas, na Carteira e no Excel. Use nomes que se distinguem de longe.
- **Tipo de projeto:** o tipo da seção 3. Dá para trocar depois, mas troque **antes** de lançar as linhas de receita ou economia, para não ter de conferir tudo de novo.
- **Observações:** texto livre. Registre aqui a origem das premissas (*"taxa conforme memorando financeiro de jan/2027"*).

### 4.2 Cartão Horizonte

| Campo | O que significa | No exemplo |
|---|---|---|
| **Ano 1 do projeto (calendário)** | O ano-calendário do primeiro ano do estudo. Só serve para **mostrar** os anos (2027, 2028…) | 2027 |
| **Anos de obra** | Quantos anos o projeto gasta CapEx **antes** de produzir | 2 |
| **Anos de operação** | Por quantos anos o projeto produz | 20 |
| **Rampa de partida** | Fração da capacidade nos **primeiros anos de operação** | 70; 90 |

O **horizonte** é a soma: **22 anos** (2 de obra + 20 de operação). O cabeçalho do estudo mostra isso na etiqueta *Horizonte 22 anos (2 obra + 20 operação)*.

**Quando o estudo está vinculado ao Cronograma**, o **Ano 1** e os **Anos de obra** vêm de lá e ficam travados (aparece o aviso *"Ano 1 e anos de obra vêm do Cronograma"*). Para digitar à mão, desvincule na aba **CapEx** ([capítulo 14](14-cronograma.md)).

**A rampa.** Uma planta nova raramente produz 100% no primeiro dia. Digite as frações separadas por ponto e vírgula. Com `70; 90`:

- o **1º ano de operação** produz **70%** da capacidade;
- o **2º ano** produz **90%**;
- do **3º ano em diante**, **100%**.

No exemplo, a receita líquida de um ano pleno é R$ 21.780.000 (1.200.000 t × R$ 20 × (1 − 9,25%)). No 2º ano de operação ela é **R$ 19.602.000** (90%) e do 3º ano em diante, R$ 21.780.000. Deixar o campo **vazio** significa produção plena desde o primeiro ano.

A rampa mexe **só nas linhas Variáveis** ([capítulo 12](12-opex-do-projeto.md)): o custo fixo existe por inteiro desde o primeiro dia, e é isso que faz a rampa doer no resultado.

### 4.3 Cartão Finanças

| Campo | O que significa | Padrão |
|---|---|---|
| **Taxa de desconto real** | A taxa mínima de retorno (TMA ou WACC), em termos **reais**, ao ano | 10% |
| **IR + CSLL** | A alíquota sobre o lucro tributável. **0** = estudo antes dos impostos | 34% |
| **Depreciação (anos)** | Prazo da depreciação **linear** do CapEx, a partir da operação | 10 |
| **Valor residual** | Parte do CapEx que a empresa **recupera** no último ano (venda, sucata) | 0% |
| **Desconto do CapEx inicial** | **No fim de cada ano do projeto** (padrão) ou **na data média do gasto**: o CapEx inicial é descontado quando sai do caixa, não no fim do ano | Fim do ano |

**Valores reais.** Todo o estudo é em **moeda de hoje**, sem inflação geral. Por isso a taxa é **real** (já sem inflação) e os preços não são corrigidos ano a ano. Custos que sobem **acima** da inflação (energia, mão de obra) entram pelo **reajuste real a.a.** da linha ([capítulo 16](16-capex-receitas-e-opex-do-estudo.md)).

**Desconto na data média do gasto.** Por padrão, todo o fluxo de um ano é descontado no **fim do ano**, inclusive o CapEx. Quem paga a obra ao longo do ano, porém, desembolsa **antes**, e isso custa dinheiro a valor presente. Com a opção **Na data média do gasto**, o CapEx inicial passa a ser descontado no **momento em que é gasto**: o CapEx dos Mapas e o adicional, pelo **Cronograma** (o estudo vinculado usa o ponto médio do custo de cada ano de obra); o **escalation** e o efeito cambial do regime nominal, pela **data do gasto de cada linha** do Mapa; e, sem essas datas, no **meio do ano**. O VPL, a TIR, o VP do CapEx (e o IL) e o payback descontado seguem a regra; o resto do fluxo (receitas, OpEx, IR) continua no fim do ano, e reinvestimentos e paradas também. O resultado costuma ser um VPL **um pouco menor** e uma TIR menor que no padrão. O campo mostra o *momento médio do gasto* (anos após o início do ano 1).

**Por que a depreciação importa.** Ela **não é saída de caixa**, mas reduz o lucro tributável e, com isso, o IR. No exemplo, o CapEx de R$ 9.693.162,87 depreciado em 10 anos dá **R$ 969.316 por ano**, a partir do 3º ano do projeto (no ano de transição, uma parte proporcional).

---

## 5. Os indicadores do topo

Logo que você preenche as premissas, o topo do estudo já se atualiza com sete indicadores. Eles são o assunto do [capítulo 17](17-resultados.md); por ora, o que importa é saber que **cada mudança de premissa recalcula tudo na hora**. Use isso para testar: mude a rampa, a taxa ou a depreciação e veja o VPL reagir.

---

## O que observar

- **O horizonte é obra + operação.** Mais anos de operação aumentam o VPL, mas com peso decrescente: um ano daqui a 20 anos vale pouco a 10% ao ano.
- **A rampa pesa.** Sem a rampa de 70% e 90%, o mesmo projeto parece melhor do que é. Se a planta realmente sai a 100% no primeiro ano, deixe vazio; se não, ponha a rampa.
- **Taxa real, preço real.** Não misture: se você usar uma taxa **nominal** (com inflação), os preços e custos teriam de ser nominais também. Por isso o CapEx dos Mapas é **real** por padrão. Se escolher o CapEx **nominal** ([capítulo 16, seção 2.1](16-capex-receitas-e-opex-do-estudo.md#21-escolher-os-mapas-de-preços)), que inclui o escalation e o câmbio previstos, use também uma taxa de desconto nominal (e lembre que o reajuste das linhas de OpEx e receita é só o que você informou nelas).
- **IR 0 é um estudo "antes dos impostos".** Útil para comparar tecnologias; não serve para a decisão final.
- **Nome da alternativa.** Será usado na Carteira. Evite *"Estudo 1"* e *"Novo estudo"*.
- **Um estudo, uma alternativa.** Não misture duas ideias num estudo só: crie outro estudo e compare.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| O botão **Novo estudo** está cinza | O projeto ainda não existe, ou seu papel não edita | Crie o projeto ([capítulo 4](04-clientes-e-projetos.md)) ou peça a um Administrador ou Orçamentista |
| **Anos de obra** e **Ano 1** não deixam digitar | O estudo está vinculado ao Cronograma | Mude o Cronograma ou desvincule na aba **CapEx** |
| A rampa não muda o VPL | Nenhuma linha está marcada como **Variável** | Marque as linhas que acompanham a produção como **Variável** |
| O VPL muda muito ao mexer na **taxa** | Esperado: projeto longo é sensível à taxa | Veja o tornado no [capítulo 18](18-risco-e-cenarios.md) |
| O estudo novo já vem com custos que não são desta alternativa | Todo estudo novo marca todos os Mapas e orçamentos | Desmarque nas abas **CapEx** e **OpEx** |

## Veja também

- Capítulo anterior: [14. Cronograma](14-cronograma.md). Próximo: [16. CapEx, receitas e OpEx do estudo](16-capex-receitas-e-opex-do-estudo.md).
- No curso: [Módulo 7. Matemática financeira de projetos](../curso/07-matematica-financeira.md) (valor do dinheiro no tempo, taxa real, TMA e WACC) e [Módulo 8. Fluxo de caixa do projeto](../curso/08-fluxo-de-caixa.md) (rampa, depreciação e IR).
