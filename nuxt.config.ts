// https://nuxt.com/docs/api/configuration/nuxt-config
const SITE_URL = process.env.NUXT_PUBLIC_SITE_URL || 'https://askoutsider.com/project/fortune'
const SITE_NAME = '观象 · Fortune'
const SITE_DESC = '观象提供八字命理、星座运势、塔罗占卜、八卦五行与趣味占卜五种 AI 解读。每日同一 IP 免费 3 次，支持中英文。BaZi, astrology, tarot, Bagua and card draws. Three free readings per IP daily.'

export default defineNuxtConfig({
  devtools: { enabled: true },
  modules: ['@nuxtjs/tailwindcss', '@pinia/nuxt'],
  components: {
    dirs: [
      { path: '~/components', pathPrefix: false },
    ],
  },
  css: ['~/assets/css/main.css'],
  // 运行时环境变量（客户端可见）
  runtimeConfig: {
    public: {
      siteUrl: SITE_URL,
    },
  },
  app: {
    baseURL: '/project/fortune/',
    head: {
      title: '观象 · 八字、星座、塔罗、八卦与趣味占卜 | Fortune',
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      meta: [
        { name: 'google-site-verification', content: 'googleb3a2d0bad1d5218a' },
        { name: 'description', content: SITE_DESC },
        // Open Graph (Facebook, LinkedIn, etc.)
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: SITE_URL },
        { property: 'og:title', content: '观象 · 八字、星座、塔罗、八卦与趣味占卜 | Fortune' },
        { property: 'og:description', content: SITE_DESC },
        { property: 'og:site_name', content: SITE_NAME },
        { property: 'og:locale', content: 'zh_CN' },
        { property: 'og:locale:alternate', content: 'en_US' },
        // Twitter Card
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: '观象 · 八字、星座、塔罗、八卦与趣味占卜 | Fortune' },
        { name: 'twitter:description', content: SITE_DESC },
        // 移动端
        { name: 'theme-color', content: '#1c302d' },
      ],
      link: [
        { rel: 'canonical', href: SITE_URL },
        { rel: 'alternate', hreflang: 'zh-CN', href: SITE_URL },
        { rel: 'alternate', hreflang: 'en', href: SITE_URL },
        { rel: 'alternate', hreflang: 'x-default', href: SITE_URL },
      ],
    },
  },
  nitro: {
    // preset 由部署平台自动检测，不硬编码
  },
})
