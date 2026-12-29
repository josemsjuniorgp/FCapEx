/** Acesso ao banco. Converte entre as colunas do banco (português) e o Item do domínio. */
import { supabase } from './supabase';
import { funcaoAusente, MSG_SEM_ASSINATURA, MSG_SEM_AUDITORIA, MSG_SEM_CHAMADOS, MSG_SEM_COBRANCA, MSG_SEM_CONTRATO, MSG_SEM_DEVOLUCAO, MSG_SEM_EXCLUIDAS, MSG_SEM_NOTA, MSG_SEM_PESSOA_FISICA, MSG_SEM_VENCIDAS, painelDaVersaoAntiga, tabelaAusente } from './painelCompat';
import type { Bdi, Frete, Item, Parametros, Tributo } from '../dominio/tipos';
import type { Cpu, CpuInsumo, PrecoDesatualizado, TipoInsumo } from '../dominio/cpu';
import type { DatasPadrao, Escalation, PontoGasto } from '../dominio/escalation';
import type { RegistroAuditoria } from '../dominio/auditoria';
import type { AssinaturaDoPainel } from '../dominio/assinatura';
import type { compradorParaEnvio, NotaDoPedido } from '../dominio/notaFiscal';
import type { FotoParametros } from '../dominio/revisoes';
import { gastoPorArea, type DepCrono, type ItemCrono } from '../dominio/cronograma';
import { normalizarDecisoes, normalizarOrcamento, type Decisao, type OrcamentoAnual } from '../dominio/carteira';
import type { CapexEstudo, LinhaEstudo, OpexEstudo, Premissas, Secao, TipoEstudo } from '../dominio/viabilidade';
import { normalizarMontadorOpex, type MontadorOpex } from '../dominio/montadores';
import { ehMensagemDeLimite, limpaMensagemDeLimite, type Ciclo, type SituacaoPlano, type TipoUsuario } from '../dominio/planos';
import { traduzErroAuth } from '../dominio/confirmacaoEmail';

export type Papel = 'admin' | 'orcamentista' | 'gerencia' | 'leitura';
export const NOME_PAPEL: Record<Papel, string> = {
  admin: 'Administrador', orcamentista: 'Orçamentista', gerencia: 'Gerência', leitura: 'Somente leitura',
};

export interface Empresa {
  id: string; nome: string; papel: Papel;
  /** vê todos os projetos com o papel da empresa (sempre verdadeiro para o administrador) */
  acessoTotal: boolean;
  /** projeto → papel nele (vale quando o acesso não é total) */
  projetos: Record<string, Papel>;
}
export interface Cliente { id: string; nome: string }
export interface Projeto { id: string; cliente_id: string; nome: string; fase: string; classe: number | null; data_partida: string }
export interface Modelo { id: string; empresa_id: string | null; nome: string; colunas: string[] }
export interface Px {
  id: string; projeto_id: string; codigo: string; nome: string; modelo_nome: string;
  colunas: string[]; observacoes: string; atualizado_em: string;
}
export interface Revisao {
  id: string; px_id: string; numero: number; emitida_em: string | null; total: number | null; bdis_congelados?: Bdi[] | null;
  /** foto de câmbio, tributos, fretes e escalation na emissão; nula em revisão em edição e nas emitidas antes desta foto existir */
  parametros_congelados?: FotoParametros | null;
}
export interface Pasta { id: string; nome: string }
export interface Arquivo {
  id: string; pasta_id: string | null; nome: string; tipo: string; disciplina: string;
  caminho: string; tamanho: number | null; itens_lidos: number | null; situacao: string; enviado_em: string;
}
export interface Moeda {
  codigo: string; nome: string; simbolo: string; cambio_brl: number | null;
  /** câmbio previsto por ano ("2027" → 5,9); ausente = sem projeção (ou banco sem a atualização) */
  cambio_por_ano?: Record<string, number> | null;
}
/** Projeção de câmbio vinda do banco (jsonb): só anos com número positivo; vazio vira null. */
export function cambioPorAnoDoBanco(v: unknown): Record<string, number> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const e = Object.entries(v as Record<string, unknown>).map(([a, x]) => [a, Number(x)] as const).filter(([, x]) => Number.isFinite(x) && x > 0);
  return e.length ? Object.fromEntries(e) : null;
}

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(traduzErro(r.error.message));
  return r.data;
}

/** O banco ainda não recebeu a atualização das CPUs (tabelas cpus/cpu_insumos e coluna itens.cpu_id). */
export const MSG_SEM_CPU = 'O recurso de CPU ainda não está ativo no banco de dados (falta aplicar a atualização do banco).';
/** O banco ainda não recebeu a atualização do escalation (tabela escalations e colunas data_base, data_gasto, escalation_id). */
export const MSG_SEM_ESCALATION = 'O recurso de escalation ainda não está ativo no banco de dados (falta aplicar a atualização do banco).';
export function traduzErro(msg: string): string {
  if (/(table|relation) .*\bescalations?\b|'escalations'|escalation_id|data_base|data_gasto|gasto_do_cronograma|por_ano/i.test(msg) && /schema cache|does not exist|could not find|column/i.test(msg)) return MSG_SEM_ESCALATION;
  if (/escalations_empresa_id_projeto_id_nome_key/i.test(msg)) return 'Já existe uma taxa de escalation com esse nome.';
  if (/(table|relation) .*\bcpus?\b|cpu_insumos|cpu_id|'cpus'/i.test(msg) && /schema cache|does not exist|could not find|column/i.test(msg)) return MSG_SEM_CPU;
  if (ehMensagemDeLimite(msg)) return limpaMensagemDeLimite(msg);   // limite do plano: o banco já escreve a frase em português
  if (/row-level security|permission denied/i.test(msg)) return 'Você não tem permissão para esta ação.';
  if (/pxs_empresa_id_codigo_key/i.test(msg)) return 'Já existe um Mapa com esse código.';
  // mensagens das funções do banco (escritas quando o documento se chamava "PX")
  { const m = msg.match(/Já existe uma PX com o código (.*)/); if (m) return `Já existe um Mapa com o código ${m[1]}`; }
  if (/Sem permissão para criar PX/i.test(msg)) return 'Sem permissão para criar Mapa neste projeto.';
  if (/PX sem revisão em edição/i.test(msg)) return 'Mapa sem revisão em edição.';
  if (/pxs_codigo_tamanho/i.test(msg)) return 'O código do Mapa precisa ter entre 1 e 250 caracteres.';
  if (/fretes_empresa_id_tipo_nome_key/i.test(msg)) return 'Já existe um frete com esse nome.';
  if (/bdis_empresa_id_nome_key/i.test(msg)) return 'Já existe um BDI com esse nome.';
  if (/cpus_empresa_id_projeto_id_nome_key/i.test(msg)) return 'Já existe uma CPU com esse nome.';
  if (/tributos_empresa_id_nome_key/i.test(msg)) return 'Já existe um tributo com esse nome.';
  if (/duplicate key|unique/i.test(msg)) return 'Já existe um registro com esse nome.';
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  return traduzErroAuth(msg) ?? msg;
}

// ------------------------------------------------------------------ empresas e equipe
/**
 * As empresas que a pessoa enxerga. O OPERADOR da plataforma (cadastrado só pelo painel do banco) enxerga e
 * administra TODAS as empresas sem ser membro: aqui entra como administrador com acesso total em cada uma (o banco decide de verdade).
 * Se o banco ainda não tem a função (migração por aplicar), ninguém é operador e tudo segue como sempre.
 */
