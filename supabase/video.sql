-- À exécuter après admin.sql. Créer aussi un bucket PRIVÉ nommé "inputs" dans Storage.
alter table generations add column provider_task_id text;
insert into settings values ('video_credits_per_sec','20');
create policy "upload dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'inputs' and (storage.foldername(name))[1] = auth.uid()::text);
