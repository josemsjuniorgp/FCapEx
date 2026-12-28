# 3. Equipe e permissões

**Para que serve:** trazer as pessoas para a sua empresa no FCapEx e definir o que cada uma pode ver e alterar.
**Quem faz:** o **Administrador**. As demais pessoas só consultam a lista.
**Quanto tempo leva:** 1 minuto por pessoa.
**Antes de começar:** você precisa ser Administrador da empresa ([capítulo 2](02-primeiros-passos.md)) e saber o e-mail de cada pessoa.
**Depois deste capítulo:** a sua equipe está dentro da empresa, cada um com o papel certo.

---

## 1. Os quatro papéis

Cada pessoa tem **um papel** em cada empresa. O papel decide o que aparece na tela e o que o sistema deixa gravar.

| | **Administrador** | **Orçamentista** | **Gerência** | **Somente leitura** |
|---|:---:|:---:|:---:|:---:|
| Ver clientes, projetos, Mapas, OpEx, cronograma e estudos | ✅ | ✅ | ✅ | ✅ |
| Criar e editar projetos, Mapas de Preços, OpEx, cronograma e estudos | ✅ | ✅ | — | — |
| Alterar BDI, moedas, tributos e fretes **de um projeto** | ✅ | ✅ | — | — |
| Enviar arquivos para a **Biblioteca** | ✅ | ✅ | — | — |
| Criar e excluir **clientes** | ✅ | — | — | — |
| Alterar os **Padrões da empresa** (modelo copiado para cada projeto novo) | ✅ | — | — | — |
| Convidar, mudar o papel e remover pessoas da **Equipe** | ✅ | — | — | — |
| Ver a **Carteira de Investimentos** | ✅ | **não aparece** | ✅ | **não aparece** |
| Alterar a **Carteira de Investimentos** | ✅ | — | — | — |

Em uma frase:

- **Administrador:** controla tudo e vê tudo.
- **Orçamentista:** é o "editor" do dia a dia (orçamentos, OpEx, cronograma e estudos). Não mexe em clientes, na equipe nem nos padrões da empresa, e **não enxerga a Carteira de Investimentos**.
- **Gerência:** acompanha tudo, **inclusive a Carteira**, mas não altera nada.
- **Somente leitura:** consulta tudo, **exceto a Carteira**, sem alterar nada.

> **Por que a Carteira é separada?** A Carteira de Investimentos mostra o orçamento disponível por ano e quais estudos entram nele: é informação de decisão, normalmente restrita a quem decide. Para o Orçamentista e o Somente leitura, o item **Carteira de Investimentos** nem aparece no menu, e os dados da Carteira ficam bloqueados também no banco de dados.

> **Quem era "Revisor"?** O papel Revisor foi renomeado para **Gerência**: as pessoas que tinham esse papel passaram a ser Gerência automaticamente, com as mesmas permissões de consulta (e agora com acesso de leitura à Carteira).

---

## 2. Convidar uma pessoa

1. No menu lateral, clique em **Equipe**.

   ![Tela da Equipe](img/03-01-equipe.png)

2. No campo **e-mail da pessoa**, digite o e-mail.
3. Escolha o **papel** na lista ao lado (a lista já vem em **Orçamentista**).

   ![Formulário de convite](img/03-02-convidar.png)

4. Nos planos **Empresa** e **Sem limites**, aparece abaixo o quadro **Projetos que esta pessoa poderá acessar**: escolha agora os projetos dela, como na seção 3 (ou marque **Todos os projetos**). Se não marcar nenhum, a pessoa entra na empresa mas **não vê projeto algum** até você liberar.

   ![Quadro de projetos no convite](img/03-04-acesso-no-convite.png)

5. Clique em **Convidar**.

O que acontece depende de a pessoa já ter conta no FCapEx:

| Situação | O que o sistema faz | Aviso na tela |
|---|---|---|
| **A pessoa ainda não tem conta** (ou nunca entrou) | Envia um e-mail de **convite**. A pessoa clica no link, **cria a senha** e já entra na sua empresa. | *"Convite enviado para …"* |
| **A pessoa já tem conta e já entrou** | Entra **direto** na equipe, sem e-mail. Na próxima vez que ela abrir o FCapEx, a sua empresa estará na lista. | *"… já tinha conta e entrou na equipe."* |

### Plano Empresa contratado: tipos de usuário e vagas

Quando a empresa tem **contrato por tipo de usuário**, a tela da Equipe mostra a linha **Vagas do contrato** (por exemplo, *Administradores 1/1 · Usuários padrão 3/5 · Usuários premium 2/5*) e, ao convidar, aparece a lista **Tipo de usuário**:

