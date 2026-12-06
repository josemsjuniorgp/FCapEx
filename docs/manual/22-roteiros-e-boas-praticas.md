# 22. Roteiros e boas práticas

**Para que serve:** reunir, em listas de conferência (*checklists*), o que fazer e em que ordem nas três situações mais comuns: **montar um orçamento do zero**, **revisar um orçamento recebido** e **preparar um estudo para o comitê de investimento**. Cada passo aponta o capítulo que explica como fazê-lo.
**Quem faz:** o Orçamentista (roteiros 1 e 2), o Orçamentista com o Administrador (roteiro 3). A Gerência usa o roteiro 3 como guia de leitura.
**Quanto tempo leva:** 10 minutos de leitura; as listas são para consultar a cada trabalho.
**Antes de começar:** ter lido os capítulos [1](01-o-que-e-o-fcapex.md) e [4](04-clientes-e-projetos.md). Os roteiros **não repetem** o passo a passo: eles dizem **a ordem** e **o que conferir**.
**Depois deste capítulo:** você tem uma sequência de trabalho para cada situação e uma lista de hábitos que evitam os erros mais comuns.

> Os roteiros foram montados a partir do que o sistema faz hoje. Onde o texto diz **"confira"**, é uma conferência que o próprio FCapEx facilita (Check, Maturidade, Comparar, Relatório). Os critérios de aceitação (por exemplo, "quanto de preço firme é suficiente") são **da sua empresa**: o sistema mostra o número, e você decide se serve.

---

## 1. Roteiro: novo orçamento do zero

**Situação:** chegou uma PQ (planilha de quantidades) e é preciso transformá-la em um orçamento de CapEx confiável.

### 1.1 Preparar o terreno

- [ ] O **cliente** e o **projeto** existem, com **fase** e **classe de estimativa** preenchidas ([capítulo 4](04-clientes-e-projetos.md)).
- [ ] O **câmbio** de cada moeda usada está cadastrado no projeto, e as **alíquotas** e os **fretes** estão certos ([capítulo 5](05-padroes-e-parametros.md)).
- [ ] O **BDI** a ser usado está cadastrado na aba **BDI** do projeto.
- [ ] A PQ está em **`.xlsx`**, com a numeração dos itens no formato `1.1`, `1.1.1` ([capítulo 6](06-biblioteca-e-importacao.md), seção 3).

### 1.2 Montar

- [ ] Enviar a PQ para a **Biblioteca** ([capítulo 6](06-biblioteca-e-importacao.md)).
- [ ] Criar o **Mapa de Preços** com um **código** claro (o código é único na empresa) e importar a PQ ([capítulo 7](07-criar-um-mapa-de-precos.md)).
- [ ] Na tela de importação, conferir o **mapeamento das colunas** e a **avaliação** antes de confirmar. Decidir sobre as **linhas com quantidade zero**.
- [ ] Depois de importar, conferir os **contadores** (itens, títulos) contra a PQ original.

### 1.3 Preencher a grade

- [ ] Preço unitário, **moeda**, **tipo de trabalho** (fornecimento, serviço…) e **natureza** em todas as linhas ([capítulos 8 e 9](08-a-grade-de-trabalho.md)).
- [ ] **Fretes**, **BDI** e **tributos** ligados corretamente por linha. Conferir uma linha à mão, pela fórmula da [seção 3 do capítulo 9](09-do-preco-ao-total-geral.md#3-a-linha-completa-passo-a-passo).
- [ ] A coluna **Check**: zerar as linhas **Incompletas** e com **Erro** (passe o mouse no Check: a mensagem diz o que falta).
- [ ] Informar a **origem do preço** de cada linha relevante ([capítulo 10](10-maturidade-e-classe-aace.md)).

### 1.4 Conferir antes de emitir

- [ ] O **Total geral** faz sentido (ordem de grandeza e por área). Pergunte: "isso é o que eu esperava?".
- [ ] Os **maiores itens** (os que mais pesam no total) têm preço e quantidade conferidos.
- [ ] A página **Maturidade**: o percentual de preço firme está compatível com a **classe** do projeto ([capítulo 10](10-maturidade-e-classe-aace.md)).
- [ ] Nenhum filtro ativo escondendo linhas (a faixa **Filtros ativos** deve estar vazia).

### 1.5 Fechar

- [ ] **Emitir a revisão** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)): ela é congelada e o rascunho seguinte é aberto.
- [ ] Exportar o **Excel do Mapa**, se for preciso anexar ao dossiê.

