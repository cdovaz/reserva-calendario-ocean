-- ============================================================================
-- Seed Inicial de Recursos do Ocean
-- ============================================================================

insert into public.resources (id, name, type, description, capacity, active)
values
  ('sala-2', 'Sala 2', 'sala', 'Sala de reunião equipada com TV e quadro branco (4-6 pessoas)', 6, true),
  ('sala-3', 'Sala 3', 'sala', 'Sala de reunião reservada para calls e alinhamentos rápidos (4 pessoas)', 4, true),
  ('sala-4', 'Sala 4', 'sala', 'Sala ampla para reuniões de equipe e pitch deck (8 pessoas)', 8, true),
  ('mentoria-artur', 'Prof. Artur Vilas Boas', 'mentoria', 'Mentoria de Negócios, GTM, Estratégia e Cap Table (Segundas, 13:30 - 16:30)', 1, true),
  ('mentoria-gisele', 'Prof. Gisele', 'mentoria', 'Mentoria de Produto, Pesquisa e Desenvolvimento (Segundas, 13:30 - 16:30)', 1, true)
on conflict (id) do update set
  name = excluded.name,
  type = excluded.type,
  description = excluded.description,
  capacity = excluded.capacity,
  active = excluded.active;
