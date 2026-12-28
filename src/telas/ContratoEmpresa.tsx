import { useState, type FormEvent } from 'react';
import { Dialogo, useAviso } from '../app/ui';
import { convidarMembro, criarEmpresaContratada, definirContratoEmpresa, definirPessoaFisica, type CardEmpresa, type ContratoEmpresa } from '../dados/api';
import {
  dataParaIso, erroDoContrato, fimSugerido, hojeSP, isoParaData, MINIMO_USUARIOS_EMPRESA, type FormContrato, type PlanoContrato,
} from '../dominio/contrato';
import type { Ciclo } from '../dominio/planos';

const NOME_PLANO: Record<PlanoContrato, string> = { gratis: 'Grátis', individual: 'Individual', empresa: 'Empresa', ilimitado: 'Sem limites' };

const paraApi = (f: FormContrato): ContratoEmpresa => {
  const comDatas = f.plano === 'individual' || f.plano === 'empresa';
  return {
    plano: f.plano,
    ciclo: f.plano === 'empresa' ? f.ciclo : null,
    inicio: comDatas ? dataParaIso(f.inicio) : null,
    fim: comDatas ? dataParaIso(f.fim, true) : null,
    admin: f.admin, padrao: f.padrao, premium: f.premium,
  };
};

/**
 * Contrato da empresa: criar a empresa de um cliente que contratou (e convidar o administrador) ou alterar o contrato de uma existente.
 * Só quem opera a plataforma chega aqui; o banco confere tudo de novo.
 */
