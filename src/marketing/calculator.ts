export type CalcCategory = 'image' | 'sync' | 'video' | 'replication' | 'ecommerce' | 'email' | 'local'

export interface CalcImageModel {
  id: string
  label: string
  vendorLabel: string
  resolutions: Array<'1k' | '2k' | '4k'>
  creditsPerImage: Partial<Record<'1k' | '2k' | '4k', number>>
}

export interface CalcSyncTool {
  id: 'bg-remove' | 'erase' | 'repaint' | 'outpaint-1' | 'outpaint-2'
  label: string
  creditsPerRun: number
  monthlyFree?: number
}

export interface CalcVideoModel {
  id: string
  label: string
  resolutions: Array<{
    key: string
    label: string
    durations: Array<{ seconds: 5 | 10; credits: number }>
  }>
}

export interface CalcEmailModel {
  id: string
  label: string
  credits: number
}

export interface CalcReplicationTier {
  index: number
  label: string
}

export interface CalcLocalTool {
  id: string
  label: string
}

export interface PricingCalculatorPayload {
  initialCredits: number
  bgRemoveMonthlyFree: number
  ecommerceSlots: number
  imageModels: CalcImageModel[]
  syncTools: CalcSyncTool[]
  videoModels: CalcVideoModel[]
  replication: {
    id: string
    label: string
    refTiers: CalcReplicationTier[]
    outTiers: CalcReplicationTier[]
    creditsMatrix?: number[][]
  }
  emailModels: CalcEmailModel[]
  localZeroTools: CalcLocalTool[]
}

export interface CalcQuery {
  category: CalcCategory
  itemId?: string
  optionA?: string
  optionB?: string
  quantity: number
}

export interface CalcResult {
  totalCredits: number | null
  unitCredits: number | null
  quotedLive: boolean
  formulaZh: string
  formulaEn: string
  starterCapacityZh: string
  starterCapacityEn: string
}

export function clampQuantity(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, Math.round(value)))
}

export function isValidReplicationMatrix(matrix: unknown): matrix is number[][] {
  return Array.isArray(matrix)
    && matrix.length === 3
    && matrix.every(row =>
      Array.isArray(row)
      && row.length === 3
      && row.every(cell => typeof cell === 'number' && Number.isSafeInteger(cell) && cell > 0),
    )
}

