# Ocean Agenda — Sistema de Reserva de Salas e Mentorias

Aplicação web **mobile-first** em **React + Vite + TypeScript + Tailwind CSS v4** integrada ao **Supabase Free Tier (Auth + Postgres RLS)** para gestão de reservas de salas de reunião e mentorias do **Samsung Ocean**.

---

## Funcionalidades e Regras de Negócio

- **Salas de Reunião (`Sala 2`, `Sala 3`, `Sala 4`)**:
  - Disponíveis das **08:00 às 19:00** em blocos de **30 minutos**.
  - Na tela inicial, o usuário pode selecionar **1 bloco (30 min)** ou **2 blocos consecutivos (1 hora)** diretamente na lista de horários.
- **Mentorias (`Prof. Artur Vilas Boas` e `Prof. Gisele`)**:
  - Exclusivas às **segundas-feiras**, das **13:30 às 16:30**, em blocos de **30 minutos**.
  - Possibilidade de reservar **Prof. Artur**, **Prof. Gisele** ou **ambos juntos (`Mentoria Artur+Gisele`)**, com bloqueio automático de conflito para ambos.
- **Perfis e Fluxo de Aprovação**:
  - `founder` (**Founder Mode**): aprovação **automática** imediata.
  - `residente` e `mentorado`: reserva entra como **pendente (`pending`)** exigindo **justificativa / razão da reunião** (mín. 10 caracteres).
  - `admin` (**Painel Daniel**): painel exclusivo para aprovar ou recusar solicitações (com motivo obrigatório, chips rápidos e detecção automática de conflito de horário).
- **Experiência Mobile-First & Tema NT 01**:
  - Tela inicial em 3 blocos: **Cortina** (*Selecionar sua reserva* em texto puro), **Scroll horizontal de dias** separado e **Lista vertical de sessões**.
  - **Tema Claro** e **Tema Escuro** baseados na paleta **NT 01** (*Glacier Night `#0A1A3F`*, *Ice Blue `#6FA8FF`*, *Alpenglow `#FFAA8A`*), com alternância persistida no `localStorage`.
- **Autenticação Supabase**:
  - Cadastro com aviso e tratamento explícito de **confirmação de e-mail** antes do primeiro login.

---

## Estrutura do Projeto

```text
projeto-reserva-calendario/
├── src/
│   ├── components/
│   │   ├── HomeBookingSheet.tsx   # Home mobile-first (cortina + scroll de dias + sessões verticais)
│   │   ├── CalendarGrid.tsx       # Grade completa do dia (salas / mentorias)
│   │   ├── BookingModal.tsx       # Modal rápido para criar reserva pela grade
│   │   ├── AdminPanel.tsx         # Painel de aprovação do Daniel
│   │   ├── MyBookings.tsx         # Próximas reservas, histórico e cancelamento em 2 cliques
│   │   └── AuthGate.tsx           # Login e Cadastro Supabase com fluxo de confirmação de e-mail
│   ├── lib/
│   │   ├── bookingRules.ts        # Regras puras (slots, segundas, 30/60 min, conflitos)
│   │   ├── bookingRules.test.ts   # Testes unitários (Vitest)
│   │   └── supabaseClient.ts      # Cliente Supabase condicional
│   ├── services/
│   │   └── bookingRepository.ts   # Adapter dual (Supabase real ou Modo Local Demo)
│   ├── types/booking.ts           # Tipos TypeScript
│   ├── App.tsx                    # Orquestração, tema claro/escuro e navegação mobile/desktop
│   └── index.css                  # Tailwind v4 + variáveis NT 01
├── supabase/
│   ├── migrations/001_initial_schema.sql  # Tabelas, triggers de negócio/conflito e políticas RLS
│   └── seed.sql                           # Seed das Salas 2/3/4 e Prof. Artur / Prof. Gisele
├── .env.example
└── package.json
```

---

## Como Rodar Localmente

### 1. Instalar dependências e iniciar
```powershell
npm install
npm run dev
```

Para expor na rede local (ex: acesso via celular na mesma rede Wi-Fi):
```powershell
npm run dev -- --host 0.0.0.0 --port 5173
```

> **Modo Local (Demo):** Caso `.env.local` não esteja preenchido, o sistema roda automaticamente com `localStorage` e seletor de perfis (`Founder`, `Residente`, `Mentorado`, `Admin`) para demonstração.

---

## Configuração do Banco de Dados (Supabase Free Tier)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No **SQL Editor**, execute na ordem:
   - [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) — cria os tipos `user_role`, `resource_type`, `booking_status`, tabelas `profiles`, `resources`, `bookings`, triggers `enforce_booking_rules` e `handle_new_user`, além das políticas **RLS**.
   - [`supabase/seed.sql`](supabase/seed.sql) — popula `Sala 2`, `Sala 3`, `Sala 4`, `Prof. Artur Vilas Boas` e `Prof. Gisele`.
3. Copie `.env.example` para `.env.local` e preencha:
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-anon-key-aqui
   ```
4. Para promover a conta do administrador (**Daniel**) após o primeiro cadastro e confirmação de e-mail:
   ```sql
   update public.profiles set role = 'admin' where email = 'seu-email@ocean.usp.br';
   ```

---

## Testes e Build de Produção

```powershell
npm test       # Executa os testes unitários das regras de negócio (Vitest)
npm run build  # Verifica tipos TypeScript (tsc -b) e gera dist/ (Vite)
```