> **Dica:** emita uma revisão **a cada marco** (por exemplo, a primeira versão completa e a versão após as cotações). A comparação entre revisões ([capítulo 11](11-revisoes-comparacao-e-saidas.md)) só é possível a partir da Rev 1.

---

## 2. Roteiro: revisar um orçamento recebido

**Situação:** outra pessoa (ou um fornecedor) entregou o orçamento, e você precisa dizer se ele pode ser usado.

### 2.1 Abrir e ler

- [ ] Abrir o Mapa e olhar os **indicadores do topo**: total, número de linhas, quantas estão **OK / incompletas / com erro** ([capítulo 8](08-a-grade-de-trabalho.md)).
- [ ] Clicar nos contadores de **incompletas** e de **erro** para filtrar a coluna Check. Cada linha com problema tem a mensagem no Check.

### 2.2 Testar a lógica

- [ ] **Moeda e câmbio:** linhas em dólar ou euro têm câmbio cadastrado? Os totais em US$ do topo usam o câmbio do projeto ([capítulo 9](09-do-preco-ao-total-geral.md)).
- [ ] **Tributos:** estão ligados onde deveriam? Atenção ao ISS (só em serviço) e a linhas em que o tributo foi desligado de propósito (marcadas com ponto •).
- [ ] **BDI e fretes:** as composições são as do projeto?
- [ ] **Totais por área:** comparar com uma referência (um projeto parecido, um indicador de custo por unidade).

### 2.3 Avaliar a firmeza

- [ ] A página **Maturidade** ([capítulo 10](10-maturidade-e-classe-aace.md)): quanto do valor tem **preço firme**? Quantas linhas estão **sem origem do preço**?
- [ ] A **classe** do projeto bate com a classe que o orçamento demonstra? *Acima da meta* é informação, e não necessariamente erro.

### 2.4 Comparar

- [ ] Se existe uma revisão anterior, **comparar as revisões** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)): o que subiu, o que caiu, o que é novo. Leia o aviso sobre mudanças que não aparecem como "linha alterada" (origem, frete, tributo ligado, parâmetros).

### 2.5 Registrar o parecer

- [ ] Anote, para cada achado, **onde está** (item), **o que é** e **qual o impacto aproximado** no total.
- [ ] Separe o que é **erro** (corrigir), o que é **premissa a confirmar** (perguntar ao autor) e o que é **julgamento** (registrar e seguir).

---

## 3. Roteiro: preparar um estudo para o comitê

**Situação:** há um orçamento (ou vários) e é preciso levar uma recomendação de investimento à diretoria.

### 3.1 Base de dados

- [ ] Os Mapas que alimentam o estudo estão com **revisão emitida** e o rascunho **sem alterações pendentes** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)). O CapEx apresentado fica, assim, rastreável.
- [ ] O **OpEx** está montado, e os orçamentos certos estão marcados no estudo ([capítulos 12 e 13](12-opex-do-projeto.md)).
- [ ] O **Cronograma** está aplicado ao estudo (vinculado), com a data de partida do projeto preenchida ([capítulo 14](14-cronograma.md)).

### 3.2 O estudo

- [ ] **Modelo de Negócio** com tipo, horizonte, anos de obra e de operação, rampa, taxa, IR e depreciação conferidos ([capítulo 15](15-criar-o-estudo.md)).
- [ ] Abas **CapEx**, **OpEx** e **Receitas**: só o que pertence a **esta alternativa** está marcado ([capítulo 16](16-capex-receitas-e-opex-do-estudo.md)). Estudo novo já vem com tudo marcado.
- [ ] Linhas **variáveis** marcadas como variáveis (senão a rampa e as paradas não agem).
- [ ] **Incentivo fiscal** e **paradas** ligados só se forem de fato aplicáveis, com o tratamento validado pela contabilidade ([capítulo 19](19-incentivo-e-paradas.md)).

### 3.3 Ler os resultados

- [ ] **VPL, TIR, payback e IL** ([capítulo 17](17-resultados.md)). Se a TIR aparece como "—", decida pelo VPL.
- [ ] O **fluxo ano a ano**: o caixa acumulado vira positivo quando? O que acontece nos anos de obra, de rampa e de parada?
- [ ] O **ano de transição** (partida no meio do ano), se existir.

### 3.4 Testar o risco