| Tipo | O que a pessoa acessa |
|---|---|
| **Administrador** | Controla a empresa, como descrito acima. Quem cria a empresa é o administrador. |
| **Usuário premium** | Quantos projetos você liberar, inclusive **Todos os projetos**. |
| **Usuário padrão** | **Um único projeto.** No quadro de projetos não existe "Todos os projetos", e marcar um projeto desmarca o anterior. |

- As vagas de cada tipo vêm do contrato. Quando acabam, o botão **Convidar** fica desligado e o aviso diz qual vaga esgotou; para ter mais vagas, fale com a equipe do FCapEx.
- O contrato do plano Empresa tem **no mínimo 10 usuários** (padrão + premium; o administrador não entra nessa conta).
- Pessoas que já estavam na equipe antes do contrato passam a ser **usuário premium**.

> **Empresa congelada.** Se a empresa for congelada pela equipe do FCapEx, os dados continuam visíveis, mas nada pode ser alterado, convidado ou baixado (inclusive Excel) até o descongelamento. Uma faixa no topo avisa.

### O convite pendente

Enquanto a pessoa convidada **não entra pela primeira vez**, ela aparece na lista com a etiqueta **convite pendente**.

![Equipe com convite pendente](img/03-03-convite-pendente.png)

- Se o e-mail não chegou (foi para o spam ou o endereço estava errado), clique em **Reenviar convite** ao lado da etiqueta.
- A etiqueta some quando a pessoa entra.

### O que a pessoa convidada vê

1. Recebe o e-mail **Convite para o FCapEx** e clica no botão.
2. Abre a tela **Bem-vindo! Crie sua senha**, digita a senha duas vezes (**mínimo de 8 caracteres**) e clica em **Criar senha e entrar**. Em seguida, aparece a tela **Aceite os Termos de Uso**: é preciso marcar o aceite e clicar em **Aceitar e continuar** para entrar.
3. Cai direto na empresa, com o papel que você escolheu (o papel aparece no cartão da conta, no canto inferior esquerdo).

> **Limite de e-mails.** O envio de convites tem um limite por hora. Se o sistema avisar *"Limite de e-mails por hora atingido"*, espere um pouco e tente de novo.

---

## 3. Acesso por projeto (planos Empresa e Sem limites)

Nestes planos você decide **quais projetos** cada pessoa enxerga e **com qual papel em cada um**. Isso serve para equipes ou parceiros que **não podem ver os outros projetos** da empresa. Exemplo: a Rita é **Orçamentista** no Projeto Um e não vê o Projeto Dois; o Tiago é **Somente leitura** no Projeto Um e **Orçamentista** no Projeto Dois.

**Como funciona**

- O **papel da empresa** (seção 1) continua valendo para o que é da empresa toda: Biblioteca, modelos e criar projetos. Dentro de cada projeto vale o **papel que você definiu para aquele projeto**.
- O **Administrador** sempre vê tudo.
- Quem **já estava na equipe** antes desta regra continua com **Todos os projetos**: nada mudou para essas pessoas.
- Quem entra **agora** começa **sem nenhum projeto**, até você liberar. É o jeito seguro: ninguém vê dados por esquecimento.
- Quem tem acesso restrito vê **só os clientes dos seus projetos** e **não vê a Carteira de Investimentos** (ela reúne todos os projetos). A **Biblioteca** e os **Padrões da empresa** são de toda a equipe.
- Quando alguém com acesso restrito **cria um projeto**, ele já entra no acesso dela como Orçamentista.
- **Tirar o acesso não apaga nada**: o projeto só deixa de aparecer para aquela pessoa.

**Como liberar ou mudar**

1. Em **Equipe**, na linha da pessoa, a coluna **Projetos** mostra *Todos os projetos*, *Nenhum projeto* ou *N projetos*.

   ![Equipe com a coluna Projetos](img/03-05-equipe-com-acesso.png)

2. Clique em **Gerenciar acesso**.
3. Escolha **Todos os projetos** ou **Só os projetos escolhidos**. Nesta segunda opção, defina o papel em cada projeto: **Orçamentista (edita)**, **Gerência (consulta)**, **Somente leitura** ou **Sem acesso**.

   ![Janela Gerenciar acesso](img/03-06-gerenciar-acesso.png)

4. Clique em **Salvar acesso**. A pessoa vê a mudança ao recarregar a página.

Nos planos **Grátis** e **Individual** não há acesso por projeto: toda a equipe vê todos os projetos.

---

## 4. Mudar o papel de alguém

1. Na lista da **Equipe**, na linha da pessoa, abra a lista da coluna **Papel**.
2. Escolha o novo papel. O sistema grava na hora e avisa *"Papel alterado."*

A mudança vale na hora para os dados. A tela da pessoa se ajusta quando ela **recarregar a página** ou entrar de novo.