export async function carregarEmpresas(): Promise<{ empresas: Empresa[]; operador: boolean }> {
  const operador = await supabase.rpc('eh_operador').then(r => !r.error && r.data === true, () => false);
  // quem opera a plataforma não carrega lista nenhuma: o painel pagina no servidor e a empresa é aberta uma de cada vez (lerEmpresaDoOperador)
  if (operador) return { operador, empresas: [] };
  const { data: u } = await supabase.auth.getUser();
  const uid = u.user?.id ?? '';
  const rows = ok(await supabase.from('membros').select('papel, acesso_total, empresas(id, nome)').eq('usuario_id', uid));
  const meus = ok(await supabase.from('membros_projetos').select('empresa_id, projeto_id, papel').eq('usuario_id', uid)) as
    { empresa_id: string; projeto_id: string; papel: Papel }[];
  const empresas = (rows as unknown as { papel: Papel; acesso_total: boolean; empresas: { id: string; nome: string } }[])
    .map(r => ({
      id: r.empresas.id, nome: r.empresas.nome, papel: r.papel, acessoTotal: r.papel === 'admin' || r.acesso_total,
      projetos: Object.fromEntries(meus.filter(m => m.empresa_id === r.empresas.id).map(m => [m.projeto_id, m.papel])) as Record<string, Papel>,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  return { empresas, operador: false };
}
export const minhasEmpresas = async (): Promise<Empresa[]> => (await carregarEmpresas()).empresas;
/** Plano atual da empresa e o que já foi usado (para avisar antes de bater no limite). */
export const lerPlano = async (emp: string) => ok(await supabase.rpc('situacao_plano', { emp })) as SituacaoPlano;
export const criarEmpresa = async (nome: string) => ok(await supabase.rpc('criar_empresa', { nome })) as string;

export interface Membro {
  usuario_id: string; email: string; papel: Papel; pendente: boolean; acesso_total: boolean;
  /** tipo de usuário no contrato do plano Empresa (administrador e empresas sem contrato por tipo ficam sem tipo); ausente em banco sem a atualização */
  licenca?: TipoUsuario | null;
}
/** Projetos liberados por pessoa (só o administrador enxerga a lista toda). */
export interface AcessoProjeto { usuario_id: string; projeto_id: string; papel: Papel }
export const listarAcessos = async (emp: string) =>
  ok(await supabase.from('membros_projetos').select('usuario_id, projeto_id, papel').eq('empresa_id', emp)) as AcessoProjeto[];
/** Define se a pessoa vê todos os projetos ou só os da lista (e o papel em cada um). Só o administrador. */
export const definirAcessoEquipe = async (emp: string, usuario: string, total: boolean, projetos: { projeto_id: string; papel: Papel }[]) =>
  ok(await supabase.rpc('definir_acesso_equipe', { emp, usuario, total, projetos }));
export const listarMembros = async (emp: string) => ok(await supabase.rpc('listar_membros', { emp })) as Membro[];
/** Convida por e-mail (função de servidor). Conta ativa entra direto; nova recebe o e-mail de convite. */
export async function convidarMembro(emp: string, email: string, papel: Papel, licenca?: TipoUsuario): Promise<{ situacao: 'adicionado' | 'convidado'; usuario_id: string }> {
  const { data, error } = await supabase.functions.invoke('convidar', {
    body: { empresa_id: emp, email, papel, ...(licenca ? { licenca } : {}), redirect: window.location.origin },
  });
  if (error) {
    let msg = error.message;
    try { const corpo = await (error as { context?: Response }).context?.json(); if (corpo?.erro) msg = corpo.erro; } catch { /* sem corpo */ }
    throw new Error(traduzErro(msg));
  }
  return data as { situacao: 'adicionado' | 'convidado'; usuario_id: string };
}
/** Registra o acesso (data, hora e IP, lidos no servidor) para cumprir o art. 15 do Marco Civil. Falha em silêncio: nunca atrapalha o uso. */
export async function registrarAcesso(): Promise<void> {
  try { await supabase.functions.invoke('registrar-acesso', { body: {} }); } catch { /* o registro é melhor esforço no navegador */ }
}
export interface PedidoContato { nome: string; email: string; empresa: string; telefone: string; interesse: string; usuarios: string; mensagem: string; privacidade: boolean; site: string }
/** Pedido de contato/demonstração da página inicial (visitante sem login). Quem recebe é definido no servidor. */
export async function enviarContato(p: PedidoContato): Promise<void> {
  const { error } = await supabase.functions.invoke('contato', { body: p });
  if (error) {
    let msg = error.message;
    try { const corpo = await (error as { context?: Response }).context?.json(); if (corpo?.erro) msg = corpo.erro; } catch { /* sem corpo */ }
    throw new Error(mensagemDeEnvio(msg));
  }
}
const mensagemDeEnvio = (m: string) => (/Failed to send a request|fetch/i.test(m) ? 'Não foi possível enviar agora. Confira a conexão e tente de novo.' : m);
export const mudarPapel = async (emp: string, uid: string, papel: Papel) =>
  ok(await supabase.from('membros').update({ papel }).eq('empresa_id', emp).eq('usuario_id', uid));
export const removerMembro = async (emp: string, uid: string) =>
  ok(await supabase.from('membros').delete().eq('empresa_id', emp).eq('usuario_id', uid));

// ------------------------------------------------------------------ parâmetros
interface TributoDb { id: string; nome: string; aliquota: number; aplica_fornecimento: boolean; aplica_servico: boolean; aplica_nacional: boolean; aplica_importado: boolean }
const tributoDoBanco = (t: TributoDb): Tributo => ({
  id: t.id, nome: t.nome, aliquota: Number(t.aliquota),
  fornecimento: t.aplica_fornecimento, servico: t.aplica_servico, nacional: t.aplica_nacional, importado: t.aplica_importado,
});

const CAMPOS_BDI = 'id, nome, administracao, seguros, garantias, riscos, financeiras, lucro, extras';
/** Converte um BDI vindo do banco (números chegam como texto). */
export const bdiDoBanco = (b: Bdi): Bdi => ({
  id: b.id, nome: b.nome,
  administracao: Number(b.administracao), seguros: Number(b.seguros), garantias: Number(b.garantias),
  riscos: Number(b.riscos), financeiras: Number(b.financeiras), lucro: Number(b.lucro),
  extras: (Array.isArray(b.extras) ? b.extras : []).map(e => ({ nome: String(e.nome ?? ''), pct: Number(e.pct) || 0 })),
});

export interface ParametrosEscopo { p: Parametros; moedas: Moeda[] }
/** Chave do escopo: id do projeto, ou "modelo" para o padrão da empresa. */
export const ESCOPO_MODELO = 'modelo';

/** Carrega de uma vez os parâmetros de TODOS os projetos da empresa + o padrão (modelo). Chave = id do projeto ou "modelo". */
export async function carregarTodosParametros(emp: string): Promise<Record<string, ParametrosEscopo>> {
  const lerMoedas = async () => {
    const q = (campos: string) => supabase.from('moedas').select(campos).eq('empresa_id', emp).order('codigo');
    const r = await q('projeto_id, codigo, nome, simbolo, cambio_brl, cambio_por_ano');
    // banco sem a atualização do câmbio por ano (a coluna ainda não existe): segue sem projeção
    return r.error && /cambio_por_ano/i.test(r.error.message) ? q('projeto_id, codigo, nome, simbolo, cambio_brl') : r;
  };
  const [m, tr, fr, bd] = await Promise.all([
    lerMoedas(),
    supabase.from('tributos').select('projeto_id, id, nome, aliquota, aplica_fornecimento, aplica_servico, aplica_nacional, aplica_importado')
      .eq('empresa_id', emp).order('ordem').order('criado_em'),
    supabase.from('fretes').select('projeto_id, id, tipo, nome, local, criterio, valor, moeda').eq('empresa_id', emp).order('criado_em'),
    supabase.from('bdis').select(`projeto_id, ${CAMPOS_BDI}`).eq('empresa_id', emp).order('nome'),
  ]);
  const chave = (x: { projeto_id: string | null }) => x.projeto_id ?? ESCOPO_MODELO;
  const cpus = await carregarCpus(emp);
  const escs = await carregarEscalations(emp);
  const out: Record<string, ParametrosEscopo> = {};
  const get = (k: string) => (out[k] ??= { p: { cambio: {}, tributos: [], fretes: [], bdis: [], cpus: [], escalations: [] }, moedas: [] });
  get(ESCOPO_MODELO);
  for (const x of ok(m) as unknown as (Moeda & { projeto_id: string | null })[]) {
    const e = get(chave(x)); const cambio = x.cambio_brl === null ? null : Number(x.cambio_brl);
    const porAno = cambioPorAnoDoBanco(x.cambio_por_ano);
    e.moedas.push({ codigo: x.codigo, nome: x.nome, simbolo: x.simbolo, cambio_brl: cambio, ...(x.cambio_por_ano !== undefined ? { cambio_por_ano: porAno } : {}) }); e.p.cambio[x.codigo] = cambio;
    if (porAno) (e.p.cambioPorAno ??= {})[x.codigo] = porAno;
  }
  for (const x of ok(tr) as (TributoDb & { projeto_id: string | null })[]) get(chave(x)).p.tributos.push(tributoDoBanco(x));
  for (const x of ok(fr) as (Frete & { projeto_id: string | null })[]) get(chave(x)).p.fretes.push({ id: x.id, tipo: x.tipo, nome: x.nome, local: x.local, criterio: x.criterio, valor: Number(x.valor), moeda: x.moeda });
  for (const x of ok(bd) as (Bdi & { projeto_id: string | null })[]) get(chave(x)).p.bdis.push(bdiDoBanco(x));
  for (const x of cpus) get(chave(x)).p.cpus!.push(x.cpu);
  for (const x of escs) get(chave(x)).p.escalations!.push(x.esc);
  return out;
}

// ------------------------------------------------------------------ escalation (reajuste de preços no tempo)
type CurvaDb = Record<string, number | string> | null | undefined;
interface EscalationDb { projeto_id: string | null; id: string; nome: string; taxa: number | string; observacao: string; por_ano?: CurvaDb; serie?: CurvaDb }
/** Curva (jsonb) do banco → objeto com números; `undefined` quando o banco não tem a coluna (sem a atualização), `{}` quando vazia. */
const curvaDoBanco = (c: CurvaDb): Record<string, number> | undefined =>
  c === undefined ? undefined : Object.fromEntries(Object.entries(c ?? {}).map(([k, v]) => [k, Number(v)]));
const escalationDoBanco = (e: EscalationDb): Escalation => {
  const porAno = curvaDoBanco(e.por_ano), serie = curvaDoBanco(e.serie);
  return { id: e.id, nome: e.nome, taxa: Number(e.taxa), observacao: e.observacao ?? '', ...(porAno ? { porAno } : {}), ...(serie ? { serie } : {}) };
};
/** Todas as taxas de escalation da empresa (padrão e de cada projeto). Banco sem a atualização: segue sem taxas (ou sem as curvas). */
async function carregarEscalations(emp: string): Promise<{ projeto_id: string | null; esc: Escalation }[]> {
  try {
    const out: { projeto_id: string | null; esc: Escalation }[] = [];
    const consulta = (campos: string, de: number) => supabase.from('escalations').select(campos)
      .eq('empresa_id', emp).order('ordem').order('nome').order('id').range(de, de + 999);
    for (let de = 0; ; de += 1000) {
      let r = await consulta('projeto_id, id, nome, taxa, observacao, por_ano, serie', de);
      // banco sem a migração das curvas (colunas por_ano e serie): lê só a taxa simples
      if (r.error && /por_ano|serie/i.test(r.error.message)) { r = await consulta('projeto_id, id, nome, taxa, observacao', de); }
      const lote = ok(r) as unknown as EscalationDb[];
      out.push(...lote.map(e => ({ projeto_id: e.projeto_id, esc: escalationDoBanco(e) })));
      if (lote.length < 1000) return out;
    }
  } catch (e) { if (e instanceof Error && e.message === MSG_SEM_ESCALATION) return []; throw e; }
}
export const excluirEscalation = async (id: string) => ok(await supabase.from('escalations').delete().eq('id', id));
/** Grava a taxa de escalation no escopo dado: projeto, ou null = padrão da empresa. Taxa nova: id vazio. Devolve o id. */
export async function gravarEscalation(emp: string, projeto: Escopo, e: Omit<Escalation, 'id'> & { id?: string }): Promise<string> {
  const vazia = (c?: Record<string, number>) => !c || !Object.keys(c).length;
  const temCurvas = !vazia(e.porAno) || !vazia(e.serie);
  // as colunas das curvas só são enviadas quando há curva ou quando a taxa veio do banco já com elas (assim, banco sem a migração segue funcionando)
  const curvas = temCurvas || (e.id && (e.porAno !== undefined || e.serie !== undefined))
    ? { por_ano: vazia(e.porAno) ? null : e.porAno, serie: vazia(e.serie) ? null : e.serie } : {};
  const campos = { nome: e.nome.trim(), taxa: e.taxa, observacao: e.observacao.trim(), ...curvas };
  if (e.id) { ok(await supabase.from('escalations').update(campos).eq('id', e.id)); return e.id; }
  return (ok(await supabase.from('escalations').insert({ empresa_id: emp, projeto_id: projeto, ...campos }).select('id').single()) as { id: string }).id;
}
/** Quantas linhas (de revisões em edição) usam cada taxa de escalation. */
export async function usoDasEscalations(emp: string): Promise<Record<string, number>> {
  try {
    const out: Record<string, number> = {};
    for (let de = 0; ; de += 1000) {
      const lote = ok(await supabase.from('itens').select('escalation_id, revisoes!inner(emitida_em)').eq('empresa_id', emp)
        .not('escalation_id', 'is', null).is('revisoes.emitida_em', null).range(de, de + 999)) as unknown as { escalation_id: string }[];
      for (const r of lote) out[r.escalation_id] = (out[r.escalation_id] || 0) + 1;
      if (lote.length < 1000) return out;
    }
  } catch (e) { if (e instanceof Error && e.message === MSG_SEM_ESCALATION) return {}; throw e; }
}

/**
 * Datas padrão do Mapa (data-base do preço e data do gasto), lidas à parte para funcionar em banco sem a atualização.
 * Com a opção "usar o Cronograma" ligada, também calcula a data do gasto de cada Área a partir das atividades do Cronograma do projeto.
 */
export async function lerDatasDoMapa(pxId: string): Promise<DatasPadrao> {
  let r = await supabase.from('pxs').select('data_base, data_gasto, projeto_id, gasto_do_cronograma').eq('id', pxId).single();
  // banco sem a migração do Cronograma: lê só as datas
  if (r.error && /gasto_do_cronograma/i.test(r.error.message)) r = await supabase.from('pxs').select('data_base, data_gasto, projeto_id').eq('id', pxId).single() as unknown as typeof r;
  if (r.error || !r.data) return { base: null, gasto: null };
  const d = r.data as unknown as { data_base: string | null; data_gasto: string | null; projeto_id: string; gasto_do_cronograma?: PontoGasto | null };
  // `cronograma` fica indefinido quando o banco não tem a coluna (a opção não aparece e nada é gravado nela)
  const datas: DatasPadrao = { base: d.data_base ?? null, gasto: d.data_gasto ?? null, ...(d.gasto_do_cronograma === undefined ? {} : { cronograma: d.gasto_do_cronograma }) };
  if (datas.cronograma) {
    try {
      const [proj, crono] = await Promise.all([
        supabase.from('projetos').select('data_partida').eq('id', d.projeto_id).single(),
        listarCronograma(d.projeto_id),
      ]);
      const partida = (proj.data as { data_partida: string | null } | null)?.data_partida ?? '';
      datas.gastoPorArea = gastoPorArea(crono.itens, crono.deps, pxId, partida, datas.cronograma);
    } catch { datas.gastoPorArea = {}; }
  }
  return datas;
}
/** Grava as datas padrão do Mapa; a opção do Cronograma só é gravada quando informada (e as datas derivadas nunca). */
export const gravarDatasDoMapa = async (pxId: string, d: DatasPadrao) =>
  ok(await supabase.from('pxs').update({
    data_base: d.base || null, data_gasto: d.gasto || null,
    ...(d.cronograma === undefined ? {} : { gasto_do_cronograma: d.cronograma }),
  }).eq('id', pxId));

// ------------------------------------------------------------------ CPU (composição de preços unitários)
interface InsumoDb {
  id: string; ordem: number; tipo: TipoInsumo; descricao: string; unidade: string;
  coeficiente: number | string | null; preco: number | string | null; moeda: string; perda: number | string; fonte: string;
  escalation_id?: string | null;
}
interface CpuDb { projeto_id: string | null; id: string; nome: string; unidade: string; observacao: string; cpu_insumos: InsumoDb[] }
const numOuNulo = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const insumoDoBanco = (i: InsumoDb): CpuInsumo => ({
  id: i.id, ordem: i.ordem, tipo: i.tipo, descricao: i.descricao, unidade: i.unidade,
  coef: numOuNulo(i.coeficiente), preco: numOuNulo(i.preco), moeda: i.moeda, perda: Number(i.perda) || 0, fonte: i.fonte,
  ...(i.escalation_id === undefined ? {} : { esc: i.escalation_id }),   // indefinido = banco sem a atualização (E7)
});
/** Todas as CPUs da empresa (padrão e de cada projeto) com os insumos, de mil em mil. */
async function carregarCpus(emp: string): Promise<{ projeto_id: string | null; cpu: Cpu }[]> {
  try { return await lerCpus(emp); }
  catch (e) { if (e instanceof Error && e.message === MSG_SEM_CPU) return []; throw e; }   // banco sem a atualização: segue sem CPUs
}
async function lerCpus(emp: string): Promise<{ projeto_id: string | null; cpu: Cpu }[]> {
  const out: { projeto_id: string | null; cpu: Cpu }[] = [];
  const base = 'projeto_id, id, nome, unidade, observacao, cpu_insumos(id, ordem, tipo, descricao, unidade, coeficiente, preco, moeda, perda, fonte';
  let campos = base + ', escalation_id)';
  for (let de = 0; ; de += 1000) {
    const consulta = (c: string) => supabase.from('cpus').select(c).eq('empresa_id', emp).order('ordem').order('nome').order('id').range(de, de + 999);
    let r = await consulta(campos);
    // banco sem a migração do escalation por insumo: lê sem a taxa do insumo
    if (r.error && /escalation_id/i.test(r.error.message)) { campos = base + ')'; r = await consulta(campos); }
    const lote = ok(r) as unknown as CpuDb[];
    for (const c of lote) out.push({
      projeto_id: c.projeto_id,
      cpu: { id: c.id, nome: c.nome, unidade: c.unidade, observacao: c.observacao,
        insumos: [...(c.cpu_insumos ?? [])].sort((a, b) => a.ordem - b.ordem).map(insumoDoBanco) },
    });
    if (lote.length < 1000) return out;
  }
}
export const excluirCpu = async (id: string) => ok(await supabase.from('cpus').delete().eq('id', id));
const insumoParaBanco = (i: CpuInsumo, ordem: number) => ({
  id: i.id, ordem, tipo: i.tipo, descricao: i.descricao.trim(), unidade: i.unidade.trim(),
  coeficiente: i.coef, preco: i.preco, moeda: (i.moeda || 'BRL').toUpperCase(), perda: i.perda || 0, fonte: i.fonte.trim(),
  // a taxa do insumo só é enviada quando o banco tem a coluna (veio com `esc`) ou quando há taxa escolhida
  ...(i.esc === undefined ? {} : { escalation_id: i.esc || null }),
});
/**
 * Grava a CPU inteira (nome, unidade, observação e insumos) no escopo dado: projeto, ou null = padrão da empresa.
 * CPU nova: id vazio. Os insumos são gravados na ordem recebida; os que sumiram da lista são excluídos. Devolve o id.
 */
export async function gravarCpu(emp: string, projeto: Escopo, c: Omit<Cpu, 'id'> & { id?: string }): Promise<string> {
  const campos = { nome: c.nome.trim(), unidade: c.unidade.trim(), observacao: c.observacao.trim() };
  let id = c.id;
  if (id) ok(await supabase.from('cpus').update(campos).eq('id', id));
  else id = (ok(await supabase.from('cpus').insert({ empresa_id: emp, projeto_id: projeto, ...campos }).select('id').single()) as { id: string }).id;
  const atuais = (ok(await supabase.from('cpu_insumos').select('id').eq('cpu_id', id)) as { id: string }[]).map(x => x.id);
  const ficam = new Set(c.insumos.map(i => i.id));
  const sobrando = atuais.filter(x => !ficam.has(x));
  if (sobrando.length) ok(await supabase.from('cpu_insumos').delete().in('id', sobrando));
  if (c.insumos.length) ok(await supabase.from('cpu_insumos').upsert(c.insumos.map((i, n) => ({ cpu_id: id, ...insumoParaBanco(i, n) }))));
  return id;
}
/** Quantas linhas (de revisões em edição) usam cada CPU. */
export async function usoDasCpus(emp: string): Promise<Record<string, number>> {
  try { return await lerUsoDasCpus(emp); }
  catch (e) { if (e instanceof Error && e.message === MSG_SEM_CPU) return {}; throw e; }
}
async function lerUsoDasCpus(emp: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (let de = 0; ; de += 1000) {
    const lote = ok(await supabase.from('itens').select('cpu_id, revisoes!inner(emitida_em)').eq('empresa_id', emp)
      .not('cpu_id', 'is', null).is('revisoes.emitida_em', null).range(de, de + 999)) as unknown as { cpu_id: string }[];
    for (const r of lote) out[r.cpu_id] = (out[r.cpu_id] || 0) + 1;
    if (lote.length < 1000) return out;
  }
}
/** Grava o preço novo (vindo da CPU) em várias linhas, algumas por vez. */
export async function gravarPrecosDeCpu(mudancas: PrecoDesatualizado[]) {
  for (let i = 0; i < mudancas.length; i += 20)
    await Promise.all(mudancas.slice(i, i + 20).map(async m => ok(await supabase.from('itens').update({ preco: m.para }).eq('id', m.id))));
}

/** Escopo dos parâmetros: id do projeto, ou null = padrão da empresa (modelo). */
export type Escopo = string | null;
export async function salvarMoeda(emp: string, projeto: Escopo, m: Moeda) {
  const q = supabase.from('moedas');
  const ex = ok(await (projeto ? q.select('id').eq('projeto_id', projeto) : q.select('id').is('projeto_id', null)).eq('empresa_id', emp).eq('codigo', m.codigo).maybeSingle()) as { id: string } | null;
  // o câmbio por ano só vai ao banco quando a moeda o trouxe de lá (ou o usuário o mexeu): banco sem a coluna segue funcionando
  const porAno = m.cambio_por_ano === undefined ? {} : { cambio_por_ano: m.cambio_por_ano && Object.keys(m.cambio_por_ano).length ? m.cambio_por_ano : null };
  if (ex) ok(await supabase.from('moedas').update({ nome: m.nome, simbolo: m.simbolo, cambio_brl: m.cambio_brl, ...porAno }).eq('id', ex.id));
  else ok(await supabase.from('moedas').insert({ empresa_id: emp, projeto_id: projeto, codigo: m.codigo, nome: m.nome, simbolo: m.simbolo, cambio_brl: m.cambio_brl, ...porAno }));
}
export async function excluirMoeda(emp: string, projeto: Escopo, codigo: string) {
  const q = supabase.from('moedas').delete().eq('empresa_id', emp).eq('codigo', codigo);
  ok(await (projeto ? q.eq('projeto_id', projeto) : q.is('projeto_id', null)));
}
/** Cria ou altera um tributo (do projeto, ou do padrão da empresa). */
export async function salvarTributo(emp: string, projeto: Escopo, t: Omit<Tributo, 'id'> & { id?: string }) {
  const linha = {
    empresa_id: emp, projeto_id: projeto, nome: t.nome.trim(), aliquota: t.aliquota,
    aplica_fornecimento: t.fornecimento, aplica_servico: t.servico, aplica_nacional: t.nacional, aplica_importado: t.importado,
  };
  if (t.id) ok(await supabase.from('tributos').update(linha).eq('id', t.id));
  else ok(await supabase.from('tributos').insert({ ...linha, ordem: 100 }));
}
/** Cria ou altera um frete (do projeto, ou do padrão da empresa). */
export async function salvarFrete(emp: string, projeto: Escopo, f: Omit<Frete, 'id'> & { id?: string }) {
  const linha = { empresa_id: emp, projeto_id: projeto, tipo: f.tipo, nome: f.nome.trim(), local: f.local.trim(), criterio: f.criterio, valor: f.valor, moeda: f.tipo === 'nacional' ? 'BRL' : f.moeda };
  if (f.id) ok(await supabase.from('fretes').update(linha).eq('id', f.id));
  else ok(await supabase.from('fretes').insert(linha));
}
/** Cria ou altera um BDI (do projeto, ou do padrão da empresa). Devolve o id. */
export async function salvarBdi(emp: string, projeto: Escopo, b: Omit<Bdi, 'id'> & { id?: string }): Promise<string> {
  const linha = {
    empresa_id: emp, projeto_id: projeto, nome: b.nome.trim(), administracao: b.administracao, seguros: b.seguros, garantias: b.garantias,
    riscos: b.riscos, financeiras: b.financeiras, lucro: b.lucro,
    extras: b.extras.filter(e => e.nome.trim() || e.pct).map(e => ({ nome: e.nome.trim(), pct: e.pct })),
  };
  if (b.id) { ok(await supabase.from('bdis').update(linha).eq('id', b.id)); return b.id; }
  return (ok(await supabase.from('bdis').insert(linha).select('id').single()) as { id: string }).id;
}
export const excluirBdi = async (id: string) => ok(await supabase.from('bdis').delete().eq('id', id));
/** Quantas linhas (de revisões em edição) usam cada BDI. */
export async function usoDosBdis(emp: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (let de = 0; ; de += 1000) {
    const lote = ok(await supabase.from('itens').select('bdi_id, revisoes!inner(emitida_em)').eq('empresa_id', emp)
      .not('bdi_id', 'is', null).is('revisoes.emitida_em', null).range(de, de + 999)) as unknown as { bdi_id: string }[];
    for (const r of lote) out[r.bdi_id] = (out[r.bdi_id] || 0) + 1;
    if (lote.length < 1000) return out;
  }
}
export type ParteParametros = 'moedas' | 'tributos' | 'fretes' | 'bdis' | 'cpus' | 'escalations' | 'maturidade';
/** Copia VALORES de outro projeto (ou do padrão da empresa, origem = null) para este projeto. Sem vínculo. */
export const copiarParametros = async (destino: string, origem: string | null, partes: ParteParametros[]) =>
  ok(await supabase.rpc('copiar_parametros', { destino, origem, partes }));
/** Itens escolhidos para copiar: moedas pelo código; tributos, fretes, BDIs e CPUs pelo id na origem. */
export interface SelecaoCopia { moedas: string[]; tributos: string[]; fretes: string[]; bdis: string[]; cpus: string[]; escalations: string[] }
/**
 * Copia SÓ os itens escolhidos (origem: parâmetros já carregados de outro projeto ou do padrão da empresa) para o destino.
 * Mesma regra da cópia inteira: item de mesmo nome (moeda: mesmo código; frete: mesmo tipo e nome) é atualizado no lugar,
 * os que faltam são criados e nada é apagado. Sem vínculo depois de copiar.
 */
export async function copiarSelecao(emp: string, destino: string, origem: ParametrosEscopo, atual: ParametrosEscopo, sel: SelecaoCopia) {
  const po = origem.p, pd = atual.p;
  for (const m of origem.moedas.filter(x => sel.moedas.includes(x.codigo))) await salvarMoeda(emp, destino, m);
  for (const t of po.tributos.filter(x => sel.tributos.includes(x.id))) {
    const ja = pd.tributos.find(x => x.nome.trim() === t.nome.trim());
    await salvarTributo(emp, destino, { ...t, id: ja?.id });
  }
  for (const f of po.fretes.filter(x => sel.fretes.includes(x.id))) {
    const ja = pd.fretes.find(x => x.tipo === f.tipo && x.nome.trim() === f.nome.trim());
    await salvarFrete(emp, destino, { ...f, id: ja?.id });
  }
  for (const b of po.bdis.filter(x => sel.bdis.includes(x.id))) {
    const ja = pd.bdis.find(x => x.nome.trim() === b.nome.trim());
    await salvarBdi(emp, destino, { ...b, id: ja?.id });
  }
  // taxas antes das CPUs: o insumo leva a taxa de mesmo nome do destino
  const taxasDoDestino = [...(pd.escalations ?? [])];
  for (const e of (po.escalations ?? []).filter(x => (sel.escalations ?? []).includes(x.id))) {
    const ja = taxasDoDestino.find(x => x.nome.trim() === e.nome.trim());
    const id = await gravarEscalation(emp, destino, { ...e, id: ja?.id });
    if (!ja) taxasDoDestino.push({ ...e, id });
  }
  const taxaDoDestino = (id: string | null | undefined) => {
    const o = (po.escalations ?? []).find(x => x.id === id);
    return o ? taxasDoDestino.find(x => x.nome.trim() === o.nome.trim())?.id ?? null : null;
  };
  for (const c of (po.cpus ?? []).filter(x => sel.cpus.includes(x.id))) {
    const ja = (pd.cpus ?? []).find(x => x.nome.trim() === c.nome.trim());
    await gravarCpu(emp, destino, { ...c, id: ja?.id, insumos: c.insumos.map(i => ({ ...i, id: crypto.randomUUID(), ...(i.esc === undefined ? {} : { esc: taxaDoDestino(i.esc) }) })) });
  }
}
export const excluirFrete = async (id: string) => ok(await supabase.from('fretes').delete().eq('id', id));
export const excluirTributo = async (id: string) => ok(await supabase.from('tributos').delete().eq('id', id));

// ------------------------------------------------------------------ clientes, projetos, modelos, PX
export const listarClientes = async (emp: string) =>
  ok(await supabase.from('clientes').select('id, nome').eq('empresa_id', emp).order('nome')) as Cliente[];
export const criarCliente = async (emp: string, nome: string) =>
  ok(await supabase.from('clientes').insert({ empresa_id: emp, nome: nome.trim() }));
export const excluirCliente = async (id: string) => ok(await supabase.from('clientes').delete().eq('id', id));

export const listarProjetos = async (emp: string) =>
  ok(await supabase.from('projetos').select('id, cliente_id, nome, fase, classe, data_partida').eq('empresa_id', emp).order('criado_em')) as Projeto[];
export const criarProjeto = async (emp: string, cliente_id: string, nome: string, fase = '', classe: number | null = null) =>
  ok(await supabase.from('projetos').insert({ empresa_id: emp, cliente_id, nome: nome.trim(), fase: fase.trim(), classe }));
/** Altera nome, fase, classe AACE e data de partida (dia 0 do cronograma) do projeto. */
export const atualizarProjeto = async (id: string, campos: { nome?: string; fase?: string; classe?: number | null; data_partida?: string }) =>
  ok(await supabase.from('projetos').update({ ...campos, ...(campos.nome !== undefined ? { nome: campos.nome.trim() } : {}), ...(campos.fase !== undefined ? { fase: campos.fase.trim() } : {}) }).eq('id', id));
export const excluirProjeto = async (id: string) => ok(await supabase.from('projetos').delete().eq('id', id));

export const listarModelos = async () =>
  ok(await supabase.from('modelos').select('id, empresa_id, nome, colunas').order('criado_em')) as Modelo[];
export const salvarModelo = async (emp: string, nome: string, colunas: string[]) =>
  ok(await supabase.from('modelos').insert({ empresa_id: emp, nome, colunas }));
export const excluirModelo = async (id: string) => ok(await supabase.from('modelos').delete().eq('id', id));

const CAMPOS_PX = 'id, projeto_id, codigo, nome, modelo_nome, colunas, observacoes, atualizado_em';
export const listarPxs = async (emp: string) =>
  ok(await supabase.from('pxs').select(CAMPOS_PX).eq('empresa_id', emp).order('codigo')) as Px[];
export const lerPx = async (id: string) => ok(await supabase.from('pxs').select(CAMPOS_PX).eq('id', id).single()) as Px;
/** Cria a PX com o código digitado pelo usuário (texto livre, único na empresa). */
export const criarPx = async (projeto: string, codigo: string, nome: string, modelo_nome: string, colunas: string[]) =>
  ok(await supabase.rpc('criar_px', { projeto, nome, modelo_nome, colunas, observacoes: '', codigo_manual: codigo.trim() })) as string;
export const atualizarPx = async (id: string, campos: Partial<Pick<Px, 'nome' | 'observacoes' | 'projeto_id' | 'codigo' | 'colunas'>>) =>
  ok(await supabase.from('pxs').update({ ...campos, atualizado_em: new Date().toISOString() }).eq('id', id));
export const excluirPx = async (id: string) => ok(await supabase.from('pxs').delete().eq('id', id));

type RevisaoDb = Omit<Revisao, 'parametros_congelados'> & { parametros_congelados?: unknown };
const CAMPOS_REVISAO = 'id, px_id, numero, emitida_em, total, bdis_congelados';
/** Converte a foto dos parâmetros vinda do banco (jsonb) para o formato do domínio; formato inesperado = sem foto. */
function fotoDoBanco(f: unknown): FotoParametros | null {
  if (!f || typeof f !== 'object') return null;
  const x = f as { cambio?: Record<string, number | string | null>; moedas?: Moeda[]; tributos?: TributoDb[]; fretes?: Frete[]; escalations?: EscalationDb[]; cpus?: { id: string; nome: string; unidade: string; observacao: string; insumos: InsumoDb[] }[]; datas?: { base?: string | null; gasto?: string | null; gasto_por_area?: Record<string, string> } };
  if (!x.cambio || typeof x.cambio !== 'object') return null;
  const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));
  return {
    cambio: Object.fromEntries(Object.entries(x.cambio).map(([k, v]) => [k, num(v)])),
    moedas: (x.moedas ?? []).map(m => ({ codigo: m.codigo, nome: m.nome, simbolo: m.simbolo, cambio_brl: num(m.cambio_brl), ...(cambioPorAnoDoBanco(m.cambio_por_ano) ? { cambio_por_ano: cambioPorAnoDoBanco(m.cambio_por_ano)! } : {}) })),
    tributos: (x.tributos ?? []).map(tributoDoBanco),
    fretes: (x.fretes ?? []).map(r => ({ id: r.id, tipo: r.tipo, nome: r.nome, local: r.local, criterio: r.criterio, valor: Number(r.valor), moeda: r.moeda })),
    escalations: (x.escalations ?? []).map(escalationDoBanco),
    ...(x.cpus ? { cpus: x.cpus.map(c => ({ id: c.id, nome: c.nome, unidade: c.unidade, observacao: c.observacao ?? '', insumos: [...(c.insumos ?? [])].sort((a, b) => a.ordem - b.ordem).map(insumoDoBanco) })) } : {}),
    datas: {
      base: x.datas?.base ?? null, gasto: x.datas?.gasto ?? null,
      ...(x.datas?.gasto_por_area && typeof x.datas.gasto_por_area === 'object' ? { gastoPorArea: x.datas.gasto_por_area } : {}),
    },
  };
}
export async function listarRevisoes(pxId: string): Promise<Revisao[]> {
  const consulta = (campos: string) => supabase.from('revisoes').select(campos).eq('px_id', pxId).order('numero');
  let r = await consulta(`${CAMPOS_REVISAO}, parametros_congelados`);
  // banco sem a atualização (a coluna ainda não existe): segue sem a foto; as revisões emitidas são lidas com os valores de hoje
  if (r.error && /parametros_congelados/i.test(r.error.message)) r = await consulta(CAMPOS_REVISAO);
  return (ok(r) as unknown as RevisaoDb[]).map(v => ({
    ...v, total: v.total === null ? null : Number(v.total),
    bdis_congelados: v.bdis_congelados ? v.bdis_congelados.map(bdiDoBanco) : null,
    parametros_congelados: fotoDoBanco(v.parametros_congelados),
  }));
}
/** Revisões de todas as PX da empresa (para os cartões). */
export const revisoesDaEmpresa = async (emp: string) =>
  ok(await supabase.from('revisoes').select('id, px_id, numero, emitida_em, total').eq('empresa_id', emp)) as Revisao[];
/** Emite a revisão; `gastoPorArea` (datas vindas do Cronograma) é congelado junto, e só é enviado quando houver. */
export const emitirRevisao = async (px: string, total: number, gastoPorArea?: Record<string, string>) =>
  ok(await supabase.rpc('emitir_revisao', {
    px, total_geral: Math.round(total * 100) / 100,
    ...(gastoPorArea && Object.keys(gastoPorArea).length ? { gasto_por_area: gastoPorArea } : {}),
  })) as string;

// ------------------------------------------------------------------ itens
interface ItemDb {
  id: string; posicao: number; seq: number; titulo: boolean; pq_doc: string; pq_item: string;
  area: string; subarea: string; ativo: string; descricao: string; unidade: string;
  quantidade: number | null; provisao: number | null; hh: number | null; pacote: string;
  tipo: string; natureza: string; moeda: string; preco: number | null; bdi_id: string | null;
  tributos_ligados: Record<string, boolean> | null;
  frete_nacional: string | null; frete_internacional: string | null; origem: string | null; cpu_id: string | null;
  escalation_id?: string | null; data_base?: string | null; data_gasto?: string | null;
}
export interface ItemPos extends Item { posicao: number }

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const doBanco = (r: ItemDb): ItemPos => ({
  id: r.id, posicao: r.posicao, seq: r.seq, titulo: r.titulo, pqdoc: r.pq_doc, item: r.pq_item,
  area: r.area, subarea: r.subarea, ativo: r.ativo, desc: r.descricao, un: r.unidade,
  qtd: num(r.quantidade), prov: num(r.provisao), hh: num(r.hh), pacote: r.pacote, tipo: r.tipo,
  orig: r.natureza, moeda: r.moeda, preco: num(r.preco), bdi: r.bdi_id ?? null, tribLigados: r.tributos_ligados ?? {},
  fnac: r.frete_nacional, fint: r.frete_internacional, origem: r.origem ?? '', cpu: r.cpu_id ?? null,
  esc: r.escalation_id ?? null, dbase: r.data_base ?? null, dgasto: r.data_gasto ?? null,
});
const MAPA_DB: Record<string, keyof ItemDb> = {
  seq: 'seq', titulo: 'titulo', pqdoc: 'pq_doc', item: 'pq_item', area: 'area', subarea: 'subarea', ativo: 'ativo',
  desc: 'descricao', un: 'unidade', qtd: 'quantidade', prov: 'provisao', hh: 'hh', pacote: 'pacote', tipo: 'tipo',
  orig: 'natureza', moeda: 'moeda', preco: 'preco', bdi: 'bdi_id', posicao: 'posicao', tribLigados: 'tributos_ligados',
  fnac: 'frete_nacional', fint: 'frete_internacional', origem: 'origem', cpu: 'cpu_id',
  esc: 'escalation_id', dbase: 'data_base', dgasto: 'data_gasto',
};
export function paraBanco(campos: Partial<ItemPos>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(campos)) if (MAPA_DB[k]) o[MAPA_DB[k]] = v ?? (typeof v === 'string' ? '' : null);
  for (const k of ['pq_doc', 'pq_item', 'area', 'subarea', 'ativo', 'descricao', 'unidade', 'pacote', 'tipo', 'natureza', 'moeda', 'origem'])
    if (k in o && (o[k] === null || o[k] === undefined)) o[k] = '';
  if ('tributos_ligados' in o && !o.tributos_ligados) o.tributos_ligados = {};
  for (const k of ['frete_nacional', 'frete_internacional', 'bdi_id', 'cpu_id', 'escalation_id', 'data_base', 'data_gasto']) if (k in o && !o[k]) o[k] = null;
  return o;
}

