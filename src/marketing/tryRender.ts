import { MARKETING_CATALOG } from './catalog.js'
import type { MarketingLocale } from './copy.js'
import {
  arrowRightSvg,
  CANONICAL_ORIGIN,
  checkCircleSvg,
  chevronDownSvg,
  escapeHtml,
  renderSeoHead,
  renderSiteFooter,
  renderSiteHeader,
  type RenderAssetTags,
} from './layout.js'
import { TRY_ASPECT_PRESETS, TRY_SAMPLE_IMAGES } from './tryCore.js'

interface TryFaqItem {
  question: string
  answer: string
}

export function renderTryHead(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const isZh = locale === 'zh-CN'
  const title = isZh
    ? '免登录纯本地工具试玩：隐私加水印 & 电商转比例 · AIGC 工作台 · PixelsAI'
    : 'Free Browser-Local Watermark & Aspect Ratio Tool (No Login) · PixelsAI'
  const description = isZh
    ? '无需登录、零后端上传、0 积分免费：在浏览器本地 HTML5 Canvas 2D 运行电商隐私加水印与主流平台比例转换（1:1 / 4:5 / 3:4 / 16:9 / 9:16），支持加载示例商品图并一键下载 PNG / WebP。'
    : 'Run single-image privacy Watermark and e-commerce Aspect Ratio conversion (1:1, 4:5, 3:4, 16:9, 9:16) 100% locally in your browser with HTML5 Canvas 2D — zero logins, zero uploads, free PNG/WebP downloads.'
  const zhUrl = `${CANONICAL_ORIGIN}/try`
  const enUrl = `${CANONICAL_ORIGIN}/en/try`
  const canonicalUrl = isZh ? zhUrl : enUrl
  const homeUrl = isZh ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}/en`

  const faqs: TryFaqItem[] = isZh
    ? [
        {
          question: '在这里处理图片真的不会上传到服务器吗？',
          answer: '是的。本页面完全使用浏览器原生 HTML5 Canvas 2D 在你自己的设备上完成绘制与 PNG/WebP 编码导出，不发起任何图片上传请求，也不消耗任何积分。',
        },
        {
          question: '导出 PNG 或 WebP 成品有次数限制或登录门槛吗？',
          answer: '没有任何限制或登录门槛。单图加水印和转比例在 /try 均可无限次免费预览与下载；如果你需要批量处理多张图、流水线串联、AI 智能抠图（每月前 20 张免费）或 7 槽位电商套图，可再免费注册领取 30 积分。',
        },
        {
          question: '支持哪些本地图片格式与大小？',
          answer: '支持 JPG、PNG、WebP 本地图片，单张建议不超过 20 MB；你也可以直接点击「载入示例商品图」一键测试。',
        },
      ]
    : [
        {
          question: 'Are my photos really processed locally with zero uploads?',
          answer: 'Yes. Everything runs in your browser via native HTML5 Canvas 2D. Your images never leave your device, zero upload API calls happen, and downloads cost 0 credits.',
        },
        {
          question: 'Is there any login wall or limit on downloading PNG/WebP outputs?',
          answer: 'None. Preview and export single images freely without an account. When you need multi-file batch pipelines, AI Background Removal (20 free/month), or 7-slot E-Commerce Suites, register free for 30 starter credits.',
        },
        {
          question: 'Which image formats and sizes are supported?',
          answer: 'Drop or pick local JPG, PNG, or WebP files up to 20 MB — or click Load Sample Product Photo to test with built-in studio visuals right away.',
        },
      ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: isZh ? 'PixelsAI 纯本地隐私水印与转比例试玩台' : 'PixelsAI Browser-Local Watermark & Aspect Ratio Tool',
        url: canonicalUrl,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        inLanguage: isZh ? 'zh-CN' : 'en',
        description,
        featureList: isZh
          ? [
              '纯浏览器 Canvas 2D 隐私加水印（平铺 / 居中 / 右下角、旋转角度、透明度、字号与色板）',
              '电商平台尺寸比例转换（1:1 / 4:5 / 3:4 / 16:9 / 9:16 留白填充或居中智能裁剪）',
              '零图片上传、免登录、免费一键导出 PNG / WebP',
            ]
          : [
              'Browser-local Canvas 2D watermarking (tiled, center, bottom-right, angle, opacity, size, color)',
              'E-commerce aspect ratio converter (1:1, 4:5, 3:4, 16:9, 9:16 in Pad or Center Crop mode)',
              'Zero uploads, no login required, free PNG / WebP download',
            ],
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          description: isZh ? '免登录纯本地 0 积分免费使用' : 'Free browser-local tool with zero credits or login',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isZh ? '首页' : 'Home', item: homeUrl },
          { '@type': 'ListItem', position: 2, name: isZh ? '免登录本地试玩' : 'Try Local Tools', item: canonicalUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  }

  return renderSeoHead({
    locale,
    title,
    description,
    canonicalUrl,
    hreflangZhUrl: zhUrl,
    hreflangEnUrl: enUrl,
    hreflangDefaultUrl: zhUrl,
    ogImageAlt: isZh ? 'AIGC 工作台 · PixelsAI 免登录本地试玩台' : 'PixelsAI Free Local Watermark & Aspect Ratio Tool',
    ogType: 'website',
    jsonLd,
    assetTags,
  })
}

export function renderTryBody(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const isZh = locale === 'zh-CN'
  const switchLangHref = isZh ? '/en/try' : '/try'
  const featuresPrefix = isZh ? '/features' : '/en/features'
  const defaultSample = TRY_SAMPLE_IMAGES[0]

  const shellOpts = {
    locale,
    activeNav: 'try' as const,
    switchLangHref,
    assetTags,
  }

  const faqs: TryFaqItem[] = isZh
    ? [
        {
          question: '在这里处理图片真的不会上传到服务器吗？',
          answer: '是的。本页面完全使用浏览器原生 HTML5 Canvas 2D 在你自己的设备上完成绘制与 PNG/WebP 编码导出，不发起任何图片上传请求，也不消耗任何积分。',
        },
        {
          question: '导出 PNG 或 WebP 成品有次数限制或登录门槛吗？',
          answer: '没有任何限制或登录门槛。单图加水印和转比例在 /try 均可无限次免费预览与下载；如果你需要批量处理多张图、流水线串联、AI 智能抠图（每月前 20 张免费）或 7 槽位电商套图，可再免费注册领取 30 积分。',
        },
        {
          question: '支持哪些本地图片格式与大小？',
          answer: '支持 JPG、PNG、WebP 本地图片，单张建议不超过 20 MB；你也可以直接点击「载入示例商品图」一键测试。',
        },
      ]
    : [
        {
          question: 'Are my photos really processed locally with zero uploads?',
          answer: 'Yes. Everything runs in your browser via native HTML5 Canvas 2D. Your images never leave your device, zero upload API calls happen, and downloads cost 0 credits.',
        },
        {
          question: 'Is there any login wall or limit on downloading PNG/WebP outputs?',
          answer: 'None. Preview and export single images freely without an account. When you need multi-file batch pipelines, AI Background Removal (20 free/month), or 7-slot E-Commerce Suites, register free for 30 starter credits.',
        },
        {
          question: 'Which image formats and sizes are supported?',
          answer: 'Drop or pick local JPG, PNG, or WebP files up to 20 MB — or click Load Sample Product Photo to test with built-in studio visuals right away.',
        },
      ]

  const upgradeBannerText = isZh
    ? `本机单图处理 0 积分免费，图片不上传服务器；需要批量流水线、AI 智能抠图（每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费）或 ${MARKETING_CATALOG.ecommerceSlots} 槽位电商套图？免费注册即赠 ${MARKETING_CATALOG.initialCredits} 积分`
    : `Browser-local single-image processing costs 0 credits with zero server uploads. Need batch pipelines, AI background removal (${MARKETING_CATALOG.bgRemoveMonthlyFree} free/month), or ${MARKETING_CATALOG.ecommerceSlots}-slot e-commerce suites? Sign up free for ${MARKETING_CATALOG.initialCredits} starter credits`

  const authedToolboxLabel = isZh ? '进入工具箱批量处理' : 'Open Batch Toolbox'
  const guestUpgradeLabel = isZh ? `免费注册领 ${MARKETING_CATALOG.initialCredits} 积分` : `Register Free (${MARKETING_CATALOG.initialCredits} Credits)`

  return `
    ${renderSiteHeader(shellOpts)}

    <main id="main-content" tabindex="-1">
      <section class="try-hero">
        <div class="container">
          <p class="eyebrow">${isZh ? 'BROWSER-LOCAL PLAYGROUND · 0 上传 · 0 积分 · 免登录' : 'BROWSER-LOCAL PLAYGROUND · 0 UPLOADS · 0 CREDITS · NO LOGIN'}</p>
          <h1>${isZh ? '免登录纯本地电商工具试玩台' : 'Browser-Local Watermark & Aspect Ratio Playground'}</h1>
          <p class="pricing-lead">${isZh
            ? '完全基于浏览器原生 HTML5 Canvas 2D 在本机实时渲染与导出，图片不上传服务器，不消耗任何积分，无需账号即可免费下载高清 PNG / WebP。'
            : 'Powered 100% locally by HTML5 Canvas 2D inside your browser. Zero server uploads, zero credits consumed, and free PNG/WebP downloads without signing up.'}</p>
          <ul class="feature-hero-pills">
            <li>${checkCircleSvg()}<span>${isZh ? '100% 本机处理，零上传' : '100% browser-local, 0 uploads'}</span></li>
            <li>${checkCircleSvg()}<span>${isZh ? '隐私加水印 + 电商转比例双工具' : 'Privacy Watermark + Aspect Ratio'}</span></li>
            <li>${checkCircleSvg()}<span>${isZh ? '高清 PNG / WebP 免费导出' : 'Free PNG / WebP export'}</span></li>
          </ul>
        </div>
      </section>

      <section class="section-band is-alt" id="local-workbench">
        <div class="container">
          <div class="try-shell" data-try-root data-try-state="booting" data-try-exports="0" data-locale="${locale}">
            <div class="try-topbar">
              <div class="try-tool-tabs" role="tablist" aria-label="${isZh ? '选择本地工具' : 'Select local tool'}">
                <button
                  type="button"
                  role="tab"
                  class="calc-cat-btn is-active"
                  id="try-tab-watermark"
                  aria-selected="true"
                  data-try-tool="watermark"
                >${isZh ? '纯本地隐私水印' : 'Local Privacy Watermark'}</button>
                <button
                  type="button"
                  role="tab"
                  class="calc-cat-btn"
                  id="try-tab-aspect"
                  aria-selected="false"
                  data-try-tool="aspect-ratio"
                >${isZh ? '电商尺寸比例转换' : 'Aspect Ratio Converter'}</button>
              </div>

              <div class="try-source-actions">
                <label class="btn-secondary try-upload-btn" data-try-dropzone>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="sr-only"
                    data-try-file-input
                    aria-label="${isZh ? '选择本地图片（JPG / PNG / WebP，≤ 20 MB）' : 'Choose local image (JPG / PNG / WebP, ≤ 20 MB)'}"
                  />
                  <span>${isZh ? '选择本地图片 (≤ 20 MB)' : 'Choose Local Image (≤ 20 MB)'}</span>
                </label>
                <button
                  type="button"
                  class="btn-secondary"
                  data-try-load-sample
                  data-sample-src="${defaultSample.src}"
                  data-sample-name="${escapeHtml(isZh ? defaultSample.labelZh : defaultSample.labelEn)}"
                >${isZh ? '载入示例商品图' : 'Load Sample Product'}</button>
              </div>
            </div>

            <div class="try-sample-strip" aria-label="${isZh ? '快捷切换示例商品图' : 'Quick sample photos'}">
              <span class="try-sample-label">${isZh ? '示例图库：' : 'Samples:'}</span>
              ${TRY_SAMPLE_IMAGES.map((sample, idx) => `
                <button
                  type="button"
                  class="seg-btn${idx === 0 ? ' is-selected' : ''}"
                  data-try-sample-src="${sample.src}"
                  data-try-sample-name="${escapeHtml(isZh ? sample.labelZh : sample.labelEn)}"
                  aria-pressed="${idx === 0 ? 'true' : 'false'}"
                >${escapeHtml(isZh ? sample.labelZh : sample.labelEn)}</button>
              `).join('')}
            </div>

            <p class="try-error-banner" data-try-error role="alert" hidden></p>

            <div class="try-workspace-grid">
              <div class="try-stage-col">
                <div class="try-canvas-stage" data-try-canvas-wrap>
                  <canvas
                    data-try-canvas
                    width="800"
                    height="533"
                    aria-label="${isZh ? '纯本地画布实时预览' : 'Browser-local live canvas preview'}"
                  ></canvas>
                </div>
                <div class="try-meta-bar">
                  <span class="tabular-num" data-try-src-dims>${isZh ? '输入尺寸：加载中…' : 'Source: Loading…'}</span>
                  <span class="tabular-num" data-try-out-dims>${isZh ? '输出尺寸：—' : 'Output: —'}</span>
                  <span class="try-privacy-pill" data-try-status>${isZh ? '本机 Canvas 2D · 0 上传' : 'Local Canvas 2D · 0 Uploads'}</span>
                </div>
              </div>

              <div class="try-controls-col">
                <div class="try-panel" data-try-panel="watermark">
                  <h2>${isZh ? '水印参数设置' : 'Watermark Settings'}</h2>
                  <label class="try-field">
                    <span>${isZh ? '水印文字' : 'Watermark Text'}</span>
                    <input
                      type="text"
                      class="try-input"
                      data-wm-text
                      maxlength="60"
                      value="${isZh ? 'PixelsAI 版权示例' : 'PixelsAI Sample'}"
                      placeholder="${isZh ? '输入店铺名或版权标识…' : 'Store name or notice...'}"
                    />
                  </label>

                  <div class="try-field">
                    <span>${isZh ? '分布方式' : 'Layout'}</span>
                    <div class="try-seg-row" role="group" aria-label="${isZh ? '水印分布方式' : 'Watermark layout'}">
                      <button type="button" class="seg-btn is-selected" data-wm-layout="tile" aria-pressed="true">${isZh ? '全图平铺' : 'Tile'}</button>
                      <button type="button" class="seg-btn" data-wm-layout="center" aria-pressed="false">${isZh ? '居中单印' : 'Center'}</button>
                      <button type="button" class="seg-btn" data-wm-layout="bottom-right" aria-pressed="false">${isZh ? '右下角' : 'Bottom-Right'}</button>
                    </div>
                  </div>

                  <div class="try-sliders-grid">
                    <label class="try-field">
                      <span class="try-range-head">
                        <span>${isZh ? '透明度' : 'Opacity'}</span>
                        <strong class="tabular-num" data-wm-opacity-val>32%</strong>
                      </span>
                      <input type="range" class="calc-range" data-wm-opacity min="10" max="90" value="32" />
                    </label>
                    <label class="try-field">
                      <span class="try-range-head">
                        <span>${isZh ? '旋转角度' : 'Angle'}</span>
                        <strong class="tabular-num" data-wm-angle-val>-28°</strong>
                      </span>
                      <input type="range" class="calc-range" data-wm-angle min="-60" max="60" value="-28" />
                    </label>
                    <label class="try-field">
                      <span class="try-range-head">
                        <span>${isZh ? '字体大小' : 'Font Size'}</span>
                        <strong class="tabular-num" data-wm-size-val>30 px</strong>
                      </span>
                      <input type="range" class="calc-range" data-wm-size min="14" max="72" value="30" />
                    </label>
                  </div>

                  <div class="try-field">
                    <span>${isZh ? '文字颜色' : 'Text Color'}</span>
                    <div class="try-color-row">
                      <button type="button" class="try-swatch is-selected" data-wm-color-swatch="#ffffff" aria-label="#ffffff" style="background:#ffffff"></button>
                      <button type="button" class="try-swatch" data-wm-color-swatch="#111827" aria-label="#111827" style="background:#111827"></button>
                      <button type="button" class="try-swatch" data-wm-color-swatch="#21cfa0" aria-label="#21cfa0" style="background:#21cfa0"></button>
                      <button type="button" class="try-swatch" data-wm-color-swatch="#f59e0b" aria-label="#f59e0b" style="background:#f59e0b"></button>
                      <input type="color" class="try-color-input" data-wm-color value="#ffffff" aria-label="${isZh ? '自定义水印颜色' : 'Custom watermark color'}" />
                    </div>
                  </div>
                </div>

                <div class="try-panel" data-try-panel="aspect-ratio" hidden>
                  <h2>${isZh ? '电商尺寸与比例设置' : 'Aspect Ratio Settings'}</h2>
                  <div class="try-field">
                    <span>${isZh ? '目标比例预设' : 'Target Ratio Preset'}</span>
                    <div class="try-preset-grid" role="group" aria-label="${isZh ? '目标比例预设' : 'Target aspect ratio preset'}">
                      ${TRY_ASPECT_PRESETS.map((preset, idx) => `
                        <button
                          type="button"
                          class="try-preset-btn${idx === 0 ? ' is-selected' : ''}"
                          data-ar-preset="${preset.key}"
                          aria-pressed="${idx === 0 ? 'true' : 'false'}"
                        >
                          <strong class="tabular-num">${preset.key}</strong>
                          <span>${escapeHtml(isZh ? preset.labelZh : preset.labelEn)}</span>
                        </button>
                      `).join('')}
                    </div>
                    <p class="try-preset-hint tabular-num" data-ar-preset-hint>${escapeHtml(isZh ? TRY_ASPECT_PRESETS[0].hintZh : TRY_ASPECT_PRESETS[0].hintEn)}</p>
                  </div>

                  <div class="try-field">
                    <span>${isZh ? '适配模式' : 'Fit Mode'}</span>
                    <div class="try-seg-row" role="group" aria-label="${isZh ? '比例适配模式' : 'Aspect fit mode'}">
                      <button type="button" class="seg-btn is-selected" data-ar-mode="pad" aria-pressed="true">${isZh ? '留白填充 (完整保留)' : 'Padding Fill'}</button>
                      <button type="button" class="seg-btn" data-ar-mode="crop" aria-pressed="false">${isZh ? '居中智能裁剪' : 'Center Crop'}</button>
                    </div>
                  </div>

                  <div class="try-field" data-ar-bg-wrap>
                    <span>${isZh ? '留白底色' : 'Padding Background'}</span>
                    <div class="try-seg-row" role="group" aria-label="${isZh ? '留白填充底色' : 'Padding background color'}">
                      <button type="button" class="seg-btn is-selected" data-ar-bg="#ffffff" aria-pressed="true">${isZh ? '纯白 #FFFFFF' : 'White #FFFFFF'}</button>
                      <button type="button" class="seg-btn" data-ar-bg="transparent" aria-pressed="false">${isZh ? '透明背景' : 'Transparent'}</button>
                      <button type="button" class="seg-btn" data-ar-bg="#f1f5f9" aria-pressed="false">${isZh ? '浅灰 #F1F5F9' : 'Light Gray'}</button>
                    </div>
                  </div>
                </div>

                <div class="try-export-card">
                  <div class="try-export-row">
                    <span>${isZh ? '导出格式' : 'Format'}</span>
                    <div class="try-seg-row" role="group" aria-label="${isZh ? '导出格式' : 'Export format'}">
                      <button type="button" class="seg-btn is-selected" data-try-format="png" aria-pressed="true">PNG</button>
                      <button type="button" class="seg-btn" data-try-format="webp" aria-pressed="false">WebP</button>
                    </div>
                  </div>
                  <button type="button" class="btn-primary btn-lg try-download-btn" data-try-export>
                    <span>${isZh ? '免费导出本机处理成品 (0 积分)' : 'Download Free Local Output (0 Credits)'}</span>
                    ${arrowRightSvg()}
                  </button>
                  <p class="try-export-feedback" data-try-export-feedback aria-live="polite"></p>
                </div>

                <div class="try-upgrade-card">
                  <p>${escapeHtml(upgradeBannerText)}</p>
                  <div class="try-upgrade-actions">
                    <a
                      class="btn-secondary"
                      href="/register"
                      data-auth-cta
                      data-cta="try-export-register"
                      data-guest-href="/register"
                      data-guest-label="${escapeHtml(guestUpgradeLabel)}"
                      data-authed-href="/toolbox"
                      data-authed-label="${escapeHtml(authedToolboxLabel)}"
                    ><span>${escapeHtml(guestUpgradeLabel)}</span>${arrowRightSvg()}</a>
                    <a class="ghost-link" href="${featuresPrefix}/bg-remove-toolbox">${isZh ? '了解批量工具箱' : 'Explore Batch Toolbox'} →</a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="section-band" id="local-vs-studio">
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? '单图免登录试玩 vs 完整工作台批量能力' : 'Single-Image Local Trial vs Full Workbench'}</h2>
            <p>${isZh ? '所有纯本地单图试玩能力均不上传原图；注册后可解锁整批自动化与云端 AI 模型。' : 'Single-image browser runs stay local forever; sign up whenever you need batch queues or cloud AI inference.'}</p>
          </div>
          <div class="table-scroll">
            <table class="model-table">
              <thead>
                <tr>
                  <th scope="col">${isZh ? '能力对比项' : 'Capability'}</th>
                  <th scope="col">${isZh ? '免登录试玩 (/try)' : 'Local Playground (/en/try)'}</th>
                  <th scope="col">${isZh ? '注册工作台 (/dashboard)' : 'Full Workbench (/dashboard)'}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>${isZh ? '隐私水印 & 转比例' : 'Watermark & Aspect Ratio'}</strong></td>
                  <td>${isZh ? '单张实时预览与下载 · 0 积分' : 'Single-image live preview & export · 0 cr'}</td>
                  <td>${isZh ? '整批上传、转比例 → 加水印流水线 · 0 积分' : 'Multi-file batch + Resize→Watermark pipeline · 0 cr'}</td>
                </tr>
                <tr>
                  <td><strong>${isZh ? 'AI 批量智能抠图' : 'AI Batch Background Removal'}</strong></td>
                  <td>—</td>
                  <td>${isZh ? `每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费（上海时间重置）` : `${MARKETING_CATALOG.bgRemoveMonthlyFree} free/month (Asia/Shanghai reset)`}</td>
                </tr>
                <tr>
                  <td><strong>${isZh ? '7 槽位电商套图 & AI 棚拍精修' : '7-Slot Suite & AI Studio'}</strong></td>
                  <td>—</td>
                  <td>${isZh ? `注册赠 ${MARKETING_CATALOG.initialCredits} 积分即刻体验，失败退积分` : `${MARKETING_CATALOG.initialCredits} welcome credits + auto-refund`}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="try-crosslinks">
            <a class="jump-pill" href="${featuresPrefix}/bg-remove-toolbox">${isZh ? '批量抠图与工具箱专题' : 'Cutout & Toolbox Workflow'} →</a>
            <a class="jump-pill" href="${featuresPrefix}/ecommerce-suite">${isZh ? '7 槽位电商套图专题' : '7-Slot Suite Workflow'} →</a>
            <a class="jump-pill" href="${featuresPrefix}/ai-product-photo">${isZh ? 'AI 商品图精修专题' : 'AI Product Photo Workflow'} →</a>
          </div>
        </div>
      </section>

      <section class="section-band is-alt" id="try-faq">
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? '本地试玩常见问题' : 'Local Playground FAQ'}</h2>
          </div>
          <div class="faq-list">
            ${faqs.map((item, idx) => `
              <details class="faq-item"${idx === 0 ? ' open' : ''}>
                <summary>
                  <span>${escapeHtml(item.question)}</span>
                  ${chevronDownSvg()}
                </summary>
                <div class="faq-answer">
                  <p>${escapeHtml(item.answer)}</p>
                </div>
              </details>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="cta-band">
        <div class="container cta-box">
          <div>
            <h2>${isZh ? '准备好把单张处理升级成整批自动化工作流？' : 'Ready to scale single edits into full marketplace batches?'}</h2>
            <p>${escapeHtml(upgradeBannerText)}</p>
          </div>
          <div class="cta-actions">
            <a
              class="btn-primary btn-lg"
              href="/register"
              data-auth-cta
              data-cta="try-bottom-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(guestUpgradeLabel)}"
              data-authed-href="/toolbox"
              data-authed-label="${escapeHtml(authedToolboxLabel)}"
            >${escapeHtml(guestUpgradeLabel)}</a>
            <a class="btn-secondary btn-lg" href="${isZh ? '/pricing' : '/en/pricing'}">${isZh ? '查看透明积分表' : 'View Pricing'}</a>
          </div>
        </div>
      </section>
    </main>

    ${renderSiteFooter(shellOpts)}`.trim()
}

export function renderTryDocument(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const htmlLang = locale === 'zh-CN' ? 'zh-CN' : 'en'
  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
  <head>
${renderTryHead(locale, assetTags)}
  </head>
  <body>
${renderTryBody(locale, assetTags)}
  </body>
</html>
`
}