export function computePricingEstimate(
  payload: PricingCalculatorPayload,
  query: CalcQuery,
  liveMatrix?: number[][],
): CalcResult {
  const starter = payload.initialCredits
  const freeMonthly = payload.bgRemoveMonthlyFree

  if (query.category === 'local') {
    const tool = payload.localZeroTools.find(item => item.id === query.itemId) ?? payload.localZeroTools[0]
    const qty = clampQuantity(query.quantity, 1, 100)
    return {
      totalCredits: 0,
      unitCredits: 0,
      quotedLive: false,
      formulaZh: `${tool?.label ?? '本地工具'} × ${qty} 张 = 0 积分（浏览器本地处理）`,
      formulaEn: `${tool?.label ?? 'Local utility'} × ${qty} = 0 credits (browser-local)`,
      starterCapacityZh: '不消耗赠送或充值积分 · 无使用次数限制',
      starterCapacityEn: 'Zero credits consumed · unlimited local runs',
    }
  }

  if (query.category === 'image' || query.category === 'ecommerce') {
    const model = payload.imageModels.find(m => m.id === query.itemId) ?? payload.imageModels[0]
    const res = (query.optionA && model.resolutions.includes(query.optionA as '1k' | '2k' | '4k')
      ? query.optionA
      : model.resolutions[Math.min(1, model.resolutions.length - 1)]) as '1k' | '2k' | '4k'
    const unit = model.creditsPerImage[res] ?? model.creditsPerImage[model.resolutions[0]] ?? 0
    const maxQty = query.category === 'ecommerce' ? payload.ecommerceSlots : 50
    const qty = clampQuantity(query.quantity, 1, maxQty)
    const total = unit * qty
    const runs = unit > 0 ? Math.floor(starter / unit) : 0
    if (query.category === 'ecommerce') {
      return {
        totalCredits: total,
        unitCredits: unit,
        quotedLive: false,
        formulaZh: `${model.label} · ${res.toUpperCase()} · ${qty} 个出图槽位 × ${unit} 积分（排版/预检/ZIP 导出 0 积分）`,
        formulaEn: `${model.label} · ${res.toUpperCase()} · ${qty} generated slots × ${unit} cr (layout, precheck & ZIP: 0 cr)`,
        starterCapacityZh: runs > 0
          ? `注册赠送 ${starter} 积分可生成约 ${runs} 个槽位`
          : `注册赠送 ${starter} 积分可抵扣其中 ${starter} 积分`,
        starterCapacityEn: runs > 0
          ? `${starter} welcome credits cover up to ${runs} generated slots`
          : `${starter} welcome credits offset ${starter} credits of this run`,
      }
    }
    return {
      totalCredits: total,
      unitCredits: unit,
      quotedLive: false,
      formulaZh: `${model.label}（${res.toUpperCase()}）× ${qty} 张（每张 ${unit} 积分）`,
      formulaEn: `${model.label} (${res.toUpperCase()}) × ${qty} images (${unit} cr each)`,
      starterCapacityZh: runs > 0
        ? `注册赠送 ${starter} 积分约可生成 ${runs} 张`
        : `单张需 ${unit} 积分（赠送 ${starter} 积分需搭配账户余额使用）`,
      starterCapacityEn: runs > 0
        ? `${starter} welcome credits cover ~${runs} images`
        : `Requires ${unit} credits per image`,
    }
  }

  if (query.category === 'sync') {
    const tool = payload.syncTools.find(t => t.id === query.itemId) ?? payload.syncTools[0]
    const qty = clampQuantity(query.quantity, 1, 100)
    if (tool.id === 'bg-remove') {
      const freeUsed = Math.min(qty, freeMonthly)
      const billed = Math.max(0, qty - freeMonthly)
      const total = billed * tool.creditsPerRun
      return {
        totalCredits: total,
        unitCredits: tool.creditsPerRun,
        quotedLive: false,
        formulaZh: qty <= freeMonthly
          ? `${qty} 张全额落入本月前 ${freeMonthly} 张免费额度（本次 0 积分）`
          : `前 ${freeUsed} 张免费 + 超出 ${billed} 张 × ${tool.creditsPerRun} 积分 = ${total} 积分`,
        formulaEn: qty <= freeMonthly
          ? `All ${qty} covered by ${freeMonthly} monthly free cutouts (0 credits)`
          : `${freeUsed} free + ${billed} × ${tool.creditsPerRun} cr = ${total} credits`,
        starterCapacityZh: `每月 ${freeMonthly} 张免费 + 赠送 ${starter} 积分，首月合计可抠 ${freeMonthly + starter} 张`,
        starterCapacityEn: `${freeMonthly} monthly free + ${starter} starter credits = ${freeMonthly + starter} cutouts in month 1`,
      }
    }
    const total = tool.creditsPerRun * qty
    const runs = Math.floor(starter / tool.creditsPerRun)
    return {
      totalCredits: total,
      unitCredits: tool.creditsPerRun,
      quotedLive: false,
      formulaZh: `${tool.label} × ${qty} 次（每次 ${tool.creditsPerRun} 积分）`,
      formulaEn: `${tool.label} × ${qty} runs (${tool.creditsPerRun} cr/run)`,
      starterCapacityZh: `注册赠送 ${starter} 积分可执行 ${runs} 次`,
      starterCapacityEn: `${starter} welcome credits cover ${runs} runs`,
    }
  }

  if (query.category === 'video') {
    const model = payload.videoModels.find(m => m.id === query.itemId) ?? payload.videoModels[0]
    const resObj = model.resolutions.find(r => r.key === query.optionA) ?? model.resolutions[0]
    const durVal = Number(query.optionB)
    const durObj = resObj.durations.find(d => d.seconds === durVal) ?? resObj.durations[0]
    const qty = clampQuantity(query.quantity, 1, 10)
    const total = durObj.credits * qty
    const runs = Math.floor(starter / durObj.credits)
    return {
      totalCredits: total,
      unitCredits: durObj.credits,
      quotedLive: false,
      formulaZh: `${model.label} · ${resObj.label} · ${durObj.seconds} 秒 × ${qty} 条（每条 ${durObj.credits} 积分）`,
      formulaEn: `${model.label} · ${resObj.label} · ${durObj.seconds}s × ${qty} clips (${durObj.credits} cr/clip)`,
      starterCapacityZh: runs > 0
        ? `注册赠送 ${starter} 积分可执行 ${runs} 次`
        : `单条需 ${durObj.credits} 积分（赠送 ${starter} 积分不足单次，需补充积分后生成）`,
      starterCapacityEn: runs > 0
        ? `${starter} welcome credits cover ${runs} runs`
        : `Single clip requires ${durObj.credits} credits (${starter} welcome credits apply toward balance)`,
    }
  }

  if (query.category === 'replication') {
    const refIdx = clampQuantity(Number(query.optionA ?? 0), 0, 2)
    const outIdx = clampQuantity(Number(query.optionB ?? 0), 0, 2)
    const qty = clampQuantity(query.quantity, 1, 10)
    const refTier = payload.replication.refTiers[refIdx]
    const outTier = payload.replication.outTiers[outIdx]
    const matrix = isValidReplicationMatrix(liveMatrix)
      ? liveMatrix
      : (isValidReplicationMatrix(payload.replication.creditsMatrix) ? payload.replication.creditsMatrix : undefined)
    if (matrix) {
      const unit = matrix[refIdx][outIdx]
      const total = unit * qty
      const runs = Math.floor(starter / unit)
      return {
        totalCredits: total,
        unitCredits: unit,
        quotedLive: false,
        formulaZh: `参考 ${refTier.label} × 成片 ${outTier.label} · ${qty} 条 × ${unit} 积分`,
        formulaEn: `Ref ${refTier.label} × Out ${outTier.label} · ${qty} × ${unit} cr`,
        starterCapacityZh: runs > 0
          ? `注册赠送 ${starter} 积分可执行 ${runs} 次`
          : `单条需 ${unit} 积分（按当前在线报价表计算）`,
        starterCapacityEn: runs > 0
          ? `${starter} welcome credits cover ${runs} runs`
          : `Requires ${unit} credits per clip (live tier rate)`,
      }
    }
    return {
      totalCredits: null,
      unitCredits: null,
      quotedLive: true,
      formulaZh: `参考片 ${refTier.label} × 成片 ${outTier.label} · ${qty} 条（720p 无声 MP4）`,
      formulaEn: `Reference ${refTier.label} × Output ${outTier.label} · ${qty} clip(s) (720p MP4)`,
      starterCapacityZh: '提交任务前依据当前档位实时报价并预扣，失败全额退回',
      starterCapacityEn: 'Quoted live from the 3×3 tier matrix before submission; auto-refunded on failure',
    }
  }

  const model = payload.emailModels.find(m => m.id === query.itemId) ?? payload.emailModels[0]
  const qty = clampQuantity(query.quantity, 1, 50)
  const total = model.credits * qty
  const runs = Math.floor(starter / model.credits)
  return {
    totalCredits: total,
    unitCredits: model.credits,
    quotedLive: false,
    formulaZh: `${model.label} × ${qty} 封（每封 ${model.credits} 积分）`,
    formulaEn: `${model.label} × ${qty} messages (${model.credits} cr/msg)`,
    starterCapacityZh: `注册赠送 ${starter} 积分可生成 ${runs} 封邮件`,
    starterCapacityEn: `${starter} welcome credits generate ${runs} emails`,
  }
}
