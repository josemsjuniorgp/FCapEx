# Usuário mestre (desenvolvedor da plataforma)

> **Documento interno (não entra no aplicativo, nem no manual, nem no curso).** O "usuário mestre" é o desenvolvedor e **não aparece em nenhum lugar do sistema para ninguém**: nem o nome "mestre", nem avisos, nem selos, nem nomes de função ou de tabela visíveis no navegador (a função consultada pelo aplicativo se chama `eh_operador`). Para o próprio desenvolvedor, a conta aparece como a de um **Administrador comum**. Os testes e2e (`e2e/mestre.cjs`) conferem que a palavra "mestre" não aparece em nenhuma tela nem em nenhuma requisição do navegador. Quem tiver acesso técnico ao banco ou ao código ainda consegue saber que o perfil existe: isso não dá para esconder de quem tem esse acesso, e por isso o cuidado é jurídico (veja a seção "Transparência").

O **usuário mestre** é a conta do desenvolvedor. Ele **enxerga e edita tudo, em todas as empresas**, sem precisar ser membro de nenhuma: clientes, projetos, Mapas de Preços, revisões, estudos, OpEx, cronogramas, Carteira, padrões da empresa, equipe e biblioteca. Para as regras do sistema ele vale como **Administrador com acesso total em cada empresa e em cada projeto**.

Não existe tela para criar ou remover mestres. De propósito: ninguém consegue se tornar mestre pelo aplicativo, nem pela chave pública do site. O cadastro é feito **só pelo painel do Supabase** (SQL Editor), por quem tem acesso ao banco.

## Como cadastrar o mestre

1. Aplique as migrações `20261216000042_usuario_mestre.sql` e `20261216000043_painel_plataforma.sql` (SQL Editor, nessa ordem; a 43 depende da 42) e registre-as como as outras:

   ```sql
   insert into supabase_migrations.schema_migrations (version, name) values
     ('20261216000042', 'usuario_mestre'), ('20261216000043', 'painel_plataforma')
   on conflict (version) do nothing;
   ```

2. A conta precisa já existir (cadastre-se normalmente em `/entrar`). Depois, no SQL Editor, troque pelo e-mail da conta do desenvolvedor e execute:

   ```sql
   insert into public.administradores_plataforma (usuario_id)
   select id from auth.users where email = '<e-mail do desenvolvedor>'
   on conflict do nothing;
   ```

   O e-mail fica **só** nesse comando, que você executa no painel. Ele não deve ser gravado no repositório.

3. Saia e entre de novo no sistema. Você cai no **Painel de empresas** (veja abaixo). Dentro de cada empresa você aparece como "Administrador". Nada indica na tela que o perfil é especial.

Para conferir quem é mestre (só no painel):

```sql
select u.email, a.criado_em
from public.administradores_plataforma a join auth.users u on u.id = a.usuario_id;
```

Para **retirar** o acesso mestre:

```sql
delete from public.administradores_plataforma where usuario_id = (select id from auth.users where email = '<e-mail>');
```

## Painel de empresas (tela inicial do mestre)

Ao entrar, quem está em `administradores_plataforma` **não vai para a tela de empresa**: vai para o **Painel de empresas**, com um card por empresa que contratou qualquer plano (inclusive Grátis).

- **Topo:** total de empresas, total de contas de usuário e a contagem por plano (clique no plano para filtrar).
- **Busca** por nome da empresa ou por e-mail do responsável; o servidor pagina (60 por vez, botão "Mostrar mais empresas"), então funciona com milhares de empresas.
- **Card:** nome, plano, situação (Ativo, Ativo até a data ou Encerrado em), responsável (quem criou a empresa), quantidade de projetos, clientes e pessoas, data de criação e último acesso da equipe.
- **Abrir empresa:** entra na empresa com acesso total (como Administrador). O botão "Painel de empresas", no canto da barra lateral, volta ao painel. Recarregar a página dentro de uma empresa volta para ela; um novo login sempre começa no painel.
- **Clientes e projetos:** abre, dentro do card, a lista de clientes e projetos da empresa, com "Abrir projeto" (vai direto ao projeto) e "Excluir projeto" / "Excluir cliente" (com confirmação; excluir o cliente leva os projetos dele).
- **Excluir empresa (plano contratado): NÃO apaga.** O card vai para a aba **Excluídas** (com a data) e tudo fica guardado: projetos, Mapas, revisões, estudos, clientes, biblioteca (inclusive os arquivos no armazenamento) e a lista de pessoas. Enquanto estiver excluída, **a equipe da empresa perde o acesso** (para ela é como se tivesse sido excluída; as contas continuam existindo) e só o painel enxerga os dados. **Restaurar empresa** devolve tudo como estava. Na aba Excluídas dá para abrir a empresa e ver clientes e projetos, mas o painel não oferece apagar clientes e projetos de uma empresa excluída. Empresa excluída também fica fora dos e-mails de aviso (fim do plano, inatividade) e da aba Vencidas.
- **Aba Vencidas (plano terminado): nada é apagado sozinho.** A empresa cujo `plano_fim` passou sai de Ativas e espera a sua decisão: **Restaurar (renovar contrato)**, **Mover para Excluídas** (reversível) ou **Apagar de vez** (só com o nome digitado; leva os dados e os arquivos da biblioteca; as contas de acesso ficam; fica registrado em `exclusoes_plano` e na auditoria). Detalhes e o resumo diário por e-mail em `fim-do-plano.md`.
- **Excluir empresa (plano Grátis): apaga de vez.** Só habilita o botão "Apagar de vez" depois de digitar o nome exato da empresa. **Não há como desfazer pela tela. O backup diário do Supabase (plano Pro, últimos 7 dias) restaura o projeto inteiro, não uma empresa só.** Apaga projetos, Mapas, revisões, estudos, equipe, biblioteca e os arquivos dela no armazenamento; as contas das pessoas continuam existindo. Se o armazenamento falhar no meio, a empresa não é apagada e dá para tentar de novo. O servidor recusa apagar de vez empresa de plano contratado (mesmo por chamada direta).
- Excluir **projeto** ou **cliente** (dentro de empresa ativa) continua sendo definitivo, com confirmação.
- O painel usa as funções `painel_empresas`, `excluir_empresa(emp, definitivo)` e `restaurar_empresa` (migrações 43 e 44; a antiga `excluir_empresa_inteira` foi removida na 44), que respondem "Sem permissão" a qualquer pessoa fora de `administradores_plataforma`. A interface é só a vitrine: a barreira está no servidor.

