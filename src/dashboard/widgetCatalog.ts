export type GalleryCategory = 'information' | 'productivity' | 'time' | 'tools' | 'life' | 'design' | 'play' | 'media' | 'other'

interface GalleryMeta {
  category: GalleryCategory
  icon: string
  preview?: 'daily' | 'online' | 'play' | 'media'
  keywords: string
}

// Shared by quick find and the gallery. Preserve the display order here.
export const galleryMeta: Record<string, GalleryMeta> = {
  'core.poetry': { category: 'life', icon: 'mdi-book-open-page-variant-outline', preview: 'daily', keywords: '今日诗词 daily poetry 诗词 古诗 唐诗 poem' },
  'core.meal': { category: 'life', icon: 'mdi-food-outline', preview: 'daily', keywords: '今天吃什么 meal picker 菜单 吃饭 meal food' },
  'core.english': { category: 'life', icon: 'ion-language', preview: 'daily', keywords: '今日英语 daily english 每日英语 每日一句 english vocabulary' },
  'core.exchange': { category: 'information', icon: 'mdi-cash', preview: 'daily', keywords: '汇率换算 currency exchange 外汇 fx' },
  'core.water': { category: 'life', icon: 'mdi-coffee-outline', preview: 'daily', keywords: '喝水提醒 water tracker 饮水 drink water hydration' },
  'core.gradient': { category: 'design', icon: 'ion-color-palette-outline', preview: 'daily', keywords: '渐变色 gradients 配色 取色 css gradient color' },
  'core.holiday': { category: 'time', icon: 'panel-next-calendar', preview: 'daily', keywords: '下一个假期 next holiday 放假 节假日 调休 vacation' },
  'core.quote': { category: 'life', icon: 'mdi-book-open-page-variant-outline', preview: 'daily', keywords: '每日一言 daily thought 每日一言 语录 金句 短句 quote' },
  'core.flipclock': { category: 'time', icon: 'panel-next-timer', preview: 'daily', keywords: '翻页时钟 flip clock 时钟 时间 screensaver' },
  'core.wallpaper': { category: 'design', icon: 'mdi-image-multiple-outline', preview: 'daily', keywords: '壁纸 wallpaper 背景 background' },
  'core.bookmarks': { category: 'productivity', icon: 'mdi-bookmark-outline', preview: 'daily', keywords: '书签管理 bookmark manager 分组 收藏' },
  'core.timestamp': { category: 'tools', icon: 'panel-next-timer', preview: 'daily', keywords: '时间戳转换 unix time 时间戳 unix timestamp' },
  'core.film': { category: 'life', icon: 'mdi-movie-outline', preview: 'daily', keywords: '电影日历 film calendar 每日电影 movie cinema' },
  'core.encrypt': { category: 'tools', icon: 'mdi-shield-key-outline', preview: 'daily', keywords: '加密工具 text encryption 加密 解密 base64 sha aes hash encrypt decrypt' },
  'core.family': { category: 'tools', icon: 'mdi-heart-outline', preview: 'daily', keywords: '亲戚计算器 kinship calculator 亲属 称呼 称谓 relatives' },
  'core.uppercase': { category: 'tools', icon: 'mdi-cash', preview: 'daily', keywords: '数字大写转换 chinese numerals 金额 人民币 大写 uppercase money' },
  'core.ranking': { category: 'information', icon: 'mdi-school-outline', preview: 'daily', keywords: '中国高校排名 university rankings 大学 排行榜 school college' },
  'core.runner': { category: 'play', icon: 'mdi-run', preview: 'play', keywords: '恐龙快跑 dino dash 小恐龙 跑酷 runner dino' },
  'core.merge': { category: 'play', icon: 'mdi-gamepad-variant-outline', preview: 'play', keywords: '星图合成 star fusion 数字合成 tile fusion 2048 merge puzzle' },
  'core.arcade': { category: 'play', icon: 'mdi-gamepad-variant-outline', preview: 'play', keywords: '小游戏 mini arcade 游戏中心 arcade minigames' },
  'core.bell': { category: 'life', icon: 'mdi-flower-outline', preview: 'play', keywords: '电子木鱼 wood block 木鱼 bell woodblock' },
  'core.typing': { category: 'productivity', icon: 'mdi-code-tags', preview: 'play', keywords: '单词跟打 word sprint qwerty learner 英文打字 单词 跟打 typing words' },
  'core.personality': { category: 'play', icon: 'mdi-heart-outline', preview: 'play', keywords: '趣味性格测试 personality quiz sbti人格测试 性格 趣味 personality' },
  'core.avatar': { category: 'design', icon: 'mdi-palette-outline', preview: 'play', keywords: '头像工坊 avatar studio 头像生成 定制 编辑 avatar' },
  'core.identicon': { category: 'design', icon: 'mdi-palette-outline', preview: 'play', keywords: '图案头像 pattern avatar 头像生成器 图案 identicon seed avatar' },
  'core.stocks': { category: 'information', icon: 'mdi-chart-line', preview: 'online', keywords: '股市行情 stocks 股市 股票 行情 stock finance' },
  'core.sports': { category: 'information', icon: 'panel-next-trending', preview: 'online', keywords: '体育赛事 sports 体育 比分 赛事' },
  'core.gamesnews': { category: 'information', icon: 'mdi-gamepad-variant-outline', preview: 'online', keywords: '游戏资讯 gaming news 游戏新闻' },
  'core.ip': { category: 'tools', icon: 'mdi-lan', preview: 'online', keywords: 'ip 查询 public ip ip查询 地址 ip lookup' },
  'core.speed': { category: 'tools', icon: 'mdi-router-wireless', preview: 'online', keywords: '网速测试 speed test 测速' },
  'core.translate': { category: 'tools', icon: 'ion-language', preview: 'online', keywords: '翻译 translate translator' },
  'core.recorder': { category: 'media', icon: 'mdi-camera-outline', preview: 'media', keywords: '屏幕录制 screen recorder 录屏' },
  'core.image': { category: 'media', icon: 'mdi-image-outline', preview: 'media', keywords: '图片转换 image converter 图片压缩 格式' },
  'core.pdf': { category: 'media', icon: 'mdi-file-document-outline', preview: 'media', keywords: 'pdf 工具 pdf tools pdf转换大师 pdf 转换' },
  'core.media': { category: 'media', icon: 'mdi-movie-outline', preview: 'media', keywords: '媒体工具箱 media tools 音频 视频 剪辑 audio video' },
  'core.weather': { category: 'information', icon: 'panel-next-weather', keywords: '天气 weather' },
  'core.trending': { category: 'information', icon: 'panel-next-trending', keywords: '热搜榜 热搜资讯 热榜 trending' },
  'core.workday': { category: 'time', icon: 'panel-next-timer', keywords: '下班倒计时 workday end-of-day countdown' },
  'core.focus': { category: 'productivity', icon: 'panel-next-timer', keywords: '番茄时钟 番茄钟 番茄专注 pomodoro focus pomodoro timer' },
  'core.calculator': { category: 'tools', icon: 'mdi-calculator', keywords: '计算器 算式 calculator math' },
  'core.converter': { category: 'tools', icon: 'panel-next-swap-horizontal', keywords: '单位换算 换算器 长度 温度 体积 质量 重量 面积 速度 容量 存储 数据 时间 unit converter conversion' },
  'core.qr': { category: 'tools', icon: 'panel-next-qr', keywords: '二维码生成 扫码 qr code qrcode png' },
  'core.habit': { category: 'productivity', icon: 'mdi-clipboard-check-outline', keywords: '习惯养成 习惯打卡 签到 补签 habit tracker streak' },
  'core.worldclock': { category: 'time', icon: 'ion-language', keywords: '世界时钟 时区 世界时间 world clock time zone timezone' },
  'core.progress': { category: 'time', icon: 'panel-next-trending', keywords: '时间进度 年进度 月进度 周进度 time progress' },
  'core.countdown': { category: 'time', icon: 'panel-next-hourglass', keywords: '倒计时 纪念日 countdown 倒计时/纪念日 countdown / anniversary' },
  'core.notes': { category: 'productivity', icon: 'panel-next-note', keywords: '备忘录 便签 笔记 notes' },
  'core.todo': { category: 'productivity', icon: 'panel-next-checklist', keywords: '待办事项 todo tasks to-do' },
  'core.calendar': { category: 'time', icon: 'panel-next-calendar', keywords: '月历 日历 calendar' },
  'core.date': { category: 'time', icon: 'panel-next-calendar', keywords: '日期 date' },
}

export const galleryOrder = Object.keys(galleryMeta)
export const galleryKeywords = Object.values(galleryMeta).map(item => item.keywords).join(' ')

export function galleryQuery(query: string) {
  const keyword = query.trim().normalize('NFKC').toLowerCase()
  return Object.values(galleryMeta).some(item => item.keywords.toLowerCase().includes(keyword)) ? keyword : ''
}
