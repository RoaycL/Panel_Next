interface Poem {
  author: string
  title: string
  lines: [string, string, string, string]
  /** Index of the first line of the couplet shown on the small card. */
  excerpt: 0 | 2
}

// Tang dynasty five-character quatrains, in modern simplified Chinese.
export const poems: readonly Poem[] = [
  { author: '王维', title: '鹿柴', lines: ['空山不见人，', '但闻人语响。', '返景入深林，', '复照青苔上。'], excerpt: 2 },
  { author: '孟浩然', title: '宿建德江', lines: ['移舟泊烟渚，', '日暮客愁新。', '野旷天低树，', '江清月近人。'], excerpt: 2 },
  { author: '白居易', title: '问刘十九', lines: ['绿蚁新醅酒，', '红泥小火炉。', '晚来天欲雪，', '能饮一杯无？'], excerpt: 2 },
  { author: '李白', title: '独坐敬亭山', lines: ['众鸟高飞尽，', '孤云独去闲。', '相看两不厌，', '只有敬亭山。'], excerpt: 2 },
  { author: '王之涣', title: '登鹳雀楼', lines: ['白日依山尽，', '黄河入海流。', '欲穷千里目，', '更上一层楼。'], excerpt: 0 },
  { author: '王维', title: '竹里馆', lines: ['独坐幽篁里，', '弹琴复长啸。', '深林人不知，', '明月来相照。'], excerpt: 2 },
  { author: '杜甫', title: '绝句二首·其一', lines: ['迟日江山丽，', '春风花草香。', '泥融飞燕子，', '沙暖睡鸳鸯。'], excerpt: 0 },
  { author: '贾岛', title: '寻隐者不遇', lines: ['松下问童子，', '言师采药去。', '只在此山中，', '云深不知处。'], excerpt: 2 },
  { author: '王维', title: '相思', lines: ['红豆生南国，', '春来发几枝？', '愿君多采撷，', '此物最相思。'], excerpt: 0 },
  { author: '柳宗元', title: '江雪', lines: ['千山鸟飞绝，', '万径人踪灭。', '孤舟蓑笠翁，', '独钓寒江雪。'], excerpt: 2 },
  { author: '李白', title: '夜宿山寺', lines: ['危楼高百尺，', '手可摘星辰。', '不敢高声语，', '恐惊天上人。'], excerpt: 0 },
  { author: '王维', title: '山中送别', lines: ['山中相送罢，', '日暮掩柴扉。', '春草明年绿，', '王孙归不归？'], excerpt: 0 },
  { author: '李白', title: '静夜思', lines: ['床前明月光，', '疑是地上霜。', '举头望明月，', '低头思故乡。'], excerpt: 2 },
  { author: '王维', title: '鸟鸣涧', lines: ['人闲桂花落，', '夜静春山空。', '月出惊山鸟，', '时鸣春涧中。'], excerpt: 0 },
  { author: '孟浩然', title: '春晓', lines: ['春眠不觉晓，', '处处闻啼鸟。', '夜来风雨声，', '花落知多少。'], excerpt: 0 },
  { author: '白居易', title: '池上', lines: ['小娃撑小艇，', '偷采白莲回。', '不解藏踪迹，', '浮萍一道开。'], excerpt: 2 },
]

export function poemIndex(index: number) {
  return (index % poems.length + poems.length) % poems.length
}

export function dailyPoemIndex(now: Date) {
  // A local calendar day, independent of UTC offsets and daylight-saving hours.
  return poemIndex(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000)
}
