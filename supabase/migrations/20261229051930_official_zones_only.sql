-- The first release shows official places only: members can no longer add, change or delete places.
-- Places members had added are hidden, not deleted; they still go with the member's account.
update public.smoking_zones set status = 'hidden' where created_by is not null and status = 'open';

revoke insert, update, delete on public.smoking_zones from anon, authenticated;
revoke insert (id, title, description, latitude, longitude, created_by), update (title, description, latitude, longitude)
  on public.smoking_zones from authenticated;

drop policy zones_insert on public.smoking_zones;
drop policy zones_update on public.smoking_zones;
drop policy zones_delete on public.smoking_zones;
alter policy zones_read on public.smoking_zones using (status = 'open');
