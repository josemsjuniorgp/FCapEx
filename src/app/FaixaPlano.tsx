import { Link } from 'react-router-dom';
import { useSessao } from './Sessao';
import { estadoDoPlano, textoDaFaixa } from '../dominio/planos';

/** Faixa no alto de todas as telas: avisa 30 dias antes do fim do plano e, depois do fim, que a empresa está em somente leitura. */
export function FaixaPlano() {
  const { plano } = useSessao();
  if (!plano) return null;
  const estado = estadoDoPlano(plano);
  const texto = textoDaFaixa(estado, plano);
  if (!texto) return null;
  return (
    <div className={'banner faixa-plano' + (estado.tipo === 'leitura' ? ' encerrado' : '')} role="status">
      <span>{texto}</span> <Link to="/plano">Ver o plano</Link>
    </div>
  );
}