export async function listarItens(revisao: string): Promise<ItemPos[]> {
  const todos: ItemPos[] = [];
  for (let de = 0; ; de += 1000) {
    const lote = ok(await supabase.from('itens').select('*').eq('revisao_id', revisao).order('posicao').range(de, de + 999)) as ItemDb[];
    todos.push(...lote.map(doBanco));
    if (lote.length < 1000) return todos;
  }
}

export async function inserirItens(emp: string, revisao: string, itens: ItemPos[]) {
  for (let i = 0; i < itens.length; i += 500) {
    const lote = itens.slice(i, i + 500).map(it => {
      const o = { id: it.id, empresa_id: emp, revisao_id: revisao, ...paraBanco(it) } as Record<string, unknown>;
      for (const k of ['escalation_id', 'data_base', 'data_gasto']) if (!o[k]) delete o[k];   // sem escalation: não manda as colunas novas (banco sem a atualização continua funcionando)
      if (!o.cpu_id) delete o.cpu_id;   // linha sem CPU: não manda a coluna (funciona também em banco sem a atualização das CPUs)
      return o;
    });
    ok(await supabase.from('itens').insert(lote));
  }
}
export const atualizarItem = async (id: string, campos: Partial<ItemPos>) =>
  ok(await supabase.from('itens').update(paraBanco(campos)).eq('id', id));