export function ContratoDialogo({ empresa, onFechar, onFeito }: { empresa?: CardEmpresa; onFechar: () => void; onFeito: () => void }) {
  const avisar = useAviso();
  const novo = !empresa;
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [f, setF] = useState<FormContrato>(() => {
    if (!empresa) {
      const inicio = hojeSP();
      return { plano: 'empresa', ciclo: 'anual', inicio, fim: fimSugerido(inicio, 'anual'), admin: 1, padrao: 5, premium: 5 };
    }
    return {
      plano: empresa.plano as PlanoContrato, ciclo: empresa.ciclo ?? 'anual',
      inicio: isoParaData(empresa.plano_inicio), fim: isoParaData(empresa.plano_fim),
      admin: empresa.usuarios_admin ?? 1, padrao: empresa.usuarios_padrao ?? 5, premium: empresa.usuarios_premium ?? 5,
    };
  });
  const [pessoaFisica, setPessoaFisica] = useState(!!empresa?.pessoa_fisica);   // contratante pessoa física: Excel só depois dos 7 dias de garantia
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const mudar = (p: Partial<FormContrato>) => setF(x => ({ ...x, ...p }));
  const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.floor(Number(v))));
  const empresaPlano = f.plano === 'empresa';
  const comDatas = f.plano === 'individual' || empresaPlano;
  const total = f.padrao + f.premium;
  const problema = erroDoContrato(f);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const podeEnviar = !enviando && !problema && (!novo || (nome.trim().length >= 2 && emailOk));

  function trocarCiclo(ciclo: Ciclo) { mudar({ ciclo, fim: f.inicio ? fimSugerido(f.inicio, ciclo) : f.fim }); }
  function trocarInicio(inicio: string) { mudar({ inicio, fim: inicio ? fimSugerido(inicio, f.ciclo) : f.fim }); }

  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(null);
    if (problema) { setErro(problema); return; }
    setEnviando(true);
    try {
      if (!novo) {
        await definirContratoEmpresa(empresa.id, paraApi(f));
        if (pessoaFisica !== !!empresa.pessoa_fisica) await definirPessoaFisica(empresa.id, pessoaFisica);
        avisar(`Contrato de "${empresa.nome}" atualizado.`);
      } else {
        const id = await criarEmpresaContratada(nome.trim(), paraApi(f));
        let avisoPf = '';
        if (pessoaFisica || f.plano === 'individual') { try { await definirPessoaFisica(id, true); } catch (x) { avisoPf = ` Atenção: não consegui marcar pessoa física (${(x as Error).message}).`; } }
        try {
          await convidarMembro(id, email.trim(), 'admin');
          avisar(`Empresa "${nome.trim()}" criada e convite enviado para ${email.trim()}.${avisoPf}`);
        } catch (x) {
          avisar(`Empresa "${nome.trim()}" criada, mas o convite não saiu: ${(x as Error).message} Reenvie em Equipe, abrindo a empresa.`);
        }
      }
      onFeito(); onFechar();
    } catch (x) { setErro((x as Error).message); setEnviando(false); }
  }

  return (
    <Dialogo titulo={novo ? 'Nova empresa contratada' : `Contrato · ${empresa.nome}`} onFechar={onFechar}>
      <form className="stack" onSubmit={enviar} style={{ minWidth: 'min(520px, 86vw)' }}>
        {novo && (
          <>
            <label className="fld">Nome da empresa<input className="in" required minLength={2} maxLength={160} value={nome} onChange={e => setNome(e.target.value)} /></label>
            <label className="fld">E-mail do administrador
              <input className="in" type="email" required autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} />
            </label>
          </>
        )}
        <label className="fld">Plano
          <select value={f.plano} onChange={e => mudar({ plano: e.target.value as PlanoContrato })}>
            {(novo ? (['empresa', 'individual'] as const) : (['gratis', 'individual', 'empresa', 'ilimitado'] as const)).map(p => <option key={p} value={p}>{NOME_PLANO[p]}</option>)}
          </select>
        </label>
        {empresaPlano && (
          <label className="fld">Cobrança
            <select value={f.ciclo} onChange={e => trocarCiclo(e.target.value as Ciclo)}>
              <option value="anual">Anual (avisos de fim de plano em 30, 7 e 1 dia)</option>
              <option value="mensal">Mensal (avisos de fim de plano em 7 e 1 dia)</option>
            </select>
          </label>
        )}
        {comDatas && (
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <label className="fld" style={{ flex: '1 1 180px' }}>Início do plano<input className="in" type="date" value={f.inicio} onChange={e => trocarInicio(e.target.value)} /></label>
            <label className="fld" style={{ flex: '1 1 180px' }}>Fim do plano<input className="in" type="date" value={f.fim} onChange={e => mudar({ fim: e.target.value })} /></label>
          </div>
        )}
        {empresaPlano && (
          <fieldset className="stack" style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 10, gap: 8 }}>
            <legend>Vagas do contrato</legend>
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <label className="fld" style={{ flex: '1 1 120px' }}>Administradores
                <input className="in" type="number" min={1} max={50} inputMode="numeric" value={f.admin} onChange={e => mudar({ admin: num(e.target.value) })} /></label>
              <label className="fld" style={{ flex: '1 1 120px' }}>Usuários padrão
                <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={f.padrao} onChange={e => mudar({ padrao: num(e.target.value) })} /></label>
              <label className="fld" style={{ flex: '1 1 120px' }}>Usuários premium
                <input className="in" type="number" min={0} max={5000} inputMode="numeric" value={f.premium} onChange={e => mudar({ premium: num(e.target.value) })} /></label>
            </div>
            <span className="note">Padrão + premium: <b>{total}</b> (mínimo {MINIMO_USUARIOS_EMPRESA}). O usuário padrão acessa um único projeto; o premium acessa quantos o administrador liberar.</span>
          </fieldset>
        )}
        {comDatas && (
          <label className="row" style={{ gap: 8 }}>
            <input type="checkbox" checked={pessoaFisica || (novo && f.plano === 'individual')} disabled={novo && f.plano === 'individual'} onChange={e => setPessoaFisica(e.target.checked)} />
            <span>Contratante é pessoa física <span className="note">{novo && f.plano === 'individual' ? '(o plano Individual é só para pessoa física; o Excel só é liberado 7 dias depois do início do plano)' : '(o Excel só é liberado 7 dias depois do início do plano, a garantia do consumidor)'}</span></span>
          </label>
        )}
        {problema && <div className="banner" role="alert">{problema}</div>}
        {erro && !problema && <div className="banner" role="alert">{erro}</div>}
        <div className="row">
          <span className="spacer" />
          <button type="button" className="btn" onClick={onFechar}>Cancelar</button>
          <button className="btn primary" disabled={!podeEnviar}>{enviando ? 'Salvando…' : novo ? 'Criar empresa e convidar' : 'Salvar contrato'}</button>
        </div>
      </form>
    </Dialogo>
  );
}
