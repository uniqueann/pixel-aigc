import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import sharp from 'sharp'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { KLING_4_0_FLASH_REPLICATION_PROFILE, KLING_4_5_PREVIEW_VIDEO_MODEL, MINIMAX_H3_VIDEO_MODEL, HAPPY_WAN_VIDEO_MODEL, HAPPY_WAN_REPLICATION_PROFILE, SEEDANCE_VIDEO_MODEL } from '../../shared/video-models.js'
import type { Transaction } from '../db.js'

const mocks = vi.hoisted(() => ({ identity: vi.fn(), database: vi.fn(), remove: vi.fn(), head: vi.fn(), signRead: vi.fn() }))
vi.mock('../db.js', () => ({ withIdentity: mocks.identity, database: mocks.database, runtimeScope: () => process.env.AIGC_RUNTIME_SCOPE ?? 'production' }))
vi.mock('../storage.js', async original => ({ ...await original<typeof import('../storage.js')>(), deleteObject: mocks.remove, headObject: mocks.head, signRead: mocks.signRead }))
import { createSqlStore } from '../image-jobs/repository.js'
import { createSqlBilling } from '../image-jobs/billing.js'
import { defaultVideoJobRuntime, createVideoTaskSchema, createVideoJobInStore, applyVideoSubmission, submitVideoTask } from './service.js'
import { maintainVideoJobs, recordVideoCallback } from './maintenance.js'
import { callbackToken } from '../video-providers/seedance/config.js'
import { signOwnedObjectRead, loadOwnedObject } from '../objects.js'
import { videoReplicationPricing } from './replication-pricing.js'

const users = ['00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000022']
let db: PGlite
interface Fragment { query: string; values: unknown[]; then: (resolve: (rows: unknown[]) => unknown, reject: (error: unknown) => unknown) => Promise<unknown> }
type Query = (query: string, values: never[]) => Promise<{ rows: unknown[] }>

