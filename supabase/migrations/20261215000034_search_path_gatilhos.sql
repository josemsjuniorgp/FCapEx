-- Endurecimento: fixa o search_path das funções de gatilho criadas nas migrações 32 e 33 (o advisor do Supabase aponta "search_path mutável").
-- Só altera a configuração das funções; o comportamento não muda.
alter function public.checa_escalation_do_insumo() set search_path = public;
alter function public.checa_cambio_por_ano() set search_path = public;