## O que o mestre pode e o que não pode

| | Mestre |
|---|---|
| Ver todas as empresas, projetos, relatórios e a Carteira | Sim |
| Criar, editar e excluir dados de qualquer empresa | Sim |
| Gerenciar a equipe (convidar, trocar papel, remover) e os padrões de qualquer empresa | Sim |
| Excluir projetos e clientes (pelo painel) | Sim |
| Mover empresa paga para Excluídas e restaurar (pelo painel) | Sim |
| Apagar de vez uma empresa do plano Grátis (pelo painel) | Sim |
| Apagar de vez uma empresa de plano contratado | **Não** (o servidor recusa; ela só vai para Excluídas) |
| Continuar editando depois do **fim do plano** da empresa | Sim (a empresa fica em somente leitura só para a equipe) |
| Editar uma **revisão já emitida** | **Não**: revisão emitida é imutável para todo mundo |
| Passar dos **limites do plano** (projetos, linhas por Mapa, pessoas) | **Não**: o limite é regra do produto, não de acesso |
| Ver os registros de acesso (Marco Civil) | Não pela aplicação: continuam só no servidor |

## Como funciona por dentro

- Tabela `administradores_plataforma` (uma linha por mestre). Sem políticas e sem privilégios para visitante ou usuário logado: só o servidor (`service_role`) lê, e o SQL Editor grava.
- Função `eh_operador()`: diz se quem consulta é mestre.
- As funções de base de acesso (`eh_membro`, `tem_papel`, `eh_membro_total`, `papel_no_projeto`, `pode_ver_projeto_da_empresa`, `pode_editar_algum_projeto`) aceitam o mestre **depois** da checagem normal de membro, então quem é membro não paga consulta extra. As políticas das tabelas e do armazenamento, e as funções de equipe, herdam isso sem mudança.
- `empresa_somente_leitura()` e `situacao_plano()` não tratam o mestre como somente leitura; a faixa de plano mostra só "O plano desta empresa terminou." para quem edita.
- A função de servidor `convidar` também reconhece o mestre (precisa ser publicada de novo: `supabase functions deploy convidar`).
- O aplicativo chama `eh_operador` ao entrar (nome neutro de propósito); se a migração ainda não estiver aplicada, a chamada falha em silêncio e todos seguem como usuários comuns.

## Cuidados de segurança

- **Esta conta é a chave-mestra da plataforma.** Proteja-a como a do painel do Supabase: senha longa e única, e (quando disponível) verificação em duas etapas. Quem entra nela vê e altera os dados de todos os clientes.
- Cadastre **o mínimo de mestres** (idealmente um).
- Aja na conta de uma empresa só para suporte ou manutenção. Os dados são dos clientes.
- O sistema ainda **não registra** quem o mestre abriu e quando. Se isso for necessário (auditoria, pedido de cliente ou da ANPD), vale acrescentar um registro de acessos do mestre.
- Excluir a conta do mestre em `auth.users` remove automaticamente o cadastro dele em `administradores_plataforma`.

## Transparência (cuidado jurídico)

Os clientes não veem o perfil, mas o acesso do desenvolvedor aos dados deve estar coberto por texto jurídico. Hoje a cobertura é a cláusula de confidencialidade dos Termos de Uso: "Somente a nossa equipe e os prestadores listados na Política de Privacidade têm acesso, e apenas no que for necessário para prestar o serviço, dar suporte, manter a segurança e cumprir a lei". Ela é genérica e cobre o desenvolvedor como "equipe".

- **Não prometer em lugar nenhum** (landing, e-mails, propostas, manual) que "ninguém da plataforma vê seus projetos". A landing diz hoje "Nenhuma empresa enxerga os dados de outra", o que continua verdadeiro.
- Usar a conta só no que a cláusula permite: suporte, segurança, manutenção e obrigação legal.
- Mudar os Termos ou a Política obriga todos os usuários a aceitar de novo; qualquer ajuste de texto deve passar por revisão do advogado.
