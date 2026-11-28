-- ==============================================================================
-- Migration: Additive RLS Hardening for Product Q&A, Prescriptions, and Analytics
-- Date: 2026-11-28
-- ==============================================================================

drop policy if exists "Authenticated users can submit product questions" on public.product_questions;
create policy "Authenticated users can submit product questions"
  on public.product_questions for insert
  with check (author_id = public.current_profile_id()::text);

drop policy if exists "Vendors and admins can answer product questions" on public.product_questions;
drop policy if exists "Store owners and admins can answer product questions" on public.product_questions;
create policy "Store owners and admins can answer product questions"
  on public.product_questions for update
  using (
    public.has_role('moderator')
    or public.has_role('admin')
    or public.has_role('super_admin')
    or exists (
      select 1
      from public.seller_listings sl
      join public.stores s on s.id = sl.store_id
      where (sl.id::text = product_questions.product_id or sl.master_product_id::text = product_questions.product_id)
        and s.owner_id = public.current_profile_id()
    )
  );

drop policy if exists "Customers can submit prescription or grocery list uploads" on public.prescription_uploads;
create policy "Customers can submit prescription or grocery list uploads"
  on public.prescription_uploads for insert
  with check (
    customer_id = public.current_profile_id()::text
  );

drop policy if exists "Vendors and admins can view engagement analytics insights" on public.analytics;
drop policy if exists "Store owners and admins can view engagement analytics insights" on public.analytics;
create policy "Store owners and admins can view engagement analytics insights"
  on public.analytics for select
  using (
    public.has_role('admin')
    or public.has_role('super_admin')
    or exists (
      select 1
      from public.stores s
      where s.id::text = analytics.store_id
        and s.owner_id = public.current_profile_id()
    )
  );
