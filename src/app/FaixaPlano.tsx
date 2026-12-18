import { Link } from 'react-router-dom';
import { useSessao } from './Sessao';
import { estadoDoPlano, TEXTO_CONGELADA, textoDaFaixa } from '../dominio/planos';

/** Faixa no alto de todas as telas: avisa 30 dias antes do fim do plano e, depois do fim, que a empresa está em somente leitura. */
export function FaixaPlano() {
  const { plano, operador } = useSessao();
  if (!plano) return null;
  // empresa congelada pela plataforma: vale antes de qualquer aviso de prazo
  if (plano.congelada) return <div className="banner faixa-plano encerrado" role="status"><span>{TEXTO_CONGELADA}</span></div>;
  const estado = estadoDoPlano(plano);
  // quem opera a plataforma segue editando depois do fim do plano: o aviso fala só do plano, sem prometer "somente leitura" a quem edita
  const texto = operador && estado.tipo === 'leitura' && !plano.somente_leitura
    ? 'O plano desta empresa terminou.'
    : textoDaFaixa(estado, plano);
  if (!texto) return null;
  return (
    <div className={'banner faixa-plano' + (estado.tipo === 'leitura' ? ' encerrado' : '')} role="status">
      <span>{texto}</span> <Link to="/plano">Ver o plano</Link>
    </div>
  );
}