## 5. Remover alguém

1. Na linha da pessoa, clique em **Remover**.
2. Confirme em **Remover**. O sistema avisa *"Membro removido."*

A pessoa **perde o acesso à empresa** na hora. A **conta dela continua existindo**, e o que ela criou continua na empresa.

> **A empresa nunca fica sem Administrador.** O sistema não deixa remover nem rebaixar o último Administrador (*"A empresa precisa ter pelo menos um administrador"*). Para passar o comando para outra pessoa, primeiro torne-a Administradora e só depois mude o seu próprio papel.

---

## 6. Pessoas que participam de mais de uma empresa

A mesma conta pode estar em várias empresas, **com papel diferente em cada uma** (por exemplo, Administrador na sua empresa e Somente leitura na de um cliente). Depois de entrar, use **Trocar empresa** no cartão da conta para alternar. O papel mostrado no cartão é o da empresa em que você está.

---

## O plano e os limites

Cada empresa tem um **plano**, que aparece no item **Plano** do menu, com o que já foi usado. O plano define **quantos projetos**, **quantas linhas por Mapa de Preços** e **quantas pessoas** a empresa pode ter:

| Plano | Projetos | Linhas por Mapa de Preços | Pessoas |
|---|---|---|---|
| **Grátis** | 1 | até 30 | 1 (só você) |
| **Individual** | 1 | sem limite | 4 usuários, **um em cada papel** (Administrador, Orçamentista, Gerência e Somente leitura) |
| **Empresa** | sem limite | sem limite | o número de usuários contratados; cada usuário é uma pessoa |
| **Sem limites** | sem limite | sem limite | sem limite |

Na página **Plano**, o sistema mostra o quanto a empresa já usou de cada item: **Projetos**, **Pessoas na empresa** e **Maior Mapa de Preços (linhas)**.

Quando a empresa chega a um limite, o sistema avisa e **impede só o que passaria do limite**:

- **Projetos:** o botão **Novo projeto** fica desabilitado, com a mensagem *"O plano … permite … projeto(s) nesta empresa"*.
- **Linhas por Mapa:** não dá para inserir nem importar linhas além do limite; a mensagem informa o máximo do plano (por exemplo, *"O plano Grátis permite até 30 linhas por Mapa de Preços"*). Se uma PQ não cabe, reduza a PQ ou peça um plano maior.
- **Pessoas:** o botão **Convidar** fica desabilitado e um aviso explica o motivo. Convites pendentes também ocupam vaga.

Chegar a um limite **não apaga nada**: o sistema só impede de incluir mais. Para ampliar, use **Pedir contratação ou upgrade** na página **Plano**.

### A renovação automática no cartão

Os planos **Individual** e **Empresa** podem ter **renovação automática no cartão de crédito**. Ela é opcional e combinada com a nossa equipe:

- **Antes de você cadastrar o cartão**, informamos por escrito o plano, o **valor de cada cobrança**, a **periodicidade** (a cada 12 meses ou todo mês) e a **data da primeira cobrança**.
- O **primeiro período** é pago como combinado na contratação (por exemplo, cartão em até 12 parcelas, Pix ou boleto). A partir daí, a renovação é cobrada **à vista** no cartão que você cadastrou no provedor de pagamento (o FCapEx não guarda o número do cartão), no fim de cada período, **até você cancelar**.
- **Para cancelar a renovação**, escreva para **contato@fcapex.com.br**; cancelamos e confirmamos por e-mail. O plano continua até o fim do período já pago e nenhuma nova cobrança é feita. A desistência em até 7 dias, para quem contratou como consumidor, também cancela a renovação.
- **Cobrança indevida:** se a renovação for cobrada depois do seu pedido de cancelamento, ou por valor diferente do informado, devolvemos o valor cobrado.
- **Cartão recusado:** o plano **não é estendido**. Você pode trocar o cartão ou pagar a renovação por um link de pagamento; sem a renovação, vale o fim do plano descrito a seguir.
- Se preferir, o administrador também pode **renovar à parte**, a qualquer momento, por link de pagamento, sem renovação automática.
- Se o preço mudar, o novo valor só vale a partir da próxima renovação e avisamos antes por e-mail.

### O fim do plano

Quando o plano tem **data de término** (o plano Individual, por exemplo, dura 12 meses por período; com renovação automática, o fim só chega se ela for cancelada ou a cobrança for recusada), o sistema avisa com antecedência:

