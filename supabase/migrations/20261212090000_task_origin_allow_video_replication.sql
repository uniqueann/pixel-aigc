-- 视频复刻任务来源放行：canvas 入口与 text_to_video 能力都接受 video-replication。
-- 生产库已临时手动应用同等修复；本迁移让新环境与迁移历史保持一致。
-- 只重建 before_suite 基线函数，上层 task_origin_valid 与既有 CHECK 继续复用同一 OID。
create or replace function aigc.task_origin_valid_before_suite(o jsonb, c text default null) returns boolean
language sql immutable set search_path='' as $$
  select o is null or (jsonb_typeof(o)='object' and
    jsonb_typeof(o->'entry')='string' and jsonb_typeof(o->'tool')='string' and case o->>'entry'
      when 'workstation' then o->>'tool'=any(array['smart-edit','relight','fusion','retouch','variation','remove','repaint','outpaint'])
        and not exists(select 1 from jsonb_object_keys(o) k where k not in ('entry','tool'))
      when 'toolbox' then o->>'tool'=any(array['bg-remove','aspect-ratio'])
        and not exists(select 1 from jsonb_object_keys(o) k where k not in ('entry','tool'))
      when 'email' then o->>'tool'='email-assist'
        and not exists(select 1 from jsonb_object_keys(o) k where k not in ('entry','tool'))
      when 'canvas' then o->>'tool'=any(array['text-to-image','variation','text-to-video','image-to-video','video-replication'])
        and jsonb_typeof(o->'projectId')='string' and jsonb_typeof(o->'sceneId')='string'
        and o->>'projectSource'=any(array['local','cloud']) and length(btrim(o->>'projectId')) between 1 and 150
        and length(btrim(o->>'sceneId')) between 1 and 150
        and not exists(select 1 from jsonb_object_keys(o) k where k not in ('entry','tool','projectId','sceneId','projectSource'))
      else false end
    and (c is null or case c
      when 'image_edit' then o->>'tool'=any(array['smart-edit','relight','fusion','retouch'])
      when 'variation' then o->>'tool'='variation' when 'text_to_image' then o->>'tool'='text-to-image'
      when 'text_to_video' then o->>'tool'=any(array['text-to-video','image-to-video','video-replication'])
      when 'email_assist' then o->>'tool'='email-assist' when 'erase' then o->>'tool'='remove'
      when 'repaint' then o->>'tool'='repaint' when 'outpaint' then o->>'tool'=any(array['outpaint','aspect-ratio'])
      when 'bg-remove' then o->>'tool'='bg-remove' else false end)) is true;
$$;
revoke all on function aigc.task_origin_valid_before_suite(jsonb,text) from public,anon,authenticated;
grant execute on function aigc.task_origin_valid_before_suite(jsonb,text) to aigc_api;