- [ ] **Tornado:** qual é a premissa dominante? ([capítulo 18](18-risco-e-cenarios.md))
- [ ] **Cenários:** o pessimista ainda é aceitável? Ajuste as variações à incerteza real do projeto (CapEx de classe 5 pede mais que +15%).
- [ ] **Comparar alternativas**, se existirem.
- [ ] Calcule a **margem de segurança**: quanto o preço pode cair antes de o VPL zerar? (método no [módulo 9 do curso](../curso/09-incerteza-e-risco.md))

### 3.5 Priorizar

- [ ] Na **Carteira** ([capítulo 20](20-carteira-de-investimentos.md)): o orçamento por ano está preenchido; a **taxa de comparação** está definida (própria ou única).
- [ ] Anotar **o que entrou, o que ficou de fora e por quê**. Há **combinação melhor**? Se sim, qual o ganho?
- [ ] Toda decisão **forçada** ou **excluída** tem **motivo registrado**.

### 3.6 Apresentar

- [ ] **Exportar** o Excel do estudo e o da carteira ([capítulo 21](21-exportar-e-apresentar.md)) e guardar na pasta do projeto, com a data.
- [ ] Seguir o **roteiro das cinco perguntas** do capítulo 21: quanto custa; vale a pena; o que pode dar errado; há alternativa melhor; cabe no orçamento.
- [ ] Dizer **de onde vêm as premissas** e **o que o modelo não faz** ([Anexo C](anexo-c-limites.md)).

---

## 4. Boas práticas gerais

**Sobre os dados**

- **Um cálculo, uma casa.** Cada custo mora em um só lugar (Mapa, orçamento de OpEx ou OpEx adicional). Contar duas vezes é o erro mais comum nos estudos.
- **Origem do preço sempre.** Sem origem, a maturidade não mede nada.
- **Nomes claros.** O código do Mapa e o nome da alternativa aparecem na Carteira, nos relatórios e nos Excel. *"Alternativa base"* e *"Alternativa terceirizada"* dizem mais que *"Estudo 2"*.
- **Câmbio e alíquotas são do projeto.** Mudar o Padrão da empresa não muda projetos já criados ([capítulo 5](05-padroes-e-parametros.md)).

**Sobre o trabalho em equipe**

- **Quem edita o quê:** Administrador e Orçamentista editam; Gerência e Somente leitura consultam; só o Administrador edita a Carteira ([capítulo 3](03-equipe-e-permissoes.md)).
- **Evite editar o mesmo Mapa ao mesmo tempo.** Combine quem mexe em quê, e emita a revisão antes de passar o trabalho adiante.

**Sobre a segurança dos resultados**

- **Emita revisão antes de grandes mudanças.** É o único "ponto de volta" confiável: o **Desfazer** guarda só as últimas ações.
- **O Excel é um retrato.** Confira a data e hora no cabeçalho antes de apresentar.
- **Desconfie de resultado bom demais.** Confira o estudo contra um número de cabeça: receita de ano cheio, CapEx total, OpEx por tonelada.
- **Não use o sistema para "chegar" a um resultado.** Premissa é premissa; se mudou, registre o motivo.

---

## O que observar

- Os roteiros são **guias**, e não obrigações do sistema: o FCapEx deixa criar um estudo antes de emitir a revisão, por exemplo. A ordem sugerida evita retrabalho.
- Uma lista de conferência só vale se for **usada**. Copie as listas para o seu procedimento interno e ajuste aos critérios da sua empresa.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| Os números apresentados mudaram depois da reunião | O estudo acompanha o orçamento e o cronograma; o que se apresentou foi o estado daquele dia | Guarde o **Excel exportado** da apresentação ([capítulo 21](21-exportar-e-apresentar.md)): ele é o retrato do que foi mostrado |
| Esqueci de marcar o OpEx no estudo | O estudo novo marca tudo, mas orçamentos criados **depois** não entram sozinhos | Aba **OpEx** do estudo: marque o orçamento ([capítulo 12](12-opex-do-projeto.md)) |
| O comitê perguntou "e se o preço cair?" e eu não tinha | O risco não foi preparado | Roteiro 3, seção 3.4: tornado, cenários e margem de segurança |

## Veja também

- Capítulo anterior: [21. Exportar e apresentar](21-exportar-e-apresentar.md). Próximo: [23. Perguntas frequentes e solução de problemas](23-perguntas-frequentes.md).
- No curso: [Módulo 4. Analisar um orçamento](../curso/04-analisar-um-orcamento.md), [Módulo 9. Incerteza e risco](../curso/09-incerteza-e-risco.md) e [Módulo 11. Estudo de caso integrado](../curso/11-estudo-de-caso-integrado.md).