- **30 dias antes**, uma faixa amarela no alto de todas as telas informa a data e quantos dias faltam. O **administrador** da empresa também recebe e-mails **30, 7 e 1 dia antes**.
- **Depois da data**, a empresa passa a **somente leitura**: todas as pessoas continuam consultando tudo e baixando os orçamentos em **Excel**, mas ninguém edita nem cria nada (os botões de edição somem e o servidor recusa qualquer gravação). A faixa fica vermelha e a página **Plano** mostra as datas.
- **No plano Individual**, se a renovação não ocorrer (renovação automática cancelada ou cobrança recusada), os dados ficam **3 meses** em somente leitura e depois são **excluídos**. Antes da exclusão o administrador recebe novos e-mails, **30, 7 e 1 dia antes**. A exclusão é **automática**, acontece no dia seguinte à data informada nos e-mails e **só** se o aviso foi enviado; ela leva os projetos, os Mapas, os estudos, os arquivos da biblioteca e as contas de acesso que não pertencem a outra empresa, e **não tem volta**. Renovar o plano antes da data cancela a exclusão. No plano **Empresa** não há exclusão automática: nenhum dado é apagado sem aviso prévio por e-mail e sem a chance de baixá-lo.
- Se a renovação automática está ligada, o plano **renova sozinho** no cartão. Para **renovar à parte** (ou depois de uma cobrança recusada), escreva para **contato@fcapex.com.br** (ou use **Pedir contratação ou upgrade** na página **Plano**). Assim que o novo prazo é registrado, a edição volta, sem perder nada.

Planos **Grátis** e **Sem limites** não têm data de término.

**Conta Grátis sem acesso.** No plano **Grátis**, a conta que ficar **30 dias sem nenhum acesso** (nenhum login nem uso do sistema) é **excluída**: projetos, Mapas, estudos, arquivos da Biblioteca e o acesso. Quando faltarem **7 dias**, o administrador recebe um e-mail com o **último dia para entrar**; **entrar no sistema antes dessa data cancela a exclusão** e a contagem recomeça. A exclusão é definitiva: exporte em Excel o que quiser guardar. Os planos Individual e Empresa seguem as regras de fim de plano acima.

> **Dica.** Se o plano está perto do fim, exporte os Mapas em **Excel** (botão **Exportar Excel** em cada Mapa) e as revisões emitidas pela lista de revisões, em **Dados do Mapa**.

## O que observar

- **Dê o menor papel necessário.** Quem só acompanha resultados não precisa editar: use **Gerência** (se precisa da Carteira) ou **Somente leitura**.
- **Tenha dois Administradores** quando possível, para a empresa não depender de uma única pessoa. (O sistema exige pelo menos um.)
- **Confira o e-mail antes de convidar.** Convite para o endereço errado fica "pendente" e o e-mail vai para outra pessoa. Se errar, remova a linha e convide de novo.
- **A Equipe é visível para todos**, mas só o Administrador vê o formulário de convite e os botões de remover e de trocar papel.

## Erros comuns

| O que aparece | O que significa | O que fazer |
|---|---|---|
| Não vejo o formulário de convite | O seu papel não é Administrador | Peça a um Administrador da empresa |
| *"Convite enviado"*, mas a pessoa não recebeu | Foi para o spam ou o e-mail está errado | Veja o spam; use **Reenviar convite**; se o e-mail estiver errado, remova e convide de novo |
| *"O plano … permite … usuário(s) na empresa"* | A empresa já tem o número de pessoas que o plano permite | Remova alguém que não usa mais ou peça um plano maior em **Plano** |
| *"Limite de e-mails por hora atingido…"* | Muitos convites em pouco tempo | Espere e tente de novo mais tarde |
| *"A empresa precisa ter pelo menos um administrador"* | Você tentou remover ou rebaixar o último Administrador | Torne outra pessoa Administradora antes |
| A pessoa não vê o item **Carteira de Investimentos** | O papel dela é Orçamentista ou Somente leitura | É o esperado. Para dar acesso, troque para **Gerência** (só consulta) ou **Administrador** |
| A pessoa entrou mas **não vê projeto nenhum** | No plano Empresa, quem entra começa sem projetos | Em **Equipe → Gerenciar acesso**, libere os projetos dela |
| Uma faixa vermelha diz que o plano terminou e **tudo está só para consulta** | O prazo do plano acabou: a empresa está em somente leitura | Baixe o que precisar em Excel e renove o plano (contato@fcapex.com.br); ao registrar o novo prazo, a edição volta |
| A pessoa mudou de papel mas a tela não mudou | A tela ainda está com o papel antigo | Peça para ela recarregar a página (F5) |

## Veja também

- Capítulo anterior: [2. Primeiros passos](02-primeiros-passos.md). Próximo: [4. Clientes e projetos](04-clientes-e-projetos.md).
- Capítulo [20. Carteira de Investimentos](20-carteira-de-investimentos.md), para entender o que Administrador e Gerência veem lá.
