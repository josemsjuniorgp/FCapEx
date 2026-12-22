// Monta a "preferência" do Checkout Pro (a página de pagamento do Mercado Pago) de um pedido. Puro: o Vitest testa.

export interface PedidoParaLink {
  id: string; descricao: string; valor_centavos: number; parcelas_max: number; expira_em: string;
}

export function montarPreferencia(p: PedidoParaLink, o: { urlBase: string; site: string; agora?: Date }) {
  const agora = o.agora ?? new Date();
  return {
    items: [{ id: p.id, title: p.descricao.slice(0, 120), quantity: 1, currency_id: 'BRL', unit_price: Math.round(p.valor_centavos) / 100 }],
    external_reference: p.id,
    notification_url: `${o.urlBase}/functions/v1/cobranca-webhook`,
    back_urls: { success: `${o.site}plano`, failure: `${o.site}plano`, pending: `${o.site}plano` },
    auto_return: 'approved',
    statement_descriptor: 'FCAPEX',
    // parcelas: o Mercado Pago só oferece o parcelamento ao cartão; Pix e boleto seguem à vista
    payment_methods: { installments: Math.min(Math.max(p.parcelas_max, 1), 12) },
    expires: true,
    expiration_date_from: agora.toISOString(),
    expiration_date_to: new Date(p.expira_em).toISOString(),
  };
}
