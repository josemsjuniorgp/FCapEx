import { useState } from 'react';
import { useSessao } from '../app/Sessao';
import { AjudaLink } from '../app/ui';
import { PaginaBdi } from './Bdi';
import { PaginaCpu } from './Cpu';
import { PaginaEscalation } from './Escalation';
import { Parametros } from './Parametros';

/** Padrões da empresa: o modelo (BDIs, CPUs, escalation, moedas, tributos e fretes) que cada projeto novo recebe de cópia. */
export function Padroes() {
  const { adminEdita: ehAdmin } = useSessao();
  const [aba, setAba] = useState<'bdi' | 'cpu' | 'escalation' | 'parametros'>('parametros');
  return (
    <div className="stack" style={{ maxWidth: 1180 }}>
      <div className="row"><h1>Padrões da empresa</h1><AjudaLink de="padroes" /></div>
      <p className="note" style={{ maxWidth: 820 }}>Este é o <b>modelo</b>: todo projeto novo nasce com uma cópia destes BDIs, CPUs, taxas de escalation, moedas, tributos e fretes.
        Mudar aqui <b>não altera projetos que já existem</b> — cada projeto tem os seus (abas BDI, CPU, Escalation e Parâmetros do projeto), que podem ser copiados de outro projeto.
        {!ehAdmin && ' Só o Administrador altera os padrões.'}</p>
      <nav className="estudo-abas" role="tablist" style={{ padding: 0 }}>
        <button role="tab" aria-selected={aba === 'parametros'} className={aba === 'parametros' ? 'on' : ''} onClick={() => setAba('parametros')}>Parâmetros</button>
        <button role="tab" aria-selected={aba === 'bdi'} className={aba === 'bdi' ? 'on' : ''} onClick={() => setAba('bdi')}>BDI</button>
        <button role="tab" aria-selected={aba === 'cpu'} className={aba === 'cpu' ? 'on' : ''} onClick={() => setAba('cpu')}>CPU</button>
        <button role="tab" aria-selected={aba === 'escalation'} className={aba === 'escalation' ? 'on' : ''} onClick={() => setAba('escalation')}>Escalation</button>
      </nav>
      {aba === 'parametros' ? <Parametros projetoId={null} /> : aba === 'bdi' ? <PaginaBdi projetoId={null} /> : aba === 'cpu' ? <PaginaCpu projetoId={null} /> : <PaginaEscalation projetoId={null} />}
    </div>
  );
}
