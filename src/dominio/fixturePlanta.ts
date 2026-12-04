/**
 * Dados do exemplo "Planta de Britagem" usados pelos testes do manual (capítulos 15 a 21) e do curso (módulos 7 a 10):
 * OpEx dos capítulos 12 e 13, receita de R$ 20/t e estudo "Alternativa base". Só os testes importam este arquivo.
 */
import { calcularEnergia, linhasDaEnergia, type MontadorEnergia } from './energia';
import { calcularFrota, linhasDaFrota, PARAMS_FROTA_PADRAO, type MontadorFrota } from './frota';
import { calcularMaoDeObra, linhasDoMontador, PARAMS_MO_PADRAO, type MontadorMO } from './maoDeObra';
import { CAPEX_PADRAO, PREMISSAS_PADRAO, type EntradaEstudo, type LinhaEstudo } from './viabilidade';

export const CAMBIO = { BRL: 1, USD: 5.2 } as Record<string, number | null>;
export const T_ANO = 1200000;
export const LO = (o: Partial<LinhaEstudo>): LinhaEstudo => ({
  id: 'x', secao: 'opex', posicao: 1, titulo: false, item: '', descricao: '', comportamento: 'fixo', unidade: 'ano', quantidade: 1, preco: 0, moeda: 'BRL',
  anoInicio: null, anoFim: null, reajuste: 0, deducao: 0, origem: '', grupo: '', area: '', montador: '', ...o,
});
export const livre: LinhaEstudo[] = [
  LO({ descricao: 'Revestimentos do britador', comportamento: 'variavel', unidade: 'jogo', quantidade: 40, preco: 9000, moeda: 'USD', grupo: 'Peças de desgaste', area: 'Britagem e preparação' }),
  LO({ descricao: 'Materiais de manutenção', preco: 900000, grupo: 'Materiais de manutenção', area: 'Britagem e preparação' }),
  LO({ descricao: 'Contrato de manutenção', preco: 600000, grupo: 'Contratos de manutenção', area: 'Utilidades e apoio' }),
  LO({ descricao: 'Frete até o porto', comportamento: 'variavel', unidade: 't', quantidade: T_ANO, preco: 4.5, grupo: 'Frete e logística', area: 'Expedição e logística' }),
  LO({ descricao: 'SG&A', preco: 1500000, grupo: 'SG&A / overhead', area: 'Administração' }),
];
const mo: MontadorMO = {
  tipo: 'mao_de_obra', params: PARAMS_MO_PADRAO, cargos: [
    { id: '1', funcao: 'Operador de britagem', vinculo: 'proprio', area: 'Britagem e preparação', regime: 'turno', posicoes: 2, turnos: 4, salario: 4500 },
    { id: '2', funcao: 'Operador de carregadeira', vinculo: 'terceiro', area: 'Carga e transporte', regime: 'turno', posicoes: 1, turnos: 4, salario: 3800 },
    { id: '3', funcao: 'Supervisor de planta', vinculo: 'proprio', area: 'Administração', regime: 'adm', posicoes: 1, turnos: 1, salario: 12000 },
    { id: '4', funcao: 'Mecânico de manutenção', vinculo: 'proprio', area: 'Utilidades e apoio', regime: 'adm', posicoes: 2, turnos: 1, salario: 6500 },
  ],
};
const frota: MontadorFrota = {
  tipo: 'frota', params: { ...PARAMS_FROTA_PADRAO, precoDiesel: 5 }, equipamentos: [
    { id: '1', nome: 'Carregadeira 980', area: 'Carga e transporte', quantidade: 2, modo: 'compra', valor: 3102000, horasAno: 4000, dieselLh: 30, manutHora: 40 },
    { id: '2', nome: 'Empilhadeira 2,5 t', area: 'Expedição e logística', quantidade: 1, modo: 'locacao', valor: 12000, horasAno: 2000, dieselLh: 6, manutHora: 10 },
  ],
};
const energia: MontadorEnergia = {
  tipo: 'energia', params: { precoMWh: 340, horasAno: 8000, produtividade: 150 }, cargas: [
    { id: '1', nome: 'Britador de mandíbulas', area: 'Britagem e preparação', quantidade: 1, kw: 250, tipo: 'motor', fd: 0.8, horasAno: null },
    { id: '2', nome: 'Correias transportadoras', area: 'Britagem e preparação', quantidade: 3, kw: 55, tipo: 'correia', fd: 0.85, horasAno: null },
    { id: '3', nome: 'Iluminação e A/C', area: 'Utilidades e apoio', quantidade: 1, kw: 40, tipo: 'ilumina', fd: 1, horasAno: 4000 },
  ],
};
export const linhasMO = () => linhasDoMontador(calcularMaoDeObra(mo)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, preco: l.valor, montador: l.montador }));
export const linhasFrota = () => linhasDaFrota(frota, calcularFrota(frota)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, comportamento: l.comportamento, unidade: l.unidade, quantidade: l.quantidade, preco: l.preco, montador: l.montador }));
export const linhasEnergia = () => linhasDaEnergia(energia, calcularEnergia(energia)).map(l => LO({ descricao: l.descricao, grupo: l.grupo, area: l.area, comportamento: 'variavel', unidade: l.unidade, quantidade: l.quantidade, preco: l.preco, montador: l.montador }));


export const opexLinhas = () => [...livre, ...linhasMO(), ...linhasFrota(), ...linhasEnergia()];
export const receita = (preco: number) => LO({ secao: 'receita', descricao: 'Brita graduada', comportamento: 'variavel', unidade: 't', quantidade: T_ANO, preco, deducao: 0.0925 });
export const entrada = (preco: number, extra: Partial<EntradaEstudo> = {}): EntradaEstudo => ({
  tipo: 'receita', premissas: { ...PREMISSAS_PADRAO, anosObra: 2, anosOperacao: 20, anoBase: 2027, rampa: [0.7, 0.9], taxa: 0.10 },
  capexMapas: 8193162.87, capex: { ...CAPEX_PADRAO, adicional: 1500000, desembolso: [0.8233465992968843, 0.17665340070311578] },
  linhas: [...opexLinhas(), receita(preco)], cambio: CAMBIO, fracaoTransicao: 0.547945205479452, ...extra,
});

