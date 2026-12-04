# 18. Risco e cenários

**Para que serve:** descobrir **o que pode derrubar o VPL** (gráfico tornado), ver o resultado em um **cenário pessimista** e em um **otimista**, e **comparar alternativas** do mesmo projeto lado a lado.
**Quem faz:** todos os papéis veem. **Administrador** e **Orçamentista** ajustam as variações dos cenários.
**Quanto tempo leva:** 20 minutos.
**Antes de começar:** o estudo com resultados lidos ([capítulo 17](17-resultados.md)). Para comparar alternativas, ter pelo menos **dois estudos** no mesmo projeto ([capítulo 15](15-criar-o-estudo.md)).
**Depois deste capítulo:** você lê o tornado, ajusta os cenários, descobre a **margem de segurança** do projeto e escolhe entre alternativas olhando mais que o VPL.

> O exemplo é a **Planta de Britagem**. O estudo base tem VPL de R$ 10,67 mi, e a alternativa terceirizada, R$ 8,70 mi. Os números foram conferidos por teste automático.
>
> **⚠️ Variações para validação.** O tornado varia cada premissa em **±20%** (a taxa em **±2 pontos percentuais**), e os cenários usam **−10% e +10% de preço**, **±10% e 5% de volume**, **+15% e −5% de CapEx**, **+10% e −5% de OpEx**. São valores **padrão**: ajuste-os à incerteza real de cada projeto (um CapEx classe 4 pode variar de −30% a +50%, por exemplo; veja [capítulo 10](10-maturidade-e-classe-aace.md)).

---

## 1. O tornado: o que mais mexe no VPL

Na aba **Resultados**, o cartão **O que mais mexe no VPL** mostra o **gráfico tornado**: cada premissa varia **sozinha**, para pior e para melhor, e o sistema mostra o VPL em cada ponta. As barras ficam em ordem, da que mais mexe (no alto) para a que menos mexe.

![Gráfico tornado do VPL](img/18-01-tornado.png)

Resultado da **Alternativa base** (VPL base: **R$ 10,67 mi**):

| Premissa | Para pior | Para melhor | Amplitude |
|---|---|---|---|
| **Preço do produto** (±20%) | −13,58 | +31,70 | **45,28** |
| **Volume** (±20%) | −1,50 | +22,57 | 24,07 |
| **OpEx variável** (±20%) | +1,33 | +19,92 | 18,59 |
| **OpEx fixo** (±20%) | +2,16 | +19,03 | 16,87 |
| **Taxa de desconto** (±2 p.p.) | +7,90 | +14,24 | 6,34 |
| **CapEx** (±20%) | +9,26 | +12,08 | 2,82 |

(VPL em R$ milhões.)

### 1.1 Como ler

- **O preço manda.** Uma queda de 20% no preço leva o VPL de **+10,7** para **−13,6**. O projeto é muito sensível a preço: a **margem de segurança** é de uns 10% (com R$ 18/t, em vez de R$ 20, o VPL fica em torno de zero).
- **O CapEx quase não importa.** Errar o CapEx em 20% mexe só R$ 1,4 mi para cada lado. **Gastar muito tempo orçamentando e pouco tempo discutindo o preço de venda é um erro comum.**
- **Volume e OpEx** vêm depois, e o **OpEx variável pesa mais que o fixo**: ele cresce junto com o volume.
- **A taxa** mexe pouco aqui, mas pesa mais em projetos longos e de retorno tardio.

A pergunta que o tornado responde é: *onde vale a pena reduzir a incerteza antes de decidir?* Aqui: **fechar o preço em contrato** vale mais que refinar o orçamento.

---

## 2. Cenários: pessimista, base e otimista

Na aba **Risco e cenários**, o cartão **Cenários** mostra três colunas lado a lado.

![Cenários pessimista, base e otimista](img/18-02-cenarios.png)

Cada cenário **combina** todas as variações **ao mesmo tempo**, ao contrário do tornado, que varia uma por vez:

| Variação | Pessimista | Otimista |
|---|---|---|
| Preço do produto (ou economia gerada) | −10% | +10% |
| Volume | −10% | +5% |
| CapEx | +15% | −5% |
| OpEx | +10% | −5% |

Os valores ficam numa tabela editável logo abaixo dos cartões: **digite a porcentagem** e tecle Enter. Elas valem **para este estudo**.

Resultado da **Alternativa base**:

| | Pessimista | Base | Otimista |
|---|---|---|---|
| **CapEx** | R$ 11,15 mi | R$ 9,69 mi | R$ 9,21 mi |
| **VPL** | **−R$ 18,85 mi** | R$ 10,67 mi | **R$ 29,52 mi** |
| **TIR** | sem TIR (fluxo negativo) | 23,5% | 44,9% |
| **Payback** | não paga | ano 6 | ano 4 |

### 2.1 Como ler

