# 23. Perguntas frequentes e solução de problemas

**Para que serve:** achar rápido a causa e a saída para os problemas mais comuns, organizados por **o que você está vendo na tela**. Cada resposta aponta o capítulo que explica o assunto.
**Quem lê:** todos, quando algo não saiu como esperado.
**Quanto tempo leva:** 2 minutos por problema.
**Antes de começar:** nada. Procure o seu sintoma na tabela da [seção 2](#2-pelo-sintoma) e siga o capítulo indicado.
**Depois deste capítulo:** você sabe **onde o sistema explica o problema** (quase sempre na própria tela) e tem a lista dos casos mais frequentes.

> As mensagens entre aspas são as que o sistema mostra. Onde o texto diz **"algo como"**, a redação pode variar um pouco, mas a ideia é a mesma.

---

## 1. Antes de procurar: o sistema explica o problema na tela

O FCapEx foi feito para **avisar em vez de adivinhar**. Em quase todo problema há uma pista visível:

| Onde olhar | O que ele diz |
|---|---|
| **Coluna Check** da grade (passe o mouse) | Por que a linha está **Incompleta** (que campo falta) ou com **Erro** (moeda sem câmbio, frete sem câmbio, tributos somando 100% ou mais) |
| **Aviso amarelo** na linha de OpEx | Falta quantidade ou preço, moeda sem câmbio ou anos invertidos |
| **Faixa "Filtros ativos"** acima da grade | Há filtro escondendo linhas; **Limpar todos os filtros** resolve |
| **Cartão de Maturidade** | O percentual de preço firme, a meta da classe e quantas linhas estão sem origem do preço |
| **Situação** de cada estudo na Carteira | Por que o estudo entrou ou ficou de fora (e quanto estoura, e em que ano) |
| **Subtítulo de cada indicador** do estudo | Por exemplo, *fluxo sem TIR* quando não há TIR, ou *no horizonte do estudo* no payback |

Se o Check de uma linha diz **Erro** e a mensagem fala de câmbio, de frete ou de alíquota, a causa está sempre no cadastro do projeto ([capítulo 5](05-padroes-e-parametros.md)), e não na linha.

### 1.1 As três mensagens do Check

| Mensagem (algo como) | Causa | Saída |
|---|---|---|
| *Moeda "USD" não tem câmbio cadastrado. Cadastre nos parâmetros da empresa ou escolha outra moeda.* | A moeda da linha não tem câmbio no projeto | **Editar câmbio** (Parâmetros do projeto) ou troque a moeda da linha |
| *O frete "…" está em … , que não tem câmbio cadastrado. Cadastre o câmbio em Parâmetros.* | O frete usa uma moeda sem câmbio | Cadastre o câmbio |
| *A soma dos tributos ligados é …%: precisa ser menor que 100%. Desligue algum tributo nesta linha.* | Os tributos ligados somam 100% ou mais ("por dentro", a conta não fecha) | Desligue um tributo na linha, ou corrija as alíquotas em **Parâmetros** |

---

## 2. Pelo sintoma

### 2.1 Entrar e usar o sistema

| O que aparece | Causa provável | Saída | Capítulo |
|---|---|---|:---:|
| *"E-mail ou senha incorretos."* | Dado errado ou e-mail ainda não confirmado | Confirme o e-mail pelo link; use **Esqueci minha senha** | 2 |
| *"A senha precisa ter pelo menos 8 caracteres."* | Senha curta | Use 8 caracteres ou mais | 2 |
| Não chega o e-mail de confirmação | Foi para o spam, ou foi digitado errado | Veja o spam; confira o endereço | 2 |
| *"A empresa precisa ter pelo menos um administrador"* | Tentou remover ou rebaixar o último Administrador | Torne outra pessoa Administradora antes | 3 |
| Não vejo **Carteira de Investimentos** | O papel é Orçamentista ou Somente leitura | Esperado; peça acesso a um Administrador | 3 |
| Mudei o papel de alguém e a tela não mudou | A tela está com o papel antigo | Recarregar a página (F5) | 3 |
| Não aparecem botões de edição | O papel é de consulta (Gerência ou Somente leitura) | Peça a um Administrador ou Orçamentista | 3 |
| Faixa vermelha: *"O plano … terminou em …: a empresa está em somente leitura"* | O prazo do plano acabou | Baixe seus Mapas em Excel e renove o plano; a edição volta com o novo prazo | 3 |
| *"O plano Grátis permite 1 projeto nesta empresa"* (ou o botão **Novo projeto** desabilitado) | A empresa já usa todos os projetos do plano | Veja o item **Plano** do menu; para mais projetos, peça um plano maior | 3 |
| *"O plano Grátis permite até 30 linhas por Mapa de Preços"* | O Mapa chegou ao limite de linhas do plano, ou a PQ que você quer importar não cabe | Reduza a PQ ou peça um plano maior. Nada é apagado: o Mapa continua como estava | 3 |

### 2.2 Importar a PQ e criar o Mapa

| O que aparece | Causa provável | Saída | Capítulo |
|---|---|---|:---:|
| *"Formato .xls antigo"* | Arquivo do Excel antigo | Salve como `.xlsx` | 6 |
| *"Não encontrei itens com numeração (1.1.1…)"* | A coluna de itens não segue `1.1`, `1.1.1` | Ajuste a numeração na planilha (um `1` sozinho não vale: use `1.0`) | 6 |
| *"Nenhuma coluna do arquivo foi ligada à Descrição."* | Cabeçalho da descrição não reconhecido | Escolha **Descrição** como destino da coluna certa | 6 |
| *"Há colunas do arquivo apontando para o mesmo destino."* | Duas colunas com o mesmo destino | Deixe uma em *— ignorar —* | 6 |
| Um item não veio | Quantidade zero ou vazia | Marque **Importar linhas com quantidade zero ou vazia** | 6 |
| Um item virou título | Quantidade zero ou vazia **e** unidade em branco | Preencha a unidade na PQ | 6 |
| *"Já existe um Mapa com o código …"* | O código é único na empresa | Escolha outro | 7 |
| **Criar Mapa** continua desabilitado | Falta código, nome ou projeto (ou o arquivo, no modelo importado) | Preencha o que falta | 7 |
| Importei o arquivo errado | — | **↶ Desfazer**; no modo *Substituir*, os itens antigos voltam | 6 |

### 2.3 A grade, o Check e os totais

| O que aparece | Causa provável | Saída | Capítulo |
|---|---|---|:---:|
| Os totais estão em R$ 0,00 | Todas as linhas estão incompletas ou com erro | Passe o mouse no Check de uma linha e corrija | 8, 9 |
| Linha **Incompleta** | Falta preço, moeda, tipo ou natureza | O Check lista os campos | 8 |
| Linha com **Erro** | Moeda ou frete sem câmbio, ou tributos ≥ 100% | Veja a [seção 1.1](#11-as-três-mensagens-do-check) | 9 |
| Sumiram linhas | Filtro ativo | **Limpar todos os filtros** | 8 |
| Falta uma coluna | Foi excluída ou ocultada | **Gerenciar colunas** | 8 |
| **Ctrl+Z** não funciona | O cursor está num campo de texto, ou passaram mais de 3 ações | Clique fora do campo; o histórico guarda as últimas 3 ações | 8 |
| O total da linha parece alto | Tributos "por dentro" e provisão no fim | Confira pela fórmula do capítulo 9 | 9 |
| O ISS não aparece em uma linha | O tributo foi desligado, ou o tipo é Fornecimento | Confira o **Tipo** e a caixinha do tributo | 9 |
| Mudei o BDI nos Padrões e o Mapa não mudou | O Padrão só vale para projetos **novos** | Altere o BDI na aba **BDI** do projeto | 5, 9 |
| Excluí um Mapa ou projeto sem querer | A exclusão apaga revisões, itens e estudos | Não há desfazer (por isso o sistema pede confirmação) | 4, 7 |

### 2.4 Maturidade e revisões

| O que aparece | Causa provável | Saída | Capítulo |
|---|---|---|:---:|
| *"informe a classe"* | O projeto não tem classe | Aba **Maturidade** › escolha a classe › **Salvar** | 10 |
| *"N linhas sem origem do preço informada"* | Existem linhas com a origem em branco | Complete a coluna **Origem do preço** | 10 |
| **Dentro da meta** com 0% firme | Classes 4 e 5 aceitam 0% | Preencha a origem; confira o rodapé do detalhe | 10 |
| O percentual não bate | Linhas incompletas ou com erro não entram | Corrija as linhas pendentes | 9, 10 |
| *"… ainda está na primeira emissão"* | Só existe a Rev 0 | A comparação aparece a partir da Rev 1 | 11 |
| O Excel não recalcula quando mudo um número | O arquivo traz **valores**, não fórmulas | Altere no FCapEx e exporte de novo | 11 |

### 2.5 OpEx, montadores e cronograma

| O que aparece | Causa provável | Saída | Capítulo |
|---|---|---|:---:|
| O custo da linha de OpEx ficou em branco, com aviso amarelo | Falta quantidade ou preço, moeda sem câmbio ou anos invertidos | Leia o aviso | 12 |
| *Informe o preço do diesel* | Há consumo e o preço do litro está zerado | Preencha o **Preço do diesel** | 13 |
| *Informe o preço da energia* | Há consumo e o preço do MWh está zerado | Preencha o **Preço da energia** | 13 |
| Mudei uma linha gerada pelo montador e ela voltou | As linhas são refeitas a cada alteração | Altere o dado técnico no montador | 13 |
| O custo por tonelada mostra "—" | A produção de referência está vazia | Informe a produção em **Resultados** | 12 |
| *Há dependências em círculo; o cálculo está suspenso* | Volta A → B → A | Revise as predecessoras | 14 |
| *A Área "X" fica …% distribuída* | As atividades não somam 100% da Área | Ajuste os percentuais | 14 |
| A partida não mudou depois de atrasar uma atividade | A atividade tem folga | Esperado: só o atraso além da folga move a partida | 14 |

### 2.6 O estudo e os resultados

| O que aparece | Causa provável | Saída | Capítulo |
|---|---|---|:---:|
| O **CapEx** do estudo é zero | Nenhum Mapa marcado e nenhum adicional | Marque os Mapas na aba **CapEx** | 16 |
| O estudo novo já vem com custos que não são desta alternativa | Estudo novo marca todos os Mapas e orçamentos | Desmarque o que não for dela | 15, 16 |
| O OpEx está contado duas vezes | O mesmo custo está no orçamento **e** no OpEx adicional | Deixe cada custo em um lugar só | 16 |
| **TIR** aparece como "—" | O fluxo não troca de sinal, ou troca mais de uma vez | Decida pelo VPL | 17 |
| **Payback**: "não paga" | O caixa acumulado não fica positivo no horizonte | Aumente a receita, reduza o custo ou alongue o horizonte | 17 |
| O **IL** não aparece | O CapEx é zero | Preencha o CapEx | 17 |
| A rampa não muda o VPL | Nenhuma linha está como **Variável** | Marque as linhas que dependem da produção | 15, 16 |
| **Anos de obra** e **Ano 1** não deixam digitar | O estudo está vinculado ao Cronograma | Mude o Cronograma ou desvincule na aba **CapEx** | 15 |
| O cenário pessimista não tem TIR nem payback | O fluxo fica negativo no horizonte | Esperado: é a informação do cenário | 18 |
| *Nenhuma parada cai dentro do horizonte* | O primeiro ano está depois do fim do projeto | Corrija o primeiro ano ou a base | 19 |
| *Nenhum ano do estudo usa o incentivo* | Início e duração caem fora do horizonte | Confira **Começa** e **Duração** | 19 |
| O incentivo não mudou o VPL | O IR é 0, ou a caixa está desligada | Confira **IR + CSLL** e a caixa do incentivo | 19 |

### 2.7 Carteira e exportação

| O que aparece | Causa provável | Saída | Capítulo |
|---|---|---|:---:|
| *"informe o orçamento de cada ano"* | Os orçamentos estão vazios | Preencha **Orçamento** de cada ano | 20 |
| Todos os estudos aparecem **Sem orçamento** | O ano do CapEx não tem orçamento | Inclua o ano na tabela (ano sem valor = nada disponível) | 20 |
| Um estudo de VPL positivo ficou de fora | Estourou o orçamento de algum ano | Veja o texto da **Situação** | 20 |
| O CapEx aparece em um ano inesperado | A data de partida ou o Cronograma mudou | Confira a data de partida | 20 |
| *Carteira grande: a busca foi limitada* | Muitos estudos para testar todas as combinações | Use a melhor encontrada, ou filtre por **Cliente** | 20 |
| **Exportar Excel** da Carteira está cinza | Não há estudos na carteira (ou no filtro) | Crie estudos ou troque o filtro | 21 |
| Procuro o relatório em PDF | Ainda não existe | Use o Excel e as telas | 21 |

---

## 3. Perguntas conceituais frequentes

**Por que os valores do estudo estão "em reais de hoje"?**
O estudo trabalha em **termos reais**: sem inflação, com taxa de desconto também real. Isso é uma escolha de modelo: preço, custo e taxa na mesma base. Veja o [capítulo 15](15-criar-o-estudo.md) e o [módulo 7 do curso](../curso/07-matematica-financeira.md).

**O fluxo de caixa é calculado no meio ou no fim do ano?**
**No fim do ano** (o ano *t* é descontado por *t* períodos, com *t* começando em 1). O capítulo 17 e o Anexo B trazem a fórmula.

**Por que a TIR sumiu?**
O FCapEx procura a taxa que zera o VPL entre **−99% e 1.000% a.a.**; se o VPL tem o **mesmo sinal nos dois extremos** desse intervalo, ele mostra "—". Isso acontece quando o fluxo **não tem gasto ou não tem ganho**, e também em fluxos com **duas trocas de sinal** (por exemplo, um gasto grande no fim da vida), em que a TIR não é única. O subtítulo do indicador diz *fluxo sem TIR*. Decida pelo **VPL**.

**O IL conta os reinvestimentos e as paradas?**
**Não.** O índice de lucratividade usa só o **CapEx inicial**, assim como o orçamento da Carteira. Reinvestimentos e paradas afetam o VPL, mas ficam fora do IL e do orçamento ([capítulos 17, 19 e 20](17-resultados.md)).

**O imposto de renda considera prejuízo de anos anteriores?**
**Não.** O IR de cada ano é a alíquota sobre o lucro tributável daquele ano, e **não há compensação de prejuízo** entre anos ([Anexo C](anexo-c-limites.md)). Se o seu caso depende disso, trate à parte, com a contabilidade.

**Mudei o câmbio. O que acontece com os orçamentos antigos?**
Mudar o câmbio **no projeto** recalcula o Mapa em edição, mas **não** as revisões já emitidas: ao emitir, o FCapEx congela as linhas, o **câmbio, os tributos, os fretes**, as taxas de escalation e as datas padrão. A exceção são as revisões emitidas **antes** dessa função, que não têm a foto e usam os valores de hoje (a faixa da revisão avisa). Já mudar o **Padrão da empresa** só vale para projetos **novos** ([capítulo 11](11-revisoes-comparacao-e-saidas.md)).

**O que acontece quando o meu plano termina?**
Se o plano tem **renovação automática no cartão**, ele é renovado sozinho e o fim só acontece se você cancelar a renovação ou a cobrança for recusada. Sem renovação, a empresa passa a **somente leitura**: dá para consultar tudo e exportar em Excel (Mapas, revisões, estudos e Carteira), mas não editar. No plano **Individual**, os dados ficam 3 meses assim e depois são excluídos; no **Empresa**, nada é apagado sem aviso. Você recebe e-mails 30, 7 e 1 dia antes (na assinatura **mensal** do plano Empresa, 7 e 1 dia antes), e uma faixa no sistema avisa 30 dias antes do fim (7 no mensal) ([capítulo 3](03-equipe-e-permissoes.md)). No plano **Individual**, do começo desse aviso até a data da exclusão, o sistema também mostra **uma vez por dia** a janela *Baixe as suas informações*, com a data e os dias que faltam. A exclusão do Individual é automática e definitiva (leva também os arquivos da Biblioteca e as contas de acesso que não pertençam a outra empresa): exporte os Excel antes da data avisada ou renove o plano.

**Posso contratar o plano Individual como pessoa física? E se eu desistir?**
**Sim.** O plano **Individual** é **só para pessoa física** (empresas contratam o plano **Empresa**). Contratando pela internet como consumidor, você pode **desistir em até 7 dias corridos** da contratação, sem precisar justificar, e o valor pago é devolvido integralmente (art. 49 do Código de Defesa do Consumidor). Para desistir, escreva para **contato@fcapex.com.br**; a desistência cancela também a renovação automática. Os dados que você cadastrou são de sua responsabilidade. Para quem contrata como pessoa física, a **exportação em Excel só é liberada depois dos 7 dias** de desistência (a consulta no sistema funciona desde o início, e a página **Plano** mostra a data de liberação). Depois dos 7 dias **não há reembolso** do período já contratado, salvo falha do serviço atribuível ao FCapEx ou obrigação legal (Termos de Uso, seção 4).

**O meu plano renova sozinho? Como cancelo a renovação automática?**
Só se você optou pela **renovação automática no cartão** (planos Individual e Empresa). Nesse caso, antes de cadastrar o cartão você recebe por escrito o valor de cada cobrança, a periodicidade e a data da primeira cobrança, e a renovação é cobrada à vista no cartão, no fim de cada período, até você cancelar. Para cancelar, escreva para **contato@fcapex.com.br**: o plano continua até o fim do período já pago e nenhuma nova cobrança é feita ([capítulo 3](03-equipe-e-permissoes.md), seção *A renovação automática no cartão*).

**A renovação foi cobrada depois que eu cancelei, ou por valor diferente. E se o cartão for recusado?**
Se a renovação foi cobrada depois do seu pedido de cancelamento, ou por valor diferente do informado, **devolvemos o valor**: escreva para **contato@fcapex.com.br**. Se a cobrança for **recusada**, o plano **não é estendido**: troque o cartão ou pague a renovação por um link de pagamento; sem a renovação, vale o que o [capítulo 3](03-equipe-e-permissoes.md) explica sobre o fim do plano.

**O que acontece com a minha conta Grátis se eu ficar um tempo sem entrar?**
Se ficar **30 dias sem nenhum acesso**, a conta é **excluída** (projetos, Mapas, estudos, arquivos e o acesso). Com **7 dias** de antecedência você recebe um e-mail com o último dia para entrar; **entrar antes disso cancela a exclusão** e a contagem recomeça. A exclusão não tem volta: exporte em Excel o que quiser guardar. Nos planos Individual e Empresa vale a regra de fim de plano (capítulo 3).

**Quantas empresas posso criar na minha conta?**
No plano **Grátis**, **uma** por pessoa. No total, uma conta pode ter até **5 empresas ativas** que ela mesma criou, somando todos os planos; empresas excluídas não contam. Empresas em que você só foi convidado não entram nessa conta. Para criar mais, escreva para o contato do FCapEx.

**Por que só três ações no Desfazer?**
É o limite do histórico (as últimas 3 ações). Para um ponto de volta seguro, **emita uma revisão** antes de grandes mudanças.

**O sistema faz relatório em PDF?**
Ainda não. A tela **Relatório** do estudo avisa que é a próxima etapa. Hoje, use o **Excel** e as telas ([capítulo 21](21-exportar-e-apresentar.md)).

**Quem pode editar a Carteira?**
Só o **Administrador**; a **Gerência** consulta e exporta ([capítulo 20](20-carteira-de-investimentos.md)).

**Os números do manual vão bater com os meus?**
Os números dos exemplos são conferidos por testes automáticos, mas dependem dos dados do exemplo. Com os seus dados, o resultado é o **seu**: o caminho de cálculo é o mesmo ([Anexo B](anexo-b-formulas.md)).

---

## 4. Quando nada disso resolve

Antes de pedir ajuda, reúna:

1. **Onde** você estava (projeto, aba, Mapa ou estudo).
2. **O que** esperava ver e **o que** apareceu (uma captura de tela ajuda muito).
3. **A mensagem** exata do sistema, se houver.
4. **O seu papel** na empresa (Administrador, Orçamentista, Gerência ou Somente leitura).
5. Se o problema **se repete** depois de recarregar a página (F5).

Com isso, quem for ajudar chega à causa muito mais rápido.

Para pedir ajuda sem sair do sistema, abra o item **Chamados** do menu: escreva o assunto e a mensagem e clique em **Enviar chamado**. A equipe do FCapEx recebe por e-mail e responde para o **e-mail da sua conta**; quando o assunto termina, o chamado aparece na lista como **resolvido**. O administrador da empresa vê os chamados de toda a equipe; cada pessoa vê os seus. Não envie senhas.

---

## O que observar

- Quase todo problema tem **uma pista na tela** (Check, aviso amarelo, Situação, filtro ativo). Olhe primeiro.
- **Papel de consulta** explica metade dos "não aparece o botão". Veja o [capítulo 3](03-equipe-e-permissoes.md).
- **Estudo novo marca tudo.** Muito resultado estranho vem de Mapas ou orçamentos que não são da alternativa.

## Veja também

- Capítulo anterior: [22. Roteiros e boas práticas](22-roteiros-e-boas-praticas.md). Próximo: [24. Glossário e atalhos](24-glossario-e-atalhos.md).
- Anexos: [B. Fórmulas do sistema](anexo-b-formulas.md) e [C. Limites do modelo](anexo-c-limites.md).
