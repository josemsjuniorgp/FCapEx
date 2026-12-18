import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSessao } from '../app/Sessao';
import { AjudaLink, AvisoPlano, Confirmar, Dialogo, useAcao, useAviso } from '../app/ui';
import { motivoSemVagaDoTipo, NOME_TIPO, temVagasPorTipo, tipoComVaga, TEXTO_CONGELADA, type TipoUsuario } from '../dominio/planos';
import { listaParaSalvar, planoTemAcessoPorProjeto, resumoDoAcesso } from '../dominio/acesso';
import {
  convidarMembro, definirAcessoEquipe, listarAcessos, listarClientes, listarMembros, listarProjetos, mudarPapel, NOME_PAPEL, removerMembro,
  type AcessoProjeto, type Cliente, type Membro, type Papel, type Projeto,
} from '../dados/api';
import { ESCOLHA_VAZIA, SeletorAcesso, type EscolhaAcesso } from './AcessoProjetos';

const PAPEIS = Object.keys(NOME_PAPEL) as Papel[];

export function Equipe() {
  const { empresa, ehAdmin, sessao, recarregarEmpresas, plano, recarregarPlano } = useSessao();
  const acao = useAcao();
  const [membros, setMembros] = useState<Membro[]>([]);
  const [email, setEmail] = useState('');
  const [papel, setPapel] = useState<Papel>('orcamentista');
  const [tipo, setTipo] = useState<TipoUsuario | null>(null);   // tipo de usuário do convite (plano Empresa com contrato por tipo); nulo = o primeiro com vaga
  const [perguntar, setPerguntar] = useState<string | null>(null);
  // acesso por projeto (planos Empresa e Sem limites)
  const porProjeto = planoTemAcessoPorProjeto(plano?.plano);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [acessos, setAcessos] = useState<AcessoProjeto[]>([]);
  const [escolha, setEscolha] = useState<EscolhaAcesso>(ESCOLHA_VAZIA);   // do convite novo
  const [gerenciando, setGerenciando] = useState<Membro | null>(null);
  const [escolhaGer, setEscolhaGer] = useState<EscolhaAcesso>(ESCOLHA_VAZIA);

  const avisar = useAviso();
  const porTipo = temVagasPorTipo(plano);
  const congelada = !!plano?.congelada;
  const tipoEscolhido: TipoUsuario = tipo ?? tipoComVaga(plano);
  const semVaga = congelada ? TEXTO_CONGELADA : motivoSemVagaDoTipo(plano, papel === 'admin' ? 'admin' : tipoEscolhido);
  const doMembro = useCallback((uid: string): EscolhaAcesso => ({
    total: false, marcados: Object.fromEntries(acessos.filter(a => a.usuario_id === uid).map(a => [a.projeto_id, a.papel])),
  }), [acessos]);
  const nProjetos = useMemo(() => {
    const n: Record<string, number> = {};
    for (const a of acessos) n[a.usuario_id] = (n[a.usuario_id] ?? 0) + 1;
    return n;
  }, [acessos]);

  async function convidar(para: string, p: Papel, comAcesso: boolean, doTipo?: TipoUsuario) {
    let r: Awaited<ReturnType<typeof convidarMembro>> | null = null;
    if (await acao(async () => {
      r = await convidarMembro(empresa!.id, para.trim(), p, doTipo);
      // quem entra num plano com acesso por projeto começa sem projetos; aqui o administrador já escolhe os dele
      if (comAcesso && porProjeto && p !== 'admin') {
        await definirAcessoEquipe(empresa!.id, r.usuario_id, escolha.total, escolha.total ? [] : listaParaSalvar(escolha.marcados));
      }
    })) {
      avisar(r!.situacao === 'convidado' ? `Convite enviado para ${para.trim()}.` : `${para.trim()} já tinha conta e entrou na equipe.`);
      setEmail(''); setEscolha(ESCOLHA_VAZIA); carregar(); recarregarPlano();
    }
  }
  const carregar = useCallback(async () => {
    if (!empresa) return;
    setMembros(await listarMembros(empresa.id));
    if (ehAdmin && porProjeto) {
      const [c, p, a] = await Promise.all([listarClientes(empresa.id), listarProjetos(empresa.id), listarAcessos(empresa.id)]);
      setClientes(c); setProjetos(p); setAcessos(a);
    }
  }, [empresa, ehAdmin, porProjeto]);
  useEffect(() => { carregar(); }, [carregar]);
  if (!empresa) return null;

  async function salvarAcesso() {
    if (!gerenciando) return;
    if (await acao(() => definirAcessoEquipe(empresa!.id, gerenciando.usuario_id, escolhaGer.total, escolhaGer.total ? [] : listaParaSalvar(escolhaGer.marcados)), 'Acesso atualizado.')) {
      setGerenciando(null); carregar();
      if (gerenciando.usuario_id === sessao?.user.id) recarregarEmpresas();
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 800 }}>
      <div className="row"><h1>Equipe · {empresa.nome}</h1><AjudaLink de="equipe" /></div>
      <p className="note">A pessoa convidada recebe um e-mail para criar a senha e já entra na empresa. Quem já tem conta entra direto, sem e-mail.</p>
      {porProjeto && <p className="note">Neste plano você escolhe <b>quais projetos</b> cada pessoa enxerga, com um papel em cada um (por exemplo, orçamentista num projeto e somente leitura em outro). Quem entra na equipe começa sem projetos até você liberar. A Biblioteca e os Padrões da empresa são compartilhados; os clientes aparecem só para quem tem acesso a algum projeto deles.</p>}
      <p className="note">Administrador: controla tudo (clientes, parâmetros, equipe e Carteira de Investimentos) e vê tudo. Orçamentista: edita projetos, Mapas, estudos e biblioteca; não tem acesso à Carteira de Investimentos. Gerência: consulta tudo, inclusive a Carteira, sem editar. Somente leitura: consulta tudo, exceto a Carteira, sem editar.</p>
      {porTipo && plano && (
        <p className="note" aria-label="Vagas do contrato">
          Vagas do contrato: <b>Administradores {plano.vagas.admin.usado}/{plano.vagas.admin.total}</b> · <b>Usuários padrão {plano.vagas.padrao.usado}/{plano.vagas.padrao.total}</b> · <b>Usuários premium {plano.vagas.premium.usado}/{plano.vagas.premium.total}</b>.
          {' '}O usuário padrão acessa um único projeto; o premium acessa quantos você liberar.
        </p>
      )}
      {ehAdmin && semVaga && !congelada && <AvisoPlano>{semVaga}</AvisoPlano>}
      {ehAdmin && (
        <div className="card row" style={{ padding: 12 }}>
          <input className="in" style={{ flex: 1 }} type="email" placeholder="e-mail da pessoa" value={email} onChange={e => setEmail(e.target.value)} />
          <select aria-label="Papel" value={papel} onChange={e => setPapel(e.target.value as Papel)}>{PAPEIS.map(p => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}</select>
          {porTipo && papel !== 'admin' && (
            <select aria-label="Tipo de usuário" value={tipoEscolhido} onChange={e => { setTipo(e.target.value as TipoUsuario); setEscolha(ESCOLHA_VAZIA); }}>
              {(['premium', 'padrao'] as const).map(t => <option key={t} value={t}>Usuário {NOME_TIPO[t].toLowerCase()}</option>)}
            </select>
          )}
          <button className="btn primary" disabled={!email.includes('@') || !!semVaga} title={semVaga ?? undefined}
            onClick={() => convidar(email, papel, true, porTipo && papel !== 'admin' ? tipoEscolhido : undefined)}>Convidar</button>
        </div>
      )}
      {ehAdmin && porProjeto && papel !== 'admin' && (
        <div className="card" style={{ padding: 12 }}>
          <b>Projetos que esta pessoa poderá acessar</b>
          <div style={{ marginTop: 8 }}><SeletorAcesso clientes={clientes} projetos={projetos} valor={escolha} onChange={setEscolha} umProjeto={porTipo && tipoEscolhido === 'padrao'} /></div>
        </div>
      )}
      <div className="card">
        <table className="t">
          <thead><tr><th>E-mail</th><th>Papel</th>{porTipo && <th>Tipo</th>}{porProjeto && <th>Projetos</th>}<th /></tr></thead>
          <tbody>
            {membros.map(m => (
              <tr key={m.usuario_id}>
                <td>{m.email}{m.usuario_id === sessao?.user.id && <span className="note"> (você)</span>}
                  {m.pendente && <> <span className="pill p-warn">convite pendente</span>
                    {ehAdmin && !congelada && <button className="linkbtn" style={{ marginLeft: 8 }} onClick={() => convidar(m.email, m.papel, false)}>Reenviar convite</button>}</>}</td>
                <td>{ehAdmin && !congelada
                  ? <select aria-label={`Papel de ${m.email}`} value={m.papel} onChange={async e => { if (await acao(() => mudarPapel(empresa.id, m.usuario_id, e.target.value as Papel), 'Papel alterado.')) { carregar(); recarregarEmpresas(); } }}>
                      {PAPEIS.map(p => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}</select>
                  : NOME_PAPEL[m.papel]}</td>
                {porTipo && <td>{m.papel === 'admin' ? 'Administrador' : m.licenca ? `Usuário ${NOME_TIPO[m.licenca].toLowerCase()}` : '—'}</td>}
                {porProjeto && <td>{resumoDoAcesso(m, nProjetos[m.usuario_id] ?? 0)}
                  {ehAdmin && !congelada && m.papel !== 'admin' && <button className="btn small" style={{ marginLeft: 8 }}
                    onClick={() => { setGerenciando(m); setEscolhaGer(m.acesso_total ? { total: true, marcados: {} } : doMembro(m.usuario_id)); }}>Gerenciar acesso</button>}</td>}
                <td>{ehAdmin && !congelada && (perguntar === m.usuario_id
                  ? <Confirmar msg={<>Remover <b>{m.email}</b> da empresa?</>} sim="Remover" onNao={() => setPerguntar(null)}
                      onSim={async () => { setPerguntar(null); if (await acao(() => removerMembro(empresa.id, m.usuario_id), 'Membro removido.')) { carregar(); recarregarPlano(); } }} />
                  : <button className="btn small danger" onClick={() => setPerguntar(m.usuario_id)}>Remover</button>)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {gerenciando && (
        <Dialogo titulo={`Acesso aos projetos · ${gerenciando.email}`} onFechar={() => setGerenciando(null)}>
          <div className="stack" style={{ minWidth: 460 }}>
            <SeletorAcesso clientes={clientes} projetos={projetos} valor={escolhaGer} onChange={setEscolhaGer} umProjeto={porTipo && gerenciando.licenca === 'padrao'} />
            <p className="note" style={{ margin: 0 }}>Tirar o acesso só esconde o projeto dessa pessoa; nada é apagado.</p>
            <div className="row"><span className="spacer" />
              <button className="btn" onClick={() => setGerenciando(null)}>Cancelar</button>
              <button className="btn primary" onClick={salvarAcesso}>Salvar acesso</button></div>
          </div>
        </Dialogo>
      )}
    </div>
  );
}
