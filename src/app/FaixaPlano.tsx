import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSessao } from './Sessao';
import { Dialogo } from './ui';
import { hojeSP } from '../dominio/contrato';
import { avisoDeDownload, estadoDoPlano, TEXTO_CONGELADA, textoDaFaixa } from '../dominio/planos';

const chaveDoAviso = (empresaId: string) => `fcapex.aviso-download.${empresaId}`;

/** Faixa no alto de todas as telas: avisa 30 dias antes do fim do plano e, depois do fim, que a empresa está em somente leitura. */
export function FaixaPlano() {
  const { plano, operador, empresa } = useSessao();
  const aviso = avisoDeDownload(plano);
  const [dialogo, setDialogo] = useState(false);
  const empresaId = empresa?.id;
  const temAviso = !!aviso;

  // aviso diário: na primeira vez do dia em que a pessoa entra na empresa dentro do período de aviso (fim do plano até a exclusão dos dados)
  useEffect(() => {
    if (!empresaId || !temAviso || operador) return;
    const hoje = hojeSP();
    let visto: string | null = null;
    try { visto = localStorage.getItem(chaveDoAviso(empresaId)); } catch { /* sem armazenamento: avisa a cada entrada */ }
    if (visto === hoje) return;
    try { localStorage.setItem(chaveDoAviso(empresaId), hoje); } catch { /* idem */ }
    setDialogo(true);
  }, [empresaId, temAviso, operador]);

  if (!plano) return null;
  const aviso_dialogo = dialogo && aviso && (
    <Dialogo titulo={aviso.titulo} onFechar={() => setDialogo(false)}>
      <div className="stack" style={{ minWidth: 'min(440px, 86vw)' }}>
        <p style={{ margin: 0 }}>{aviso.texto}</p>
        <span className="note">Este aviso aparece uma vez por dia até a data de exclusão.</span>
        <div className="row"><span className="spacer" />
          <Link className="btn" to="/plano" onClick={() => setDialogo(false)}>Ver o plano</Link>
          <button className="btn primary" onClick={() => setDialogo(false)}>Entendi</button>
        </div>
      </div>
    </Dialogo>
  );
  // empresa congelada pela plataforma: vale antes de qualquer aviso de prazo
  if (plano.congelada) return <div className="banner faixa-plano encerrado" role="status"><span>{TEXTO_CONGELADA}</span></div>;
  const estado = estadoDoPlano(plano);
  // quem opera a plataforma segue editando depois do fim do plano: o aviso fala só do plano, sem prometer "somente leitura" a quem edita
  const texto = operador && estado.tipo === 'leitura' && !plano.somente_leitura
    ? 'O plano desta empresa terminou.'
    : textoDaFaixa(estado, plano);
  if (!texto) return <>{aviso_dialogo}</>;
  return (
    <>
      <div className={'banner faixa-plano' + (estado.tipo === 'leitura' ? ' encerrado' : '')} role="status">
        <span>{texto}</span> <Link to="/plano">Ver o plano</Link>
      </div>
      {aviso_dialogo}
    </>
  );
}