// 测试桥接支持 postgres.js 的嵌套 SQL 片段，真正执行迁移、RLS 和账本函数。
function tag(query: Query): Transaction {
  const sql = (parts: TemplateStringsArray, ...values: unknown[]) => {
    let text = parts[0]
    const bound: unknown[] = []
    values.forEach((value, index) => {
      if (value && typeof value === 'object' && 'query' in value && 'values' in value) {
        const fragment = value as Fragment
        text += fragment.query.replace(/\$(\d+)/g, (_, number) => `$${Number(number) + bound.length}`)
        bound.push(...fragment.values)
      } else { bound.push(value); text += `$${bound.length}` }
      text += parts[index + 1]
    })
    return { query: text, values: bound, then: (resolve, reject) => query(text, bound as never[]).then(result => result.rows).then(resolve, reject) } satisfies Fragment
  }
  return Object.assign(sql, { json: (value: unknown) => JSON.stringify(value) }) as unknown as Transaction
}
async function identity<T>(id: string, scope: string, action: (sql: Transaction) => Promise<T>) {
  return db.transaction(async tx => {
    await tx.exec('set local role aigc_api')
    await tx.query("select set_config('aigc.user_id',$1,true),set_config('aigc.email','',true),set_config('aigc.scope',$2,true)", [id, scope])
    return action(tag((text, values) => tx.query(text, values)))
  })
}
function runtime() {
  return { ...defaultVideoJobRuntime(), log: vi.fn(), writeVideo: vi.fn(async () => {}),
    videoProvider: { id: 'seedance' as const, submit: vi.fn(async () => ({ providerTaskId: 'cgt-test' })),
      getStatus: vi.fn(async () => ({ state: 'succeeded' as const, model: SEEDANCE_VIDEO_MODEL.model, videoUrl: 'https://a.volces.com/v.mp4' })),
      fetchResult: vi.fn(async () => readFileSync('public/mock/text-to-video-5s.mp4')) },
    callbackUrl: () => 'https://example.test/callback',
    signRead: vi.fn(async (key: string, ttl = 900) => ({ url: `https://r2.test/${key}`, expiresAt: Date.now() + ttl * 1000 })),
  }
}
async function create(id = users[0], scope = 'production', requestId = randomUUID()) {
  vi.stubEnv('AIGC_RUNTIME_SCOPE', scope)
  const rt = runtime()
  const request = createVideoTaskSchema.parse({ capability: 'text_to_video', requestId, priceVersion: SEEDANCE_VIDEO_MODEL.pricing.version,
    params: { mode: 'text_to_video', prompt: '雨夜城市', count: 1, size: { width: 1280, height: 720 }, ratio: '16:9', resolution: '720p', durationSeconds: 5 } })
  return identity(id, scope, async sql => createVideoJobInStore(createSqlStore(sql, id, 'video'), { id }, request, { ...rt, billing: createSqlBilling(sql) }))
}
async function callback(jobId: string, id = 'cgt-test') {
  return recordVideoCallback(new URLSearchParams({ jobId, scope: 'production', token: callbackToken(jobId, 'production') }), { id, status: 'succeeded' })
}
function enableFalVideo() {
  for (const key of ['FAL_KEY', 'AIGC_DATABASE_URL', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'VIDEO_CRON_SECRET']) {
    vi.stubEnv(key, 'local-test')
  }
  vi.stubEnv('FAL_QUEUE_BASE_URL', 'https://queue.fal.run')
  vi.stubEnv('VIDEO_GENERATION_ENABLED', 'true')
  vi.stubEnv('FAL_VIDEO_ENABLED', 'true')
}
async function createHappy() {
  enableFalVideo()
  const providerTaskId = 'req_12345678'
  const operation = { endpointId: 'alibaba/happy-wan/text-to-video', modelId: HAPPY_WAN_VIDEO_MODEL.model,
    statusUrl: `https://queue.fal.run/alibaba/happy-wan/requests/${providerTaskId}/status`,
    responseUrl: `https://queue.fal.run/alibaba/happy-wan/requests/${providerTaskId}` }
  const videoUrl = 'https://fal.media/v.mp4'
  const rt = { ...runtime(), fetch: vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ request_id: providerTaskId, status_url: operation.statusUrl, response_url: operation.responseUrl }))
    .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
    .mockResolvedValueOnce(Response.json({ video: { url: videoUrl } },
      { headers: { 'x-fal-billable-units': '5', 'x-fal-request-id': providerTaskId } }))
    .mockResolvedValueOnce(new Response(new Uint8Array(readFileSync('public/mock/text-to-video-5s.mp4')))),
    probe: () => ({ width: 1920, height: 1080, durationSeconds: 5, sizeBytes: 6319, hasAudio: false, videoCodec: 'avc1.42', audioCodec: undefined }),
  }
  const request = { capability: 'text_to_video', requestId: randomUUID(),
    modelProfileId: HAPPY_WAN_VIDEO_MODEL.id, priceVersion: HAPPY_WAN_VIDEO_MODEL.pricing.version,
    params: { mode: 'text_to_video', prompt: '雨夜城市', count: 1, size: { width: 1280, height: 720 },
      ratio: '16:9', resolution: '1080p', durationSeconds: 5 } }
  const user = { id: users[0], email: 'happy-wan@example.test', providers: ['email'], avatarUrl: null, suggestedName: '' }
  const first = await submitVideoTask(user, request, rt)
  expect(first).toMatchObject({ modelProfileId: 'happy-wan', phase: 'queued' })
  expect((await submitVideoTask(user, request, rt)).id).toBe(first.id)
  expect(rt.fetch).toHaveBeenCalledTimes(1)
  return { rt, jobId: first.id, operation, providerTaskId, videoUrl }
}
async function createKling(resolution: '480p' | '1080p' = '480p') {
  enableFalVideo()
  vi.stubEnv('FAL_KLING_VIDEO_ENABLED', 'true')
  const providerTaskId = 'req_kling_12345678'
  const operation = {
    endpointId: 'kling/v4.5-preview/text-to-video',
    modelId: KLING_4_5_PREVIEW_VIDEO_MODEL.model,
    statusUrl: `https://queue.fal.run/kling/v4.5-preview/requests/${providerTaskId}/status`,
    responseUrl: `https://queue.fal.run/kling/v4.5-preview/requests/${providerTaskId}`,
  }
  const videoUrl = 'https://v3b.fal.media/files/kling.mp4'
  const rt = {
    ...runtime(),
    fetch: vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ request_id: providerTaskId, status_url: operation.statusUrl, response_url: operation.responseUrl }))
      .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ video: { url: videoUrl }, draft_id: 'draft_1' },
        { headers: { 'x-fal-billable-units': '5', 'x-fal-request-id': providerTaskId } }))
      .mockResolvedValueOnce(new Response(new Uint8Array(readFileSync('public/mock/text-to-video-5s.mp4')))),
    probe: () => ({
      width: resolution === '480p' ? 480 : 1888,
      height: resolution === '480p' ? 848 : 1072,
      durationSeconds: 5.042,
      sizeBytes: 6319,
      hasAudio: true,
      videoCodec: 'avc1.4d601e',
      audioCodec: 'mp4a.40.2',
    }),
  }
  const request = {
    capability: 'text_to_video',
    requestId: randomUUID(),
    modelProfileId: KLING_4_5_PREVIEW_VIDEO_MODEL.id,
    priceVersion: KLING_4_5_PREVIEW_VIDEO_MODEL.pricing.version,
    params: {
      mode: 'text_to_video',
      prompt: '霓虹雨夜城市',
      count: 1,
      size: { width: 720, height: 1280 },
      ratio: resolution === '480p' ? '9:16' : '16:9',
      resolution,
      durationSeconds: 5,
    },
  }
  const user = { id: users[0], email: 'kling@example.test', providers: ['email'], avatarUrl: null, suggestedName: '' }
  const first = await submitVideoTask(user, request, rt)
  expect(first).toMatchObject({ modelProfileId: 'kling-4-5-preview', phase: 'queued' })
  return { rt, jobId: first.id, operation, providerTaskId, videoUrl, request, user }
}
beforeAll(async () => {
  db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
    insert into auth.users values('${users[0]}'),('${users[1]}');`)
  for (const name of ['20260908094310_aigc_foundation.sql', '20260923015953_aigc_accounts.sql', '20260923020155_aigc_project_compat.sql',
    '20260923102829_aigc_email_byok.sql', '20260928120000_aigc_image_jobs.sql', '20260929100000_aigc_credits_and_sync_limits.sql',
    '20260929233436_aigc_credit_adjust.sql', '20261003080118_aigc_seedance_video_jobs.sql']) {
    await db.exec(readFileSync(`supabase/migrations/${name}`, 'utf8'))
  }
  await db.exec('alter table aigc.image_jobs add column origin jsonb')
  for (const id of users) await db.query('insert into aigc.members(user_id) values($1)', [id])
  mocks.identity.mockImplementation((id, _email, action) => identity(id, process.env.AIGC_RUNTIME_SCOPE ?? 'production', action))
  mocks.database.mockReturnValue({ begin: (action: (sql: Transaction) => Promise<unknown>) => db.transaction(tx => action(tag((text, values) => tx.query(text, values)))) })
}, 30000)
beforeEach(async () => {
  vi.stubEnv('AIGC_RUNTIME_SCOPE', 'production')
  vi.stubEnv('SEEDANCE_CALLBACK_SECRET', '测试回调签名密钥')
  mocks.remove.mockReset().mockResolvedValue(undefined)
  mocks.head.mockReset()
  mocks.signRead.mockReset()
  await db.exec('truncate aigc.image_jobs,aigc.credit_ledger,aigc.credit_accounts cascade')
  for (const id of users) for (const scope of ['production', 'preview'])
    await db.query('insert into aigc.credit_accounts(user_id,scope,balance) values($1,$2,1000)', [id, scope])
})
afterEach(() => vi.unstubAllEnvs())
afterAll(async () => { await db.close() })

describe('视频数据库状态机与隔离', () => {
  it('H3 首帧尺寸与 operation 经数据库往返，关闭生成后仍结算一次且账户与环境隔离', async () => {
    await db.query('update aigc.credit_accounts set balance=160 where user_id=$1 and scope=$2', [users[0], 'production'])
    const rt = runtime(), requestId = randomUUID()
    const request = createVideoTaskSchema.parse({ capability: 'text_to_video', requestId, modelProfileId: 'minimax-h3', priceVersion: MINIMAX_H3_VIDEO_MODEL.pricing.version,
      params: { mode: 'image_to_video', prompt: '商品展示', sourceImageKey: `temporary/task-inputs/${users[0]}/source`, count: 1, size: { width: 800, height: 1000 }, ratio: 'adaptive', resolution: '2k', durationSeconds: 10 } })
    const createH3 = () => identity(users[0], 'production', sql => createVideoJobInStore(createSqlStore(sql, users[0], 'video'), { id: users[0] }, request, { ...rt, billing: createSqlBilling(sql) }, { url: 'https://r2.test/input.png', width: 800, height: 1000 }))
    const first = await createH3()
    expect((await createH3()).bundle.job.id).toBe(first.bundle.job.id)
    await identity(users[0], 'production', async sql => {
      const store = createSqlStore(sql, users[0], 'video')
      await applyVideoSubmission(store, first.bundle.job.id, rt, 'job_h3', undefined, { reference: { gatewayJobId: 'job_h3' } })
      expect((await store.findById(first.bundle.job.id))?.provider_params.operation).toEqual({ reference: { gatewayJobId: 'job_h3' } })
      expect((await store.findById(first.bundle.job.id))?.provider_params.sourceDimensions).toEqual({ width: 800, height: 1000 })
      expect(await createSqlBilling(sql).reserve({ userId: users[0], jobId: randomUUID(), amount: 1, meta: {} })).toMatchObject({ ok: false, code: 'INSUFFICIENT_CREDITS' })
    })
    expect(await identity(users[1], 'production', sql => createSqlStore(sql, users[1], 'video').findById(first.bundle.job.id))).toBeUndefined()
    expect(await identity(users[0], 'preview', sql => createSqlStore(sql, users[0], 'video').findById(first.bundle.job.id))).toBeUndefined()
    vi.stubEnv('VIDEO_GENERATION_ENABLED', 'false')
    const getStatus = vi.fn(async () => ({ state: 'succeeded' as const, model: 'minimax/minimax-h3', videoUrl: 'https://cdn.hailuoai.com/a.mp4' }))
    const h3Runtime = { ...rt, videoProvider: { ...rt.videoProvider, id: 'ai-gateway' as const, getStatus },
      probe: () => ({ width: 2048, height: 2560, durationSeconds: 10, sizeBytes: 6319, hasAudio: true, videoCodec: 'avc1.42', audioCodec: 'mp4a.40.2' }) }
    await maintainVideoJobs(first.bundle.job.id, h3Runtime)
    await maintainVideoJobs(first.bundle.job.id, h3Runtime)
    expect(getStatus).toHaveBeenCalledTimes(1)
    expect(getStatus).toHaveBeenCalledWith('job_h3', expect.any(Object), { reference: { gatewayJobId: 'job_h3' } })
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [first.bundle.job.id])).rows)
      .toEqual([{ kind: 'reserve', delta: -160 }, { kind: 'settle', delta: 0 }])
  })
  it('同一请求只预扣一次，两个账号和两个环境分别保存任务与余额', async () => {
    const request = randomUUID()
    const a = await create(users[0], 'production', request)
    const repeated = await create(users[0], 'production', request)
    const b = await create(users[1], 'production', request)
    const preview = await create(users[0], 'preview', request)
    expect(repeated.created).toBe(false)
    expect(new Set([a.bundle.job.id, b.bundle.job.id, preview.bundle.job.id]).size).toBe(3)
    const rows = await db.query('select scope,user_id,balance from aigc.credit_accounts where balance<>1000')
    expect(rows.rows).toHaveLength(3)
    expect(rows.rows.every(row => (row as { balance: number }).balance === 950)).toBe(true)
    vi.stubEnv('AIGC_RUNTIME_SCOPE', 'production')
    expect(await identity(users[1], 'production', sql => createSqlStore(sql, users[1], 'video').findById(a.bundle.job.id))).toBeUndefined()
    const ledger = await db.query('select kind,delta from aigc.credit_ledger where job_id=$1', [a.bundle.job.id])
    expect(ledger.rows).toEqual([{ kind: 'reserve', delta: -50 }])
  })
  it('任务创建失败时事务回滚积分，独立视频额度不占图片额度', async () => {
    await expect(identity(users[0], 'production', async sql => {
      await createSqlBilling(sql).reserve({ userId: users[0], jobId: randomUUID(), amount: 50, meta: {} })
      throw new Error('模拟写入失败')
    })).rejects.toThrow('模拟写入失败')
    await create()
    await identity(users[0], 'production', async sql => {
      expect(await createSqlStore(sql, users[0]).hourlyCount()).toBe(0)
      expect(await createSqlStore(sql, users[0]).globalActiveCount()).toBe(0)
      expect(await createSqlStore(sql, users[0], 'video').globalActiveCount()).toBe(1)
    })
    await expect(create()).rejects.toMatchObject({ code: 'USER_CONCURRENCY' })
  })
  it('重复回调只提示待核实状态，后台转存后共用账本结算一次', async () => {
    const { bundle } = await create(), rt = runtime()
    await callback(bundle.job.id)
    await callback(bundle.job.id)
    expect((await db.query('select status from aigc.image_jobs where id=$1', [bundle.job.id])).rows).toEqual([{ status: 'queued' }])
    await maintainVideoJobs(bundle.job.id, rt)
    await callback(bundle.job.id)
    await maintainVideoJobs(bundle.job.id, rt)
    const job = await db.query('select status,billing_state,credits_charged,expires_at,completed_at from aigc.image_jobs where id=$1', [bundle.job.id])
    expect(job.rows[0]).toMatchObject({ status: 'succeeded', billing_state: 'settled', credits_charged: 50 })
    expect(rt.writeVideo).toHaveBeenCalledTimes(1)
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [bundle.job.id])).rows)
      .toEqual([{ kind: 'reserve', delta: -50 }, { kind: 'settle', delta: 0 }])
  })
  it('无浏览器轮询也会超时退款，截止后收到回调的结果免费补回', async () => {
    const { bundle } = await create(), rt = runtime()
    await db.query("update aigc.image_jobs set deadline_at=now()-interval '1 minute' where id=$1", [bundle.job.id])
    await maintainVideoJobs(bundle.job.id, rt)
    expect((await db.query('select status,billing_state from aigc.image_jobs where id=$1', [bundle.job.id])).rows)
      .toEqual([{ status: 'expired', billing_state: 'released' }])
    await callback(bundle.job.id)
    await maintainVideoJobs(bundle.job.id, rt)
    expect((await db.query('select status,billing_state,credits_charged from aigc.image_jobs where id=$1', [bundle.job.id])).rows)
      .toEqual([{ status: 'succeeded', billing_state: 'released', credits_charged: 0 }])
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [bundle.job.id])).rows)
      .toEqual([{ kind: 'reserve', delta: -50 }, { kind: 'refund', delta: 50 }])
  })
  it('租约全环境同时最多两份，抢占后不能重复领取，过期租约可以恢复', async () => {
    const a = await create(users[0]), b = await create(users[1])
    await callback(a.bundle.job.id); await callback(b.bundle.job.id)
    const first = await identity('', 'production', sql => sql`select * from aigc.claim_due_video_jobs('production')`)
    expect(first).toHaveLength(2)
    const second = await identity('', 'production', sql => sql`select * from aigc.claim_due_video_jobs('production')`)
    expect(second).toHaveLength(0)
    await db.exec("update aigc.image_jobs set lease_until=now()-interval '1 second'")
    expect(await identity('', 'production', sql => sql`select * from aigc.claim_due_video_jobs('production')`)).toHaveLength(2)
    await expect(identity(users[0], 'production', sql => sql`select * from aigc.claim_due_video_jobs('production')`)).rejects.toThrow('视频后台环境无效')
    await expect(identity('', 'preview', sql => sql`select * from aigc.claim_due_video_jobs('production')`)).rejects.toThrow('视频后台环境无效')
  })
  it('错误签名、错误环境和不匹配的上游任务标识均被拒绝', async () => {
    const { bundle } = await create()
    await expect(recordVideoCallback(new URLSearchParams({ jobId: bundle.job.id, scope: 'production', token: 'bad' }), { id: 'cgt-test' }))
      .rejects.toMatchObject({ status: 401 })
    await identity(users[0], 'production', sql => applyVideoSubmission(createSqlStore(sql, users[0], 'video'), bundle.job.id, runtime(), 'cgt-test'))
    await expect(callback(bundle.job.id, 'cgt-other')).rejects.toMatchObject({ status: 409 })
    vi.stubEnv('AIGC_RUNTIME_SCOPE', 'preview')
    await expect(callback(bundle.job.id)).rejects.toMatchObject({ status: 401 })
  })
  it('过期视频先删除 R2，再删除任务；存储删除失败时保留可重试记录', async () => {
    const { bundle } = await create(), rt = runtime()
    await callback(bundle.job.id); await maintainVideoJobs(bundle.job.id, rt)
    await db.query("update aigc.image_jobs set expires_at=now()-interval '1 second' where id=$1", [bundle.job.id])
    mocks.remove.mockRejectedValueOnce(new Error('模拟存储不可用'))
    await maintainVideoJobs(bundle.job.id, rt)
    expect((await db.query('select id from aigc.image_jobs where id=$1', [bundle.job.id])).rows).toHaveLength(1)
    await db.exec("update aigc.image_jobs set lease_until=now()-interval '1 second'")
    await maintainVideoJobs(bundle.job.id, rt)
    expect((await db.query('select id from aigc.image_jobs where id=$1', [bundle.job.id])).rows).toHaveLength(0)
    expect(mocks.remove).toHaveBeenCalledWith(`generated/${users[0]}/video/${bundle.job.id}/0.mp4`, expect.any(AbortSignal))
  })
  it('视频和封面不走字节代理，到期、跨账号或跨环境均无法签名', async () => {
    const { bundle } = await create(), rt = runtime()
    await callback(bundle.job.id); await maintainVideoJobs(bundle.job.id, rt)
    const key = `generated/${users[0]}/video/${bundle.job.id}/0.mp4`
    const owner = { id: users[0], email: '', suggestedName: '', avatarUrl: null, providers: [] }
    await expect(loadOwnedObject(owner, key)).rejects.toMatchObject({ code: 'VIDEO_DIRECT_READ_REQUIRED' })
    await expect(loadOwnedObject(owner, key.replace('0.mp4', 'poster.jpg'))).rejects.toMatchObject({ code: 'VIDEO_DIRECT_READ_REQUIRED' })
    await expect(signOwnedObjectRead({ ...owner, id: users[1] }, key)).rejects.toMatchObject({ code: 'INVALID_SOURCE' })
    vi.stubEnv('AIGC_RUNTIME_SCOPE', 'preview')
    await expect(signOwnedObjectRead(owner, key)).rejects.toMatchObject({ code: 'VIDEO_EXPIRED' })
    vi.stubEnv('AIGC_RUNTIME_SCOPE', 'production')
    await db.query("update aigc.image_jobs set expires_at=now()-interval '1 second' where id=$1", [bundle.job.id])
    await expect(signOwnedObjectRead(owner, key)).rejects.toMatchObject({ code: 'VIDEO_EXPIRED' })
    await identity('', 'production', sql => sql`select aigc.purge_expired_image_jobs()`)
    expect((await db.query('select id from aigc.image_jobs where id=$1', [bundle.job.id])).rows).toHaveLength(1)
  })
  it('HappyWan operation 经数据库往返，维护轮询只走 fal 并结算一次', async () => {
    const { rt, jobId, operation, providerTaskId, videoUrl } = await createHappy()
    vi.stubEnv('FAL_VIDEO_ENABLED', 'false')
    await maintainVideoJobs(jobId, rt)
    await maintainVideoJobs(jobId, rt)
    expect(rt.videoProvider.getStatus).not.toHaveBeenCalled()
    expect(rt.fetch.mock.calls.map(([url]) => url)).toEqual([
      `https://queue.fal.run/${operation.endpointId}`, operation.statusUrl, operation.responseUrl, videoUrl,
    ])
    expect(rt.writeVideo).toHaveBeenCalledExactlyOnceWith(
      `generated/${users[0]}/video/${jobId}/0.mp4`, expect.any(Buffer), 'video/mp4', expect.any(AbortSignal),
    )
    const rows = await db.query('select provider,status,billing_state,credits_charged,provider_params from aigc.image_jobs where id=$1', [jobId])
    expect(rows.rows[0]).toMatchObject({ provider: 'fal', status: 'succeeded', billing_state: 'settled', credits_charged: 120,
      provider_params: { operation, vendor: { billableUnits: 5, generationId: providerTaskId } } })
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [jobId])).rows)
      .toEqual([{ kind: 'reserve', delta: -120 }, { kind: 'settle', delta: 0 }])
  })
  it('HappyWan 成片档位不符时退款一次，不写入 R2', async () => {
    const { rt, jobId } = await createHappy()
    const wrong = { ...rt, probe: () => ({ width: 1280, height: 720, durationSeconds: 5, sizeBytes: 1, hasAudio: false, videoCodec: 'avc1.42', audioCodec: undefined }) }
    await maintainVideoJobs(jobId, wrong)
    await maintainVideoJobs(jobId, wrong)
    const rows = await db.query('select provider,status,billing_state,credits_charged,error_code from aigc.image_jobs where id=$1', [jobId])
    expect(rows.rows[0]).toMatchObject({ provider: 'fal', status: 'failed', billing_state: 'released', credits_charged: 0, error_code: 'VIDEO_RESULT_INVALID' })
    expect(wrong.writeVideo).not.toHaveBeenCalled()
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [jobId])).rows)
      .toEqual([{ kind: 'reserve', delta: -120 }, { kind: 'refund', delta: 120 }])
  })
  it('HappyWan 复刻按所选模型报价并在预扣前校验帧率，停用后原请求仍可恢复和结算', async () => {
    enableFalVideo()
    vi.stubEnv('VIDEO_REPLICATION_ENABLED', 'true')
    vi.stubEnv('FAL_VIDEO_REPLICATION_ENABLED', 'true')
    vi.stubEnv('VIDEO_REPLICATION_PRICING', JSON.stringify({ version: 'seedance-v1', credits: [[11, 12, 13], [21, 22, 23], [31, 32, 33]] }))
    vi.stubEnv('FAL_VIDEO_REPLICATION_PRICING', JSON.stringify({ version: 'fal-v1', credits: [[120, 180, 240], [180, 240, 300], [240, 300, 360]] }))
    const user = { id: users[0], email: 'happy-wan@example.test', providers: ['email'], avatarUrl: null, suggestedName: '' }
    const videoKey = `temporary/video-replication/production/${user.id}/ready/${Date.now()}-${randomUUID()}-${'a'.repeat(64)}.mp4`
    const imageKey = `temporary/task-inputs/${user.id}/source`
    const endpointId = HAPPY_WAN_REPLICATION_PROFILE.model
    const providerTaskId = 'req_replica_12345678'
    const responseUrl = `https://queue.fal.run/alibaba/happy-wan/requests/${providerTaskId}`
    const statusUrl = `${responseUrl}/status`
    const videoUrl = 'https://fal.media/replica.mp4'
    const bytes = readFileSync('public/mock/text-to-video-5s.mp4')
    const product = await sharp({ create: { width: 400, height: 400, channels: 3, background: 'red' } }).png().toBuffer()
    const rt = { ...runtime(), readSource: vi.fn(async () => ({ bytes: product, contentType: 'image/png' })),
      fetch: vi.fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json({ request_id: providerTaskId, status_url: statusUrl, response_url: responseUrl }))
        .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
        .mockResolvedValueOnce(Response.json({ video: { url: videoUrl } }, { headers: { 'x-fal-billable-units': '10' } }))
        .mockResolvedValueOnce(new Response(new Uint8Array(bytes))),
      probe: () => ({ width: 1280, height: 720, durationSeconds: 4, sizeBytes: bytes.byteLength, hasAudio: false, videoCodec: 'avc1.42', audioCodec: undefined }),
    }
    const request = { capability: 'text_to_video', requestId: randomUUID(),
      modelProfileId: HAPPY_WAN_REPLICATION_PROFILE.id, priceVersion: videoReplicationPricing(process.env, HAPPY_WAN_REPLICATION_PROFILE.id)!.version,
      origin: { entry: 'canvas', tool: 'video-replication', projectId: 'project', sceneId: 'scene', projectSource: 'local' },
      params: { mode: 'video_replication', sourceImageKey: imageKey, referenceVideoKey: videoKey, ratio: '16:9', resolution: '720p',
        generateAudio: false, prompt: '保持红色包装', count: 1, size: { width: 1280, height: 720 }, durationSeconds: 4 },
    }
    const referenceHead = (framerate: string) => ({ bytes: bytes.byteLength, contentType: 'video/mp4',
      metadata: { width: '1280', height: '720', duration: '6', framerate } })
    mocks.head.mockResolvedValueOnce(referenceHead('23.976')).mockResolvedValueOnce(referenceHead('24'))
    mocks.signRead.mockImplementation(rt.signRead)
    await expect(submitVideoTask(user, { ...request, priceVersion: videoReplicationPricing()!.version }, rt))
      .rejects.toMatchObject({ status: 409, code: 'VIDEO_PRICE_CHANGED' })
    await expect(submitVideoTask(user, request, rt)).rejects.toMatchObject({ status: 400, code: 'VIDEO_REFERENCE_FRAME_RATE_UNSUPPORTED' })
    expect((await db.query('select job_id from aigc.credit_ledger')).rows).toEqual([])
    expect(rt.fetch).not.toHaveBeenCalled()

    const task = await submitVideoTask(user, request, rt)
    expect(task).toMatchObject({ modelProfileId: request.modelProfileId, phase: 'queued' })
    const [submitUrl, submitInit] = rt.fetch.mock.calls[0]
    expect(submitUrl).toBe(`https://queue.fal.run/${endpointId}`)
    const body = JSON.parse(String(submitInit?.body))
    expect(body).toMatchObject({ reference_video_urls: [`https://r2.test/${videoKey}`], reference_image_urls: [`https://r2.test/${imageKey}`],
      audio: false, duration: 4, resolution: '720p', aspect_ratio: '16:9' })
    expect(body.prompt).toContain('以 Image 1 中的商品')
    expect(body.prompt).toContain('借鉴 Video 1 的镜头顺序')

    vi.stubEnv('FAL_VIDEO_REPLICATION_ENABLED', 'false')
    expect((await submitVideoTask(user, request, rt)).id).toBe(task.id)
    await expect(submitVideoTask(user, { ...request, requestId: randomUUID() }, rt)).rejects.toMatchObject({ code: 'VIDEO_UNAVAILABLE' })
    await maintainVideoJobs(task.id, rt)
    await maintainVideoJobs(task.id, rt)
    expect(rt.fetch.mock.calls.map(([url]) => url)).toEqual([submitUrl, statusUrl, responseUrl, videoUrl])
    expect(rt.writeVideo).toHaveBeenCalledTimes(1)
    expect((await db.query('select status,billing_state,credits_charged,provider_params from aigc.image_jobs where id=$1', [task.id])).rows[0])
      .toMatchObject({ status: 'succeeded', billing_state: 'settled', credits_charged: 180,
        provider_params: { operation: { endpointId, modelId: endpointId, statusUrl, responseUrl }, vendor: { billableUnits: 10 } } })
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [task.id])).rows)
      .toEqual([{ kind: 'reserve', delta: -180 }, { kind: 'settle', delta: 0 }])
  })

  it('Kling 4.5 Preview 提交不含 audio 且开关关闭后维护仍推进、写入 R2 并结算一次', async () => {
    const { rt, jobId, operation, providerTaskId, videoUrl, request, user } = await createKling('480p')
    const [, submitInit] = rt.fetch.mock.calls[0]
    const body = JSON.parse(String(submitInit?.body))
    expect(body).toEqual({
      prompt: '霓虹雨夜城市',
      aspect_ratio: '9:16',
      resolution: '480p',
      duration: 5,
      enable_safety_checker: true,
    })
    expect(body).not.toHaveProperty('audio')

    vi.stubEnv('FAL_KLING_VIDEO_ENABLED', 'false')
    expect((await submitVideoTask(user, request, rt)).id).toBe(jobId)
    await expect(submitVideoTask(user, { ...request, requestId: randomUUID() }, rt)).rejects.toMatchObject({ code: 'VIDEO_UNAVAILABLE' })

    await maintainVideoJobs(jobId, rt)
    await maintainVideoJobs(jobId, rt)
    expect(rt.fetch.mock.calls.map(([url]) => url)).toEqual([
      `https://queue.fal.run/${operation.endpointId}`,
      operation.statusUrl,
      operation.responseUrl,
      videoUrl,
    ])
    expect(rt.writeVideo).toHaveBeenCalledExactlyOnceWith(
      `generated/${users[0]}/video/${jobId}/0.mp4`,
      expect.any(Buffer),
      'video/mp4',
      expect.any(AbortSignal),
    )
    const rows = await db.query('select provider,status,billing_state,credits_charged,provider_params from aigc.image_jobs where id=$1', [jobId])
    expect(rows.rows[0]).toMatchObject({
      provider: 'fal',
      status: 'succeeded',
      billing_state: 'settled',
      credits_charged: 30,
      provider_params: { operation, vendor: { billableUnits: 5, generationId: providerTaskId } },
    })
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [jobId])).rows)
      .toEqual([{ kind: 'reserve', delta: -30 }, { kind: 'settle', delta: 0 }])
  })

  it('Kling 成片无音轨或错档时全额退款一次，不写入 R2', async () => {
    const { rt, jobId } = await createKling('1080p')
    const wrong = {
      ...rt,
      probe: () => ({ width: 480, height: 848, durationSeconds: 5, sizeBytes: 1, hasAudio: false, videoCodec: 'avc1.4d601e', audioCodec: undefined }),
    }
    await maintainVideoJobs(jobId, wrong)
    await maintainVideoJobs(jobId, wrong)
    const rows = await db.query('select provider,status,billing_state,credits_charged,error_code from aigc.image_jobs where id=$1', [jobId])
    expect(rows.rows[0]).toMatchObject({
      provider: 'fal',
      status: 'failed',
      billing_state: 'released',
      credits_charged: 0,
      error_code: 'VIDEO_RESULT_INVALID',
    })
    expect(wrong.writeVideo).not.toHaveBeenCalled()
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [jobId])).rows)
      .toEqual([{ kind: 'reserve', delta: -120 }, { kind: 'refund', delta: 120 }])
  })

  it('Kling 4.0 Flash 复刻完整队列闭环：预扣前校验、@Image1/@Video1 prompt、关闸后推进结算与缺音轨退款', async () => {
    enableFalVideo()
    vi.stubEnv('VIDEO_REPLICATION_ENABLED', 'true')
    vi.stubEnv('FAL_KLING_VIDEO_REPLICATION_ENABLED', 'true')
    vi.stubEnv('FAL_KLING_VIDEO_REPLICATION_PRICING', JSON.stringify({
      version: 'kling-4-0-flash-replication-v1',
      credits: [[80, 160, 240], [120, 160, 240], [160, 200, 240]],
    }))
    const user = { id: users[0], email: 'kling-r2v@example.test', providers: ['email'], avatarUrl: null, suggestedName: '' }
    const videoKey = `temporary/video-replication/production/${user.id}/ready/${Date.now()}-${randomUUID()}-${'b'.repeat(64)}.mp4`
    const imageKey = `temporary/task-inputs/${user.id}/source`
    const endpointId = KLING_4_0_FLASH_REPLICATION_PROFILE.model
    const providerTaskId = 'req_kling_r2v_12345678'
    const responseUrl = `https://queue.fal.run/${endpointId}/requests/${providerTaskId}`
    const statusUrl = `${responseUrl}/status`
    const videoUrl = 'https://v3b.fal.media/files/kling-r2v.mp4'
    const bytes = readFileSync('public/mock/text-to-video-5s.mp4')
    const product = await sharp({ create: { width: 400, height: 400, channels: 3, background: 'blue' } }).png().toBuffer()
    const rt = {
      ...runtime(),
      readSource: vi.fn(async () => ({ bytes: product, contentType: 'image/png' })),
      fetch: vi.fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json({ request_id: providerTaskId, status_url: statusUrl, response_url: responseUrl }))
        .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
        .mockResolvedValueOnce(Response.json({ video: { url: videoUrl } }, { headers: { 'x-fal-billable-units': '15', 'x-fal-request-id': providerTaskId } }))
        .mockResolvedValueOnce(new Response(new Uint8Array(bytes))),
      probe: () => ({ width: 1280, height: 720, durationSeconds: 4.04, sizeBytes: bytes.byteLength, hasAudio: true, videoCodec: 'avc1.4d601f', audioCodec: 'mp4a.40.2' }),
    }
    const request = {
      capability: 'text_to_video',
      requestId: randomUUID(),
      modelProfileId: KLING_4_0_FLASH_REPLICATION_PROFILE.id,
      priceVersion: videoReplicationPricing(process.env, KLING_4_0_FLASH_REPLICATION_PROFILE.id)!.version,
      origin: { entry: 'canvas', tool: 'video-replication', projectId: 'project', sceneId: 'scene', projectSource: 'local' },
      params: {
        mode: 'video_replication', sourceImageKey: imageKey, referenceVideoKey: videoKey, ratio: '16:9', resolution: '720p',
        generateAudio: true, prompt: '保持蓝色瓶身', count: 1, size: { width: 1280, height: 720 }, durationSeconds: 4,
      },
    }
    const referenceHead = (width: string, height: string, duration: string, framerate: string) => ({
      bytes: bytes.byteLength, contentType: 'video/mp4', metadata: { width, height, duration, framerate },
    })
    mocks.head
      .mockResolvedValueOnce(referenceHead('640', '480', '6', '24'))
      .mockResolvedValueOnce(referenceHead('1280', '720', '6', '23.5'))
      .mockResolvedValueOnce(referenceHead('1280', '720', '6', '23.976'))
    mocks.signRead.mockImplementation(rt.signRead)

    await expect(submitVideoTask(user, request, rt)).rejects.toMatchObject({ status: 400, code: 'VIDEO_REFERENCE_KLING_UNSUPPORTED' })
    await expect(submitVideoTask(user, request, rt)).rejects.toMatchObject({ status: 400, code: 'VIDEO_REFERENCE_KLING_UNSUPPORTED' })
    expect((await db.query('select job_id from aigc.credit_ledger')).rows).toEqual([])
    expect(rt.fetch).not.toHaveBeenCalled()

    const task = await submitVideoTask(user, request, rt)
    expect(task).toMatchObject({ modelProfileId: KLING_4_0_FLASH_REPLICATION_PROFILE.id, phase: 'queued' })
    const [submitUrl, submitInit] = rt.fetch.mock.calls[0]
    expect(submitUrl).toBe(`https://queue.fal.run/${endpointId}`)
    const body = JSON.parse(String(submitInit?.body))
    expect(body).toMatchObject({
      video_urls: [`https://r2.test/${videoKey}`],
      image_urls: [`https://r2.test/${imageKey}`],
      aspect_ratio: '16:9',
      resolution: '720p',
      duration: 4,
      keep_audio: false,
    })
    for (const forbidden of ['audio', 'generate_audio', 'enable_safety_checker', 'generate_safety_checker', 'start_image_url', 'elements']) {
      expect(body).not.toHaveProperty(forbidden)
    }
    expect(body.prompt).toContain('@Image1')
    expect(body.prompt).toContain('@Video1')
    expect(body.prompt).toContain('自然匹配画面')
    expect(body.prompt).not.toContain('输出无声')

    vi.stubEnv('FAL_KLING_VIDEO_REPLICATION_ENABLED', 'false')
    expect((await submitVideoTask(user, request, rt)).id).toBe(task.id)
    await expect(submitVideoTask(user, { ...request, requestId: randomUUID() }, rt)).rejects.toMatchObject({ code: 'VIDEO_UNAVAILABLE' })
    await maintainVideoJobs(task.id, rt)
    await maintainVideoJobs(task.id, rt)
    expect(rt.fetch.mock.calls.map(([url]) => url)).toEqual([submitUrl, statusUrl, responseUrl, videoUrl])
    expect(rt.writeVideo).toHaveBeenCalledTimes(1)
    expect((await db.query('select status,billing_state,credits_charged,provider_params from aigc.image_jobs where id=$1', [task.id])).rows[0])
      .toMatchObject({ status: 'succeeded', billing_state: 'settled', credits_charged: 120,
        provider_params: { operation: { endpointId, modelId: endpointId, statusUrl, responseUrl }, vendor: { billableUnits: 15, generationId: providerTaskId } } })
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [task.id])).rows)
      .toEqual([{ kind: 'reserve', delta: -120 }, { kind: 'settle', delta: 0 }])

    // 缺音轨成片应被拒并全额退款，不写 R2
    vi.stubEnv('FAL_KLING_VIDEO_REPLICATION_ENABLED', 'true')
    const silentTaskId = 'req_kling_r2v_silent'
    const silentRespUrl = `https://queue.fal.run/${endpointId}/requests/${silentTaskId}`
    const silentStatusUrl = `${silentRespUrl}/status`
    const silentRt = {
      ...rt,
      writeVideo: vi.fn(async () => {}),
      fetch: vi.fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json({ request_id: silentTaskId, status_url: silentStatusUrl, response_url: silentRespUrl }))
        .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
        .mockResolvedValueOnce(Response.json({ video: { url: videoUrl } }))
        .mockResolvedValueOnce(new Response(new Uint8Array(bytes))),
      probe: () => ({ width: 1280, height: 720, durationSeconds: 4.04, sizeBytes: bytes.byteLength, hasAudio: false, videoCodec: 'avc1.4d601f', audioCodec: undefined }),
    }
    mocks.head.mockResolvedValueOnce(referenceHead('1280', '720', '6', '24'))
    const silentTask = await submitVideoTask(user, { ...request, requestId: randomUUID() }, silentRt)
    await maintainVideoJobs(silentTask.id, silentRt)
    await maintainVideoJobs(silentTask.id, silentRt)
    expect((await db.query('select status,billing_state,credits_charged,error_code from aigc.image_jobs where id=$1', [silentTask.id])).rows[0])
      .toMatchObject({ status: 'failed', billing_state: 'released', credits_charged: 0, error_code: 'VIDEO_RESULT_INVALID' })
    expect(silentRt.writeVideo).not.toHaveBeenCalled()
    expect((await db.query('select kind,delta from aigc.credit_ledger where job_id=$1 order by created_at', [silentTask.id])).rows)
      .toEqual([{ kind: 'reserve', delta: -120 }, { kind: 'refund', delta: 120 }])
  })
})