export const excluirItem = async (id: string) => ok(await supabase.from('itens').delete().eq('id', id));
/** Exclui várias linhas de uma vez (usado pelo desfazer). */
export async function excluirItens(ids: string[]) {
  for (let i = 0; i < ids.length; i += 200) ok(await supabase.from('itens').delete().in('id', ids.slice(i, i + 200)));
}
export const excluirItensDaRevisao = async (revisao: string) => ok(await supabase.from('itens').delete().eq('revisao_id', revisao));

// ------------------------------------------------------------------ biblioteca
export const listarPastas = async (emp: string) =>
  ok(await supabase.from('pastas').select('id, nome').eq('empresa_id', emp).order('nome')) as Pasta[];
export const criarPasta = async (emp: string, nome: string) =>
  ok(await supabase.from('pastas').insert({ empresa_id: emp, nome: nome.trim() }));
export const excluirPasta = async (id: string) => ok(await supabase.from('pastas').delete().eq('id', id));

export const listarArquivos = async (emp: string) =>
  ok(await supabase.from('arquivos').select('id, pasta_id, nome, tipo, disciplina, caminho, tamanho, itens_lidos, situacao, enviado_em')
    .eq('empresa_id', emp).order('enviado_em', { ascending: false })) as Arquivo[];

export async function enviarArquivo(emp: string, pasta: string | null, file: File, info: { tipo: string; itens: number | null; situacao: string }) {
  const caminho = `${emp}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
  const up = await supabase.storage.from('biblioteca').upload(caminho, file);
  if (up.error) throw new Error(traduzErro(up.error.message));
  const { data: u } = await supabase.auth.getUser();
  ok(await supabase.from('arquivos').insert({
    empresa_id: emp, pasta_id: pasta, nome: file.name, tipo: info.tipo, caminho, tamanho: file.size,
    itens_lidos: info.itens, situacao: info.situacao, enviado_por: u.user?.id,
  }));
}
export const moverArquivo = async (id: string, pasta: string | null) =>
  ok(await supabase.from('arquivos').update({ pasta_id: pasta }).eq('id', id));
export async function excluirArquivo(a: Arquivo) {
  await supabase.storage.from('biblioteca').remove([a.caminho]);
  ok(await supabase.from('arquivos').delete().eq('id', a.id));
}
export async function baixarArquivo(a: Arquivo): Promise<ArrayBuffer> {
  const r = await supabase.storage.from('biblioteca').download(a.caminho);
  if (r.error) throw new Error(traduzErro(r.error.message));
  return r.data.arrayBuffer();
}

// ------------------------------------------------------------------ viabilidade (estudos)
export interface Estudo {
  id: string; projeto_id: string; nome: string; tipo: TipoEstudo;
  premissas: Partial<Premissas>; capex: Partial<CapexEstudo>; opex: Partial<OpexEstudo>; observacoes: string; atualizado_em: string;
}
const CAMPOS_ESTUDO = 'id, projeto_id, nome, tipo, premissas, capex, opex, observacoes, atualizado_em';
export const listarEstudos = async (emp: string) =>
  ok(await supabase.from('estudos').select(CAMPOS_ESTUDO).eq('empresa_id', emp).order('criado_em')) as Estudo[];
export const lerEstudo = async (id: string) => ok(await supabase.from('estudos').select(CAMPOS_ESTUDO).eq('id', id).single()) as Estudo;
export const criarEstudo = async (emp: string, projeto_id: string, nome: string, tipo: TipoEstudo, premissas: Premissas, capex: CapexEstudo, opex: OpexEstudo) =>
  (ok(await supabase.from('estudos').insert({ empresa_id: emp, projeto_id, nome: nome.trim(), tipo, premissas, capex, opex }).select('id').single()) as { id: string }).id;
export const atualizarEstudo = async (id: string, campos: Partial<Pick<Estudo, 'nome' | 'tipo' | 'premissas' | 'capex' | 'opex' | 'observacoes'>>) =>
  ok(await supabase.from('estudos').update({ ...campos, atualizado_em: new Date().toISOString() }).eq('id', id));
export const excluirEstudo = async (id: string) => ok(await supabase.from('estudos').delete().eq('id', id));

interface LinhaDb {
  id: string; secao: Secao; posicao: number; titulo: boolean; item: string; descricao: string; comportamento: 'fixo' | 'variavel';
  unidade: string; quantidade: number | null; preco: number | null; moeda: string; ano_inicio: number | null; ano_fim: number | null;
  reajuste: number; deducao: number; origem: string; grupo?: string; area?: string; montador?: string;
}
const linhaDoBanco = (r: LinhaDb): LinhaEstudo => ({
  id: r.id, secao: r.secao, posicao: Number(r.posicao), titulo: r.titulo, item: r.item, descricao: r.descricao,
  comportamento: r.comportamento, unidade: r.unidade, quantidade: num(r.quantidade), preco: num(r.preco), moeda: r.moeda,
  anoInicio: r.ano_inicio, anoFim: r.ano_fim, reajuste: Number(r.reajuste), deducao: Number(r.deducao), origem: r.origem,
  grupo: r.grupo ?? '', area: r.area ?? '', montador: r.montador ?? '',
});
const MAPA_LINHA: Record<string, string> = {
  secao: 'secao', posicao: 'posicao', titulo: 'titulo', item: 'item', descricao: 'descricao', comportamento: 'comportamento',
  unidade: 'unidade', quantidade: 'quantidade', preco: 'preco', moeda: 'moeda', anoInicio: 'ano_inicio', anoFim: 'ano_fim',
  reajuste: 'reajuste', deducao: 'deducao', origem: 'origem', grupo: 'grupo', area: 'area',
};
const linhaParaBanco = (c: Partial<LinhaEstudo>) => {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) if (MAPA_LINHA[k]) o[MAPA_LINHA[k]] = v;
  for (const k of ['item', 'descricao', 'unidade', 'origem', 'grupo', 'area']) if (k in o && (o[k] === null || o[k] === undefined)) o[k] = '';
  for (const k of ['reajuste', 'deducao']) if (k in o && (o[k] === null || o[k] === undefined)) o[k] = 0;
  return o;
};
export const listarLinhasEstudo = async (estudo: string) =>
  (ok(await supabase.from('estudo_linhas').select('*').eq('estudo_id', estudo).order('posicao')) as LinhaDb[]).map(linhaDoBanco);
export async function inserirLinhasEstudo(emp: string, estudo: string, linhas: LinhaEstudo[]) {
  for (let i = 0; i < linhas.length; i += 500)
    ok(await supabase.from('estudo_linhas').insert(linhas.slice(i, i + 500).map(l => ({ id: l.id, empresa_id: emp, estudo_id: estudo, ...linhaParaBanco(l) }))));
}
export const atualizarLinhaEstudo = async (id: string, c: Partial<LinhaEstudo>) =>
  ok(await supabase.from('estudo_linhas').update(linhaParaBanco(c)).eq('id', id));
export const excluirLinhasEstudo = async (ids: string[]) => ok(await supabase.from('estudo_linhas').delete().in('id', ids));

// ------------------------------------------------------------------ orçamentos de OpEx do projeto
export interface OrcamentoOpex { id: string; projeto_id: string; nome: string; montador: MontadorOpex | null }
export const listarOrcamentosOpex = async (emp: string) =>
  (ok(await supabase.from('opex_orcamentos').select('id, projeto_id, nome, montador').eq('empresa_id', emp).order('criado_em')) as
    { id: string; projeto_id: string; nome: string; montador: unknown }[]).map(o => ({ ...o, montador: normalizarMontadorOpex(o.montador) })) as OrcamentoOpex[];
/** Cria um orçamento de OpEx; com `montador`, ele nasce gerenciado pelo montador (mão de obra, frota ou energia). */
export const criarOrcamentoOpex = async (emp: string, projeto_id: string, nome: string, montador: MontadorOpex | null = null) =>
  (ok(await supabase.from('opex_orcamentos').insert({ empresa_id: emp, projeto_id, nome: nome.trim(), montador }).select('id').single()) as { id: string }).id;
export const salvarMontadorOpex = async (id: string, montador: MontadorOpex) => ok(await supabase.from('opex_orcamentos').update({ montador }).eq('id', id));
export const renomearOrcamentoOpex = async (id: string, nome: string) => ok(await supabase.from('opex_orcamentos').update({ nome: nome.trim() }).eq('id', id));
export const excluirOrcamentoOpex = async (id: string) => ok(await supabase.from('opex_orcamentos').delete().eq('id', id));
/** Linhas de um ou mais orçamentos de OpEx (todas com secao 'opex', para usar a mesma grade e o mesmo cálculo do estudo). */
export async function listarLinhasOpex(orcamentos: string[]): Promise<Record<string, LinhaEstudo[]>> {
  const por: Record<string, LinhaEstudo[]> = Object.fromEntries(orcamentos.map(o => [o, []]));
  if (!orcamentos.length) return por;
  const r = ok(await supabase.from('opex_linhas').select('*').in('orcamento_id', orcamentos).order('posicao')) as (LinhaDb & { orcamento_id: string })[];
  for (const l of r) por[l.orcamento_id]?.push(linhaDoBanco({ ...l, secao: 'opex', deducao: 0 }));
  return por;
}
const linhaOpexParaBanco = (c: Partial<LinhaEstudo>) => {
  const o = linhaParaBanco(c); delete o.secao; delete o.deducao;
  if ('montador' in c) o.montador = c.montador ?? '';
  return o;
};
export async function inserirLinhasOpex(emp: string, orcamento: string, linhas: LinhaEstudo[]) {
  for (let i = 0; i < linhas.length; i += 500)
    ok(await supabase.from('opex_linhas').insert(linhas.slice(i, i + 500).map(l => ({ id: l.id, empresa_id: emp, orcamento_id: orcamento, ...linhaOpexParaBanco(l) }))));
}
export const atualizarLinhaOpex = async (id: string, c: Partial<LinhaEstudo>) => ok(await supabase.from('opex_linhas').update(linhaOpexParaBanco(c)).eq('id', id));
export const excluirLinhasOpex = async (ids: string[]) => ok(await supabase.from('opex_linhas').delete().in('id', ids));
/** Troca as linhas geradas pelo montador (as digitadas à mão, com montador vazio, ficam como estão). */
export async function substituirLinhasDoMontador(emp: string, orcamento: string, linhas: LinhaEstudo[]) {
  ok(await supabase.from('opex_linhas').delete().eq('orcamento_id', orcamento).neq('montador', ''));
  await inserirLinhasOpex(emp, orcamento, linhas);
}

// ------------------------------------------------------------------ cronograma do projeto
interface ItemCronoDb {
  id: string; posicao: number; nivel: number; tipo: ItemCrono['tipo']; nome: string; duracao: number;
  custo_modo: ItemCrono['custoModo']; custo_valor: number | null; mapa_id: string | null; area: string; pct: number;
}
const itemCronoDoBanco = (r: ItemCronoDb): ItemCrono => ({
  id: r.id, posicao: Number(r.posicao), nivel: r.nivel, tipo: r.tipo, nome: r.nome, duracao: r.duracao, custoModo: r.custo_modo,
  custoValor: num(r.custo_valor), mapaId: r.mapa_id, area: r.area, pct: Number(r.pct),
});
const MAPA_ITEM_CRONO: Record<string, string> = {
  posicao: 'posicao', nivel: 'nivel', tipo: 'tipo', nome: 'nome', duracao: 'duracao', custoModo: 'custo_modo', custoValor: 'custo_valor',
  mapaId: 'mapa_id', area: 'area', pct: 'pct',
};
const itemCronoParaBanco = (c: Partial<ItemCrono>) => {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) if (MAPA_ITEM_CRONO[k]) o[MAPA_ITEM_CRONO[k]] = v;
  return o;
};
export async function listarCronograma(projeto: string): Promise<{ itens: ItemCrono[]; deps: DepCrono[] }> {
  const [i, d] = await Promise.all([
    supabase.from('cronograma_itens').select('*').eq('projeto_id', projeto).order('posicao'),
    supabase.from('cronograma_deps').select('id, atividade_id, predecessora_id, defasagem').eq('projeto_id', projeto),
  ]);
  return {
    itens: (ok(i) as ItemCronoDb[]).map(itemCronoDoBanco),
    deps: (ok(d) as { id: string; atividade_id: string; predecessora_id: string; defasagem: number }[])
      .map(x => ({ id: x.id, atividade: x.atividade_id, predecessora: x.predecessora_id, defasagem: x.defasagem })),
  };
}
export async function inserirItensCrono(emp: string, projeto: string, itens: ItemCrono[]) {
  for (let i = 0; i < itens.length; i += 500)
    ok(await supabase.from('cronograma_itens').insert(itens.slice(i, i + 500).map(it => ({ id: it.id, empresa_id: emp, projeto_id: projeto, ...itemCronoParaBanco(it) }))));
}
export const atualizarItemCrono = async (id: string, c: Partial<ItemCrono>) => ok(await supabase.from('cronograma_itens').update(itemCronoParaBanco(c)).eq('id', id));
export const excluirItensCrono = async (ids: string[]) => ok(await supabase.from('cronograma_itens').delete().in('id', ids));
export const inserirDepCrono = async (emp: string, projeto: string, d: DepCrono) =>
  ok(await supabase.from('cronograma_deps').insert({ id: d.id, empresa_id: emp, projeto_id: projeto, atividade_id: d.atividade, predecessora_id: d.predecessora, defasagem: d.defasagem }));
export const atualizarDepCrono = async (id: string, defasagem: number) => ok(await supabase.from('cronograma_deps').update({ defasagem }).eq('id', id));
export const excluirDepsCrono = async (ids: string[]) => ok(await supabase.from('cronograma_deps').delete().in('id', ids));

// ------------------------------------------------------------------ carteira da empresa (uma por empresa)
export interface Carteira { orcamento: OrcamentoAnual; taxaUnica: number | null; decisoes: Record<string, Decisao> }
export async function lerCarteira(emp: string): Promise<Carteira> {
  const r = ok(await supabase.from('carteiras').select('orcamento, taxa_unica, decisoes').eq('empresa_id', emp).maybeSingle()) as
    { orcamento: unknown; taxa_unica: number | null; decisoes: unknown } | null;
  return { orcamento: normalizarOrcamento(r?.orcamento), taxaUnica: num(r?.taxa_unica ?? null), decisoes: normalizarDecisoes(r?.decisoes) };
}
/** Grava só os campos informados (cria a carteira da empresa na primeira vez). */
export async function salvarCarteira(emp: string, c: Partial<Carteira>) {
  const o: Record<string, unknown> = { empresa_id: emp, atualizado_em: new Date().toISOString() };
  if (c.orcamento !== undefined) o.orcamento = Object.fromEntries(Object.entries(c.orcamento).map(([k, v]) => [String(k), v]));
  if (c.taxaUnica !== undefined) o.taxa_unica = c.taxaUnica;
  if (c.decisoes !== undefined) o.decisoes = c.decisoes;
  return ok(await supabase.from('carteiras').upsert(o, { onConflict: 'empresa_id' }));
}

// ------------------------------------------------------------------ painel da plataforma (só quem opera o sistema; o servidor barra os demais)
export interface CardEmpresa {
  id: string; nome: string; plano: string; plano_nome: string; plano_fim: string | null; criado_em: string;
  projetos: number; clientes: number; membros: number; responsavel: string | null; ultimo_acesso: string | null;
  /** preenchida = a empresa está na seção "Excluídas" (a equipe perdeu o acesso, nada foi apagado) */
  excluida_em: string | null;
  /** contrato e congelamento (migração 45; ausentes em banco sem ela) */
  ciclo?: Ciclo | null; plano_inicio?: string | null;
  congelada_em?: string | null; congelada_motivo?: string | null;
  usuarios_admin?: number | null; usuarios_padrao?: number | null; usuarios_premium?: number | null;
  admin_usado?: number; padrao_usado?: number; premium_usado?: number;
  /** pessoa física e chamados (migração 46; ausentes em banco sem ela) */
  pessoa_fisica?: boolean; chamados_abertos?: number;
  /** só na aba Vencidas (migração 56): desde quando e há quantos dias o plano terminou, o fim dos 3 meses em somente leitura (só Individual) e os avisos enviados */
  vencida_desde?: string | null; dias_vencida?: number | null; exclusao_prevista?: string | null; avisos_enviados?: number | null;
}
export interface PainelEmpresas {
  /** empresas ativas, vencidas e na seção Excluídas (os números não dependem da aba aberta) */
  total_empresas: number; total_excluidas: number; contas: number;
  /** empresas com o plano terminado que aguardam a decisão (migração 56; ausente em banco sem ela) */
  total_vencidas?: number;
  /** true = o banco ainda não recebeu a migração 56: a aba Vencidas não existe e as empresas de plano terminado seguem em Ativas */
  vencidas_indisponivel?: boolean;
  /** chamados de suporte em aberto (migração 46) */
  chamados_abertos?: number;
  /** por plano, só da seção aberta */
  por_plano: Record<string, number>;
  /** quantas empresas atendem à busca e ao filtro (o total das páginas) */
  total: number; itens: CardEmpresa[];
  /** true = o banco ainda não recebeu a migração 44: o painel funciona, mas sem a seção Excluídas */
  excluidas_indisponivel?: boolean;
}
export type SituacaoPainel = 'ativas' | 'vencidas' | 'excluidas';
export async function painelEmpresas(o: { busca?: string; plano?: string; situacao?: SituacaoPainel; limite?: number; deslocamento?: number } = {}): Promise<PainelEmpresas> {
  const situacao = o.situacao ?? 'ativas';
  const base = { busca: o.busca ?? '', filtro_plano: o.plano ?? '', limite: o.limite ?? 60, deslocamento: o.deslocamento ?? 0 };
  const r = await supabase.rpc('painel_empresas', { ...base, situacao });
  if (r.error && funcaoAusente(r.error.message, 'painel_empresas')) {
    // banco sem a migração 44: a aba Ativas usa a versão anterior da função; Excluídas ainda não existe
    if (situacao === 'excluidas') throw new Error(MSG_SEM_EXCLUIDAS);
    if (situacao === 'vencidas') throw new Error(MSG_SEM_VENCIDAS);
    return { ...painelDaVersaoAntiga(ok(await supabase.rpc('painel_empresas', base)) as PainelEmpresas), vencidas_indisponivel: true };
  }
  const painel = ok(r) as PainelEmpresas;
  // banco com a migração 44 mas sem a 56: a função antiga trata "vencidas" como Ativas. Nunca mostra essa lista como se fosse Vencidas
  // (os botões de apagar estariam na lista errada)
  if (painel.total_vencidas === undefined) {
    if (situacao === 'vencidas') throw new Error(MSG_SEM_VENCIDAS);
    return { ...painel, vencidas_indisponivel: true };
  }
  return painel;
}
/** Abre uma empresa como administrador com acesso total (só para quem opera a plataforma). */
export async function lerEmpresaDoOperador(id: string): Promise<Empresa | null> {
  const r = await supabase.from('empresas').select('id, nome').eq('id', id).maybeSingle();
  if (r.error || !r.data) return null;
  return { id: r.data.id as string, nome: r.data.nome as string, papel: 'admin', acessoTotal: true, projetos: {} };
}
/** Apaga os arquivos da biblioteca da empresa do armazenamento (SQL não apaga arquivo). Só antes de apagar a empresa de vez. */
async function apagarArquivosDaEmpresa(id: string) {
  const arquivos = await listarArquivos(id);
  for (let i = 0; i < arquivos.length; i += 100) {
    const r = await supabase.storage.from('biblioteca').remove(arquivos.slice(i, i + 100).map(a => a.caminho));
    if (r.error) throw new Error(traduzErro(r.error.message));
  }
}
/** Empresa com plano contratado: vai para a seção Excluídas. Nada é apagado e dá para restaurar; a equipe perde o acesso enquanto isso. */
export async function excluirEmpresa(id: string) {
  const r = await supabase.rpc('excluir_empresa', { emp: id, definitivo: false });
  if (r.error && funcaoAusente(r.error.message, 'excluir_empresa')) throw new Error(MSG_SEM_EXCLUIDAS);   // nunca apaga empresa paga sem a seção Excluídas
  ok(r);
}
/** Plano Grátis: apaga a empresa e tudo o que é dela, arquivos incluídos. NÃO TEM VOLTA. O servidor recusa se o plano for contratado. */
export async function apagarEmpresaGratis(id: string) {
  await apagarArquivosDaEmpresa(id);
  const r = await supabase.rpc('excluir_empresa', { emp: id, definitivo: true });
  // banco sem a migração 44: a função anterior apagava a empresa; o painel só chama esta função para o plano Grátis
  if (r.error && funcaoAusente(r.error.message, 'excluir_empresa')) { ok(await supabase.rpc('excluir_empresa_inteira', { emp: id })); return; }
  ok(r);
}
/**
 * Apaga DE VEZ uma empresa vencida (plano terminado), com tudo o que é dela. NÃO TEM VOLTA. O servidor só aceita empresa de plano já terminado
 * e só com o nome exato digitado. Ordem: lista os arquivos da biblioteca, apaga a empresa no banco (se o servidor recusar, nada se perde) e
 * só então remove os arquivos do armazenamento. As contas de acesso das pessoas não são apagadas (a resposta diz quantas ficaram sem empresa).
 */
export interface ResultadoApagarVencida { contas_sem_empresa: number; arquivos_apagados: number; arquivos_com_falha: number }
export async function apagarEmpresaVencida(id: string, nomeDigitado: string): Promise<ResultadoApagarVencida> {
  const arquivos = await listarArquivos(id);
  const r = await supabase.rpc('apagar_empresa_vencida', { emp: id, confirmacao: nomeDigitado });
  if (r.error && funcaoAusente(r.error.message, 'apagar_empresa_vencida')) throw new Error(MSG_SEM_VENCIDAS);
  if (r.error) throw new Error(traduzErro(r.error.message.replace(/^APAGAR_NEGADO:\s*/, '')));
  const feito = ok(r) as { contas_sem_empresa: number };
  let apagados = 0; let falhas = 0;
  for (let i = 0; i < arquivos.length; i += 100) {
    const lote = arquivos.slice(i, i + 100).map(a => a.caminho);
    const rm = await supabase.storage.from('biblioteca').remove(lote);
    if (rm.error) falhas += lote.length; else apagados += lote.length;
  }
  return { contas_sem_empresa: feito.contas_sem_empresa ?? 0, arquivos_apagados: apagados, arquivos_com_falha: falhas };
}
/** Tira a empresa da seção Excluídas; a equipe volta a ter o acesso que tinha. */
export async function restaurarEmpresa(id: string) {
  const r = await supabase.rpc('restaurar_empresa', { emp: id });
  if (r.error && funcaoAusente(r.error.message, 'restaurar_empresa')) throw new Error(MSG_SEM_EXCLUIDAS);
  ok(r);
}

// ---- contrato e congelamento (migração 45; só o operador, o servidor barra os demais)
export interface ContratoEmpresa {
  plano: 'individual' | 'empresa' | 'gratis' | 'ilimitado';
  ciclo: Ciclo | null;
  /** ISO ou nulo */
  inicio: string | null; fim: string | null;
  /** cotas do plano Empresa (ignoradas nos outros planos) */
  admin: number; padrao: number; premium: number;
}
const rpcContrato = async (nome: string, args: Record<string, unknown>) => {
  const r = await supabase.rpc(nome, args);
  if (r.error && funcaoAusente(r.error.message, nome)) throw new Error(MSG_SEM_CONTRATO);
  return ok(r);
};
const argsContrato = (c: ContratoEmpresa) => ({
  p_plano: c.plano, p_ciclo: c.ciclo, p_inicio: c.inicio, p_fim: c.fim, p_admin: c.admin, p_padrao: c.padrao, p_premium: c.premium,
});
/** Cria a empresa de um cliente que contratou já com o contrato; devolve o id. O administrador é convidado em seguida (convidarMembro). */
export async function criarEmpresaContratada(nome: string, c: ContratoEmpresa): Promise<string> {
  return (await rpcContrato('criar_empresa_contratada', { p_nome: nome, ...argsContrato(c) })) as string;
}
/** Altera plano, ciclo, datas e vagas de uma empresa. */
export async function definirContratoEmpresa(id: string, c: ContratoEmpresa) {
  await rpcContrato('definir_contrato_empresa', { emp: id, ...argsContrato(c) });
}
/** Congela a empresa: só consulta, sem alterar nem baixar. O motivo só o operador vê. */
export async function congelarEmpresa(id: string, motivo: string) { await rpcContrato('congelar_empresa', { emp: id, p_motivo: motivo }); }
export async function descongelarEmpresa(id: string) { await rpcContrato('descongelar_empresa', { emp: id }); }

// ---- pessoa física e chamados (migração 46)
/** Marca (ou desmarca) o contratante como pessoa física: o Excel só libera depois dos 7 dias de garantia. Só o operador. */
export async function definirPessoaFisica(id: string, pessoaFisica: boolean) {
  const r = await supabase.rpc('definir_pessoa_fisica', { emp: id, p_pf: pessoaFisica });
  if (r.error && funcaoAusente(r.error.message, 'definir_pessoa_fisica')) throw new Error(MSG_SEM_PESSOA_FISICA);
  ok(r);
}

export type SituacaoChamado = 'aberto' | 'resolvido';
export interface Chamado {
  id: string; numero: number; criado_em: string; empresa_id: string; email: string;
  assunto: string; mensagem: string; status: SituacaoChamado; resolvido_em: string | null;
}
/** Chamados da pessoa (e, para o administrador, os da empresa toda), do mais novo para o mais antigo. */
export async function listarChamados(empresaId: string): Promise<Chamado[]> {
  const r = await supabase.from('chamados').select('id, numero, criado_em, empresa_id, email, assunto, mensagem, status, resolvido_em')
    .eq('empresa_id', empresaId).order('criado_em', { ascending: false }).limit(100);
  if (r.error && tabelaAusente(r.error.message, 'chamados')) throw new Error(MSG_SEM_CHAMADOS);
  return ok(r) as Chamado[];
}
/** Abre um chamado: grava e avisa a equipe do FCapEx por e-mail (a resposta vem pelo e-mail da pessoa). Devolve o número. */
export async function abrirChamado(empresaId: string, assunto: string, mensagem: string): Promise<number> {
  const { data, error } = await supabase.functions.invoke('chamado', { body: { empresa_id: empresaId, assunto, mensagem } });
  if (error) {
    let msg = error.message;
    const resp = (error as { context?: Response }).context;
    try {
      const corpo = await resp?.json();
      if (corpo?.erro) msg = corpo.erro;
      else if (resp?.status === 404 || corpo?.code === 'NOT_FOUND') throw new Error(MSG_SEM_CHAMADOS);
    } catch (e) { if (e instanceof Error && e.message === MSG_SEM_CHAMADOS) throw e; /* sem corpo */ }
    throw new Error(traduzErro(msg));
  }
  return (data as { numero: number }).numero;
}

export interface ChamadoPainel extends Chamado { empresa_nome: string; plano: string; email_enviado: boolean }
export interface ListaChamadosPainel { abertos: number; resolvidos: number; itens: ChamadoPainel[] }
/** Painel da plataforma: todos os chamados (só o operador). */
export async function listarChamadosPainel(status: SituacaoChamado | 'todos' = 'aberto'): Promise<ListaChamadosPainel> {
  const r = await supabase.rpc('listar_chamados', { p_status: status });
  if (r.error && funcaoAusente(r.error.message, 'listar_chamados')) throw new Error(MSG_SEM_CHAMADOS);
  return ok(r) as ListaChamadosPainel;
}
export async function resolverChamado(id: string, resolvido: boolean) {
  const r = await supabase.rpc('resolver_chamado', { p_id: id, p_resolvido: resolvido });
  if (r.error && funcaoAusente(r.error.message, 'resolver_chamado')) throw new Error(MSG_SEM_CHAMADOS);
  ok(r);
}

// ---- visão geral e auditoria do operador (migração 47; só quem opera a plataforma, o servidor barra os demais)
export interface VisaoGeral {
  contas: { total: number; novas_30d: number };
  empresas: { ativas: number; vencidas?: number; excluidas: number; congeladas: number; pessoa_fisica: number; novas_30d: number; por_plano: Record<string, number> };
  vagas: { empresas: number; contratadas: number; em_uso: number } | null;
  chamados_abertos: number;
  a_vencer: { total: number; itens: { id: string; nome: string; plano: string; ciclo: string | null; plano_fim: string }[] };
  encerradas: { total: number; itens: { id: string; nome: string; plano: string; plano_fim: string; exclusao_prevista: string | null }[] };
  por_mes: { mes: string; empresas: number; contas: number }[];
}
export async function visaoGeral(): Promise<VisaoGeral> {
  const r = await supabase.rpc('painel_visao_geral');
  if (r.error && funcaoAusente(r.error.message, 'painel_visao_geral')) throw new Error(MSG_SEM_AUDITORIA);
  return ok(r) as VisaoGeral;
}
export interface ListaAuditoria { total: number; itens: RegistroAuditoria[] }
export async function listarAuditoria(o: { empresaId?: string; acao?: string; limite?: number; deslocamento?: number } = {}): Promise<ListaAuditoria> {
  const r = await supabase.rpc('listar_auditoria', { p_empresa: o.empresaId ?? null, p_acao: o.acao ?? '', limite: o.limite ?? 50, deslocamento: o.deslocamento ?? 0 });
  if (r.error && funcaoAusente(r.error.message, 'listar_auditoria')) throw new Error(MSG_SEM_AUDITORIA);
  return ok(r) as ListaAuditoria;
}
/** Registra que o operador abriu a empresa de um cliente. Nunca atrapalha a abertura: sem a migração 47 ou com erro, segue sem registrar. */
export async function registrarAcessoOperador(empresaId: string): Promise<void> {
  try { await supabase.rpc('registrar_acesso_operador', { emp: empresaId }); } catch { /* o registro não pode impedir o acesso */ }
}

// ---- cobrança pelo Mercado Pago (migração 49; só quem opera a plataforma, o servidor barra os demais)
export interface PagamentoDoPedido { mp_pagamento_id: string; status: string; valor_centavos: number; metodo: string | null; parcelas: number | null; atualizado_em: string }
export type SituacaoPedido = 'aberto' | 'pago' | 'cancelado' | 'estornado';
export interface PedidoCobranca {
  id: string; criado_em: string; expira_em: string; plano: 'individual' | 'empresa'; ciclo: Ciclo | null; meses: number;
  usuarios_admin: number | null; usuarios_padrao: number | null; usuarios_premium: number | null;
  valor_centavos: number; parcelas_max: number; renovacao: boolean; descricao: string; status: SituacaoPedido; link_pagamento: string | null;
  pago_em: string | null; aplicado_em: string | null; pendencia: string | null; expirado: boolean; pagamentos: PagamentoDoPedido[];
  /** Dados de quem recebe a nota fiscal e a nota emitida (migração 52; ausentes em um banco sem ela). */
  comprador?: CompradorGravado | null; nota?: NotaDoPedido | null;
}
export interface CompradorGravado { nome: string; documento: string; email: string; endereco: { cep: string; logradouro: string; numero: string; complemento: string | null; bairro: string; cidade: string; uf: string } }
export interface NovaCobranca {
  plano: 'individual' | 'empresa'; ciclo: Ciclo | null; admin: number; padrao: number; premium: number;
  valorCentavos: number; parcelas: number; descricao: string;
  /** true = soma ao fim do plano vigente; false = o plano conta a partir do pagamento */
  renovacao: boolean;
}
const rpcCobranca = async (nome: string, args: Record<string, unknown>) => {
  const r = await supabase.rpc(nome, args);
  if (r.error && funcaoAusente(r.error.message, nome)) throw new Error(MSG_SEM_COBRANCA);
  return ok(r);
};
export async function listarPedidos(empresaId: string): Promise<PedidoCobranca[]> {
  return (await rpcCobranca('listar_pedidos', { p_empresa: empresaId })) as PedidoCobranca[];
}
/** Cria a cobrança (ainda sem link de pagamento) e devolve o id. */
export async function criarPedido(empresaId: string, c: NovaCobranca): Promise<string> {
  return (await rpcCobranca('criar_pedido', {
    emp: empresaId, p_plano: c.plano, p_ciclo: c.ciclo, p_admin: c.plano === 'empresa' ? c.admin : null, p_padrao: c.plano === 'empresa' ? c.padrao : null,
    p_premium: c.plano === 'empresa' ? c.premium : null, p_valor_centavos: c.valorCentavos, p_parcelas: c.parcelas, p_descricao: c.descricao, p_renovacao: c.renovacao,
  })) as string;
}
export const cancelarPedido = async (id: string) => { await rpcCobranca('cancelar_pedido', { p_pedido: id }); };
export const resolverPendenciaPedido = async (id: string) => { await rpcCobranca('resolver_pendencia_pedido', { p_pedido: id }); };
// ---- cobrança pelo administrador da empresa (migração 50): contratar ou renovar pela página Plano
export interface PedidoDoCliente {
  id: string; criado_em: string; expira_em: string; plano: 'individual' | 'empresa'; ciclo: Ciclo | null; descricao: string; valor_centavos: number;
  parcelas_max: number; renovacao: boolean; status: SituacaoPedido; link_pagamento: string | null; pago_em: string | null; expirado: boolean; em_analise: boolean;
  pagamentos: { status: string; valor_centavos: number; metodo: string | null; parcelas: number | null }[];
}
export interface ContratacaoDoCliente { plano: 'individual' | 'empresa'; ciclo: Ciclo | null; padrao: number; premium: number; parcelas: number; pessoaFisica: boolean }
/** O pagamento pelo sistema está liberado para esta pessoa? Sem a migração 50, ou com a chave desligada, não (só quem opera a plataforma vê). */
export async function cobrancaDisponivel(): Promise<boolean> {
  const r = await supabase.rpc('cobranca_disponivel');
  return !r.error && r.data === true;
}
export async function listarPedidosDoCliente(empresaId: string): Promise<PedidoDoCliente[]> {
  return (await rpcCobranca('listar_pedidos_cliente', { emp: empresaId })) as PedidoDoCliente[];
}
/** Cria a cobrança; o valor é calculado no banco (o navegador não manda valor). Devolve o id. */
export async function criarPedidoDoCliente(empresaId: string, c: ContratacaoDoCliente): Promise<string> {
  return (await rpcCobranca('criar_pedido_cliente', {
    emp: empresaId, p_plano: c.plano, p_ciclo: c.plano === 'empresa' ? c.ciclo : null, p_padrao: c.plano === 'empresa' ? c.padrao : null,
    p_premium: c.plano === 'empresa' ? c.premium : null, p_parcelas: c.parcelas, p_pessoa_fisica: c.pessoaFisica ? true : null,
  })) as string;
}
export const cancelarPedidoDoCliente = async (id: string) => { await rpcCobranca('cancelar_pedido_cliente', { p_pedido: id }); };
/** Chama uma função de servidor da cobrança e devolve a resposta; traduz os erros (o servidor escreve a mensagem em "erro"). */
async function funcaoDeCobranca<T>(nome: string, corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(nome, { body: corpo });
  if (error) {
    let msg = error.message;
    const resp = (error as { context?: Response }).context;
    try {
      const c = await resp?.json();
      if (c?.erro) msg = c.erro;
      else if (resp?.status === 404 || c?.code === 'NOT_FOUND') throw new Error(MSG_SEM_COBRANCA);
    } catch (e) { if (e instanceof Error && e.message === MSG_SEM_COBRANCA) throw e; /* sem corpo */ }
    throw new Error(traduzErro(msg));
  }
  return data as T;
}
/** Pede ao servidor o link de pagamento do Mercado Pago de uma cobrança em aberto (repetir devolve o mesmo link). */
export async function gerarLinkDoPedido(pedidoId: string): Promise<string> {
  return (await funcaoDeCobranca<{ link: string }>('cobranca-link', { pedido_id: pedidoId })).link;
}
/** Devolve o valor inteiro de uma cobrança paga pelo Mercado Pago (só o operador). encerrarPlano: o plano da empresa termina na hora. */
export async function devolverPedido(pedidoId: string, encerrarPlano: boolean): Promise<{ resultado: string; plano_encerrado?: boolean }> {
  try { return await funcaoDeCobranca('cobranca-estorno', { pedido_id: pedidoId, encerrar_plano: encerrarPlano }); }
  catch (e) { throw e instanceof Error && e.message === MSG_SEM_COBRANCA ? new Error(MSG_SEM_DEVOLUCAO) : e; }
}

// ---- nota fiscal (migração 52 + função "nota-fiscal"; só o operador)
/** Grava os dados de quem recebe a nota fiscal da cobrança (o banco confere CPF/CNPJ, e-mail e endereço). */
export async function definirCompradorDoPedido(pedidoId: string, c: ReturnType<typeof compradorParaEnvio>): Promise<void> {
  const r = await supabase.rpc('definir_comprador_pedido', { p_pedido: pedidoId, p_comprador: c });
  if (r.error && funcaoAusente(r.error.message, 'definir_comprador_pedido')) throw new Error(MSG_SEM_NOTA);
  ok(r);
}
async function funcaoDeNota(corpo: Record<string, unknown>): Promise<{ resultado: string; status?: string | null }> {
  try { return await funcaoDeCobranca('nota-fiscal', corpo); }
  catch (e) { throw e instanceof Error && e.message === MSG_SEM_COBRANCA ? new Error(MSG_SEM_NOTA) : e; }
}
/** Pede ao eNotas a nota fiscal de uma cobrança paga (ou tenta de novo). A resposta da prefeitura chega depois, sozinha. */
export const emitirNotaDoPedido = (pedidoId: string) => funcaoDeNota({ pedido_id: pedidoId, acao: 'emitir' });
/** Pede o cancelamento de uma nota já autorizada. */
export const cancelarNotaDoPedido = (pedidoId: string) => funcaoDeNota({ pedido_id: pedidoId, acao: 'cancelar' });
/** Pergunta ao eNotas como está a nota (botão Atualizar): grava o número, o PDF e o XML quando a prefeitura já autorizou. */
export const consultarNotaDoPedido = (pedidoId: string) => funcaoDeNota({ pedido_id: pedidoId, acao: 'consultar' });


// ---- renovação no cartão, automática ou mensal (migrações 53 e 54 + função "assinatura"; só o operador)
/** As renovações da empresa. Nulo = o banco ainda não tem a migração 54 (a tela cai no pagamento avulso, sem renovação). */
export async function listarRenovacoes(empresaId: string): Promise<AssinaturaDoPainel[] | null> {
  const r = await supabase.rpc('listar_renovacoes', { p_empresa: empresaId });
  if (r.error && funcaoAusente(r.error.message, 'listar_renovacoes')) return null;
  return ok(r) as AssinaturaDoPainel[];
}
export interface NovaRenovacao {
  plano: 'individual' | 'empresa'; meses: 1 | 12; admin: number; padrao: number; premium: number; valorCentavos: number; pagadorEmail: string;
  comprador: ReturnType<typeof compradorParaEnvio> | null;
  inicio: string | null;   // renovação automática cujo primeiro ano é pago à parte: quando o cartão passa a ser cobrado (ISO)
}
/** Cria a renovação (ainda sem link) e devolve o id. O valor padrão do banco é o preço do plano e do período; o operador pode ajustar. */
export async function criarRenovacao(empresaId: string, a: NovaRenovacao): Promise<string> {
  const r = await supabase.rpc('criar_renovacao', {
    emp: empresaId, p_plano: a.plano, p_meses: a.meses, p_padrao: a.plano === 'empresa' ? a.padrao : null, p_premium: a.plano === 'empresa' ? a.premium : null,
    p_valor_centavos: a.valorCentavos, p_pagador_email: a.pagadorEmail, p_comprador: a.comprador, p_inicio: a.inicio, p_admin: a.plano === 'empresa' ? a.admin : null,
  });
  if (r.error && funcaoAusente(r.error.message, 'criar_renovacao')) throw new Error(MSG_SEM_ASSINATURA);
  return ok(r) as string;
}
export async function definirCompradorDaAssinatura(id: string, c: ReturnType<typeof compradorParaEnvio>): Promise<void> {
  const r = await supabase.rpc('definir_comprador_assinatura', { p_assinatura: id, p_comprador: c });
  if (r.error && funcaoAusente(r.error.message, 'definir_comprador_assinatura')) throw new Error(MSG_SEM_ASSINATURA);
  ok(r);
}
export async function resolverPendenciaDaAssinatura(id: string): Promise<void> {
  const r = await supabase.rpc('resolver_pendencia_assinatura', { p_assinatura: id });
  if (r.error && funcaoAusente(r.error.message, 'resolver_pendencia_assinatura')) throw new Error(MSG_SEM_ASSINATURA);
  ok(r);
}
async function funcaoDeAssinatura(corpo: Record<string, unknown>): Promise<{ link?: string; resultado?: string; mensagem?: string }> {
  try { return await funcaoDeCobranca('assinatura', corpo); }
  catch (e) { throw e instanceof Error && e.message === MSG_SEM_COBRANCA ? new Error(MSG_SEM_ASSINATURA) : e; }
}
/** Pede ao Mercado Pago o link em que o cliente confirma o cartão (repetir devolve o mesmo link). */
export async function gerarLinkDaAssinatura(id: string): Promise<string> {
  const r = await funcaoDeAssinatura({ assinatura_id: id, acao: 'link' });
  if (!r.link) throw new Error('O Mercado Pago não devolveu o link da assinatura.');
  return r.link;
}
/** Cancela a renovação no Mercado Pago: não há novas cobranças (o plano já pago vale até o fim do período). */
export const cancelarAssinatura = async (id: string) => { await funcaoDeAssinatura({ assinatura_id: id, acao: 'cancelar' }); };
/** Consulta o Mercado Pago na hora e registra a situação da renovação (o aviso automático dele pode não chegar). Devolve a frase pronta para mostrar. */
export async function atualizarSituacaoDaAssinatura(id: string): Promise<string> {
  try { return (await funcaoDeAssinatura({ assinatura_id: id, acao: 'atualizar' })).mensagem ?? 'Situação atualizada.'; }
  catch (e) {
    // servidor ainda na versão antiga (sem a ação "atualizar")
    if (e instanceof Error && /Ação inválida/i.test(e.message)) throw new Error('A atualização da situação ainda não está disponível no servidor.');
    throw e;
  }
}