- **O pessimista é duro.** Com preço e volume 10% menores e custos maiores, o projeto **destrói R$ 18,9 mi** de valor: sem TIR e sem payback. Essa combinação é a que **a diretoria precisa ver**. Ela mostra que o resultado depende de **preço e volume**, não do orçamento.
- **O cenário não é a previsão.** É um teste de estresse. Um cenário pessimista com VPL negativo não quer dizer "não faça"; quer dizer "saiba o risco que está assumindo".
- **Use cenários para decidir salvaguardas.** Contrato de venda de longo prazo (preço), cláusula de volume mínimo, escopo de CapEx com reserva.
- **Ajuste ao tamanho da incerteza.** Se o CapEx é classe 5, o pessimista de +15% é pouco; se o preço tem contrato firme, −10% é muito.

---

## 3. Comparar alternativas

O cartão **Comparar alternativas** (na mesma aba) mostra os **outros estudos do mesmo projeto**, lado a lado com o atual. Para ter o que comparar, crie outra alternativa em **Modelo de Negócio → Novo estudo**.

![Comparar alternativas do projeto](img/18-03-comparar-alternativas.png)

No exemplo, a **Alternativa base** (frota própria) contra a **Alternativa terceirizada** (carregamento por contrato, R$ 4,2 mi por ano):

| | Alternativa base | Alternativa terceirizada |
|---|---|---|
| CapEx | R$ 9,69 mi | R$ 9,69 mi |
| OpEx anual | R$ 17,86 mi | R$ 18,20 mi |
| **VPL** | **R$ 10,67 mi** | R$ 8,70 mi |
| TIR | 23,5% | 20,9% |
| Payback | ano 6 | ano 7 |
| Custo do ciclo de vida | R$ 374 mi | R$ 381 mi |

### 3.1 Como ler

- **A base vence por R$ 1,97 mi de VPL.** Pagar R$ 4,2 mi por ano a um terceiro custa mais que a frota própria (R$ 3,86 mi por ano, já incluindo a parcela dos equipamentos).
- **O CapEx é o mesmo.** Nesse exemplo a terceirização não reduz o investimento nos Mapas. Em um caso real, a terceirização costuma **tirar equipamentos do CapEx**: aí a conta muda, e a alternativa pode ganhar no **índice de lucratividade** (menos CapEx para o mesmo VPL) mesmo perdendo no VPL.
- **Compare em VPL, IL e LCC, não só em CapEx.** A alternativa mais barata de construir raramente é a mais barata de ter.
- **Quem decide entre elas é a Carteira**, quando há orçamento limitado ([capítulo 20](20-carteira-de-investimentos.md)): só **uma alternativa por projeto** entra.

---

## O que observar

- **Tornado: uma variável por vez. Cenário: tudo junto.** Os dois se complementam: o tornado diz **onde olhar**, o cenário diz **quanto dói**.
- **A amplitude, não o sinal.** O que importa é o tamanho da barra.
- **Os ±20% do tornado são iguais para todas as premissas.** Se você sabe que o preço é firme e o CapEx é incerto, um ±20% igual dá a impressão errada. Use o bom senso ao ler.
- **Cenários editáveis.** Registre nas **Observações** do estudo de onde vieram as variações (ex.: *"CapEx classe 4: −15% a +30%"*).
- **O pessimista com VPL negativo é normal em projeto sensível a preço.** O que importa é quem assume esse risco.
- **Compare alternativas com as mesmas premissas.** Taxa, horizonte e rampa iguais, se não a comparação é injusta.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| **Comparar alternativas**: "Ainda não há outra alternativa neste projeto" | O projeto só tem um estudo | Crie outra alternativa em **Modelo de Negócio → Novo estudo** |
| A alternativa não aparece na comparação | Está em **outro projeto** | A comparação só mostra estudos do **mesmo** projeto |
| O cenário pessimista não tem TIR nem payback | O fluxo fica negativo no horizonte | Esperado. É a informação do cenário |
| Os cenários não mexeram no tornado | São contas diferentes | O tornado usa ±20% fixos; os cenários, as variações da tabela |
| Os percentuais dos cenários não deixam editar | Seu papel é Gerência ou Somente leitura | Peça a um Administrador ou Orçamentista |
| As duas alternativas dão o mesmo VPL | Os dois estudos têm os mesmos dados | Confira se as alternativas diferem de fato (Mapas, orçamentos, linhas) |
| A alternativa nova tem VPL muito diferente por motivo que você não entende | O estudo novo marcou todos os Mapas e orçamentos | Confira as caixas **Usar** das abas **CapEx** e **OpEx** |

## Veja também

- Capítulo anterior: [17. Resultados](17-resultados.md). Próximo: [19. Incentivo fiscal e paradas de manutenção](19-incentivo-e-paradas.md).
- Antes: [10. Maturidade e classe AACE](10-maturidade-e-classe-aace.md) (a incerteza do CapEx).
- No curso: [Módulo 9. Incerteza e risco](../curso/09-incerteza-e-risco.md) (sensibilidade, tornado, cenários e seus limites) e [Módulo 10. Decisão em portfólio](../curso/10-decisao-em-portfolio.md) (escolher entre alternativas).
