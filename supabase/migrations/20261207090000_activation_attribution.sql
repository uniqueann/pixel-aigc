-- P2 获客到激活漏斗归因扩展：为首次上传事件可选记录已清洗的非 PII 归因元数据。
alter table aigc.user_activation_events
  add column if not exists attribution jsonb
  check (attribution is null or (jsonb_typeof(attribution) = 'object' and length(attribution::text) <= 1024));

create function aigc.record_first_upload_with_attribution(
  p_tool text,
  p_attribution jsonb default null
) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  caller uuid := nullif(current_setting('aigc.user_id', true), '')::uuid;
  s text := current_setting('aigc.scope', true);
  inserted integer;
begin
  if caller is null or s is null or s not in ('local', 'preview', 'production')
    or not exists(select 1 from aigc.members where user_id = caller and status = 'active')
    or p_tool is null or p_tool not in ('smart-edit', 'relight', 'remove', 'repaint', 'variation', 'fusion', 'outpaint', 'retouch',
      'bg-remove', 'watermark', 'aspect-ratio', 'pipeline', 'text-to-image', 'text-to-video', 'email-batch')
    or (p_attribution is not null and (jsonb_typeof(p_attribution) <> 'object' or length(p_attribution::text) > 1024)) then
    raise exception '使用事件无效';
  end if;
  if exists(select 1 from aigc.user_welcome_state where user_id = caller and scope = s and not analytics_enabled) then
    return false;
  end if;
  insert into aigc.user_activation_events(user_id, scope, event, tool, attribution)
    values(caller, s, 'first_upload', p_tool, p_attribution) on conflict do nothing;
  get diagnostics inserted = row_count;
  return inserted > 0;
end $$;

revoke all on function aigc.record_first_upload_with_attribution(text, jsonb) from public, anon, authenticated;
grant execute on function aigc.record_first_upload_with_attribution(text, jsonb) to aigc_api;
