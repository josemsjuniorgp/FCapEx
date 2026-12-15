-- Endurecimento de segurança (apontado pelo advisor do Supabase): funções auxiliares não são executáveis por visitantes (anon)
-- e os gatilhos/funções passam a ter search_path fixo. O comportamento do sistema não muda.
-- ATENÇÃO: esta migração foi aplicada primeiro direto na produção (versão 20261214112002) e trazida ao repositório depois, igual à produção.
revoke execute on function
  public.eh_membro_total(uuid),
  public.listar_membros(uuid),
  public.papel_no_projeto(uuid),
  public.pode_editar_algum_projeto(uuid),
  public.pode_ver_cliente(uuid, uuid),
  public.pode_ver_projeto_da_empresa(uuid, uuid),
  public.projeto_da_revisao(uuid),
  public.projeto_do_estudo(uuid),
  public.projeto_do_orcamento(uuid),
  public.projeto_do_px(uuid),
  public.empresa_nova(),
  public.limite_linhas(),
  public.limite_membros(),
  public.limite_projetos(),
  public.membro_acesso_padrao(),
  public.projeto_dono(),
  public.projeto_recebe_padroes()
from public, anon;

grant execute on function
  public.eh_membro_total(uuid),
  public.listar_membros(uuid),
  public.papel_no_projeto(uuid),
  public.pode_editar_algum_projeto(uuid),
  public.pode_ver_cliente(uuid, uuid),
  public.pode_ver_projeto_da_empresa(uuid, uuid),
  public.projeto_da_revisao(uuid),
  public.projeto_do_estudo(uuid),
  public.projeto_do_orcamento(uuid),
  public.projeto_do_px(uuid),
  public.empresa_nova(),
  public.limite_linhas(),
  public.limite_membros(),
  public.limite_projetos(),
  public.membro_acesso_padrao(),
  public.projeto_dono(),
  public.projeto_recebe_padroes()
to authenticated, service_role;

alter function public.checa_projeto_do_parametro() set search_path = public;
alter function public.pode_ver_projeto(uuid) set search_path = public;
alter function public.pode_editar_projeto(uuid) set search_path = public;
alter function public.pode_ver_carteira(uuid) set search_path = public;
alter function public.checa_cpu_do_item() set search_path = public;
alter function public.pode_editar(uuid) set search_path = public;
alter function public.eh_admin(uuid) set search_path = public;
alter function public.checa_mesma_empresa() set search_path = public;
alter function public.bloqueia_revisao_emitida() set search_path = public;
alter function public.protege_revisao() set search_path = public;
alter function public.protege_ultimo_admin() set search_path = public;
alter function public.montar_codigo_px(text, integer, jsonb) set search_path = public;
alter function public.checa_frete_do_item() set search_path = public;
alter function public.checa_bdi_do_item() set search_path = public;
alter function public.checa_empresa_estudo() set search_path = public;
alter function public.checa_empresa_opex() set search_path = public;
alter function public.checa_cronograma() set search_path = public;
alter function public.checa_escalation_do_item() set search_path = public;
