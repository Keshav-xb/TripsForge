-- Route budget values are estimates denominated in an explicit source currency.
-- Existing catalogue values were authored in INR, so preserve their original denomination.
alter table public.travel_routes
  add column if not exists budget_currency text not null default 'INR';

alter table public.travel_routes
  drop constraint if exists travel_routes_budget_currency_check;
alter table public.travel_routes
  add constraint travel_routes_budget_currency_check
  check (budget_currency ~ '^[A-Z]{3}$');

create index if not exists travel_routes_budget_currency_idx
  on public.travel_routes (budget_currency);
