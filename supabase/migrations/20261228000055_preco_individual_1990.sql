-- Plano Individual: o preço de 12 meses passa de R$ 1.490,00 para R$ 1.990,00 (o mensal continua R$ 169,90).
-- Só a função de preço sugerido muda. Cobranças, pedidos, pagamentos e contratos que já existem NÃO são alterados (cada pedido guarda o seu valor).
create or replace function public.preco_cobranca(p_plano text, p_ciclo text, p_padrao integer, p_premium integer)
returns bigint language sql immutable set search_path = public as $$
  select case p_plano
    when 'individual' then case p_ciclo when 'mensal' then 16990::bigint else 199000::bigint end
    when 'empresa' then (greatest(coalesce(p_padrao, 0), 0)::bigint * 35000 + greatest(coalesce(p_premium, 0), 0)::bigint * 65000)
                        * case p_ciclo when 'anual' then 10 else 1 end
  end;
$$;
revoke execute on function public.preco_cobranca(text, text, integer, integer) from public, anon, authenticated;
