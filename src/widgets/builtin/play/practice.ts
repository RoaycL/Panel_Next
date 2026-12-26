export const dictionary: Record<string, string> = {
  anchor: '锚', apple: '苹果', bamboo: '竹子', breeze: '微风', bridge: '桥', candle: '蜡烛',
  castle: '城堡', cedar: '雪松', cloud: '云', coral: '珊瑚', dawn: '黎明', dream: '梦',
  eagle: '鹰', earth: '地球', echo: '回声', feather: '羽毛', field: '田野', flame: '火焰',
  flower: '花', forest: '森林', garden: '花园', grass: '草', harbor: '港口', island: '岛屿',
  kite: '风筝', lake: '湖', leaf: '叶子', lemon: '柠檬', maple: '枫树', meadow: '草地',
  moon: '月亮', ocean: '海洋', olive: '橄榄', orbit: '轨道', pearl: '珍珠', planet: '行星',
  pocket: '口袋', quartz: '石英', rain: '雨', river: '河流', shadow: '影子', shell: '贝壳',
  silver: '银', sky: '天空', spark: '火花', spring: '春天', stone: '石头', sunset: '日落',
  tiger: '老虎', valley: '山谷', water: '水', wave: '海浪', willow: '柳树', window: '窗户',
  winter: '冬天', zebra: '斑马',
}

// Count only changes, not the retained prefix when a typo is corrected.
export function checkInput(word: string, previous: string, next: string) {
  let same = 0
  while (same < previous.length && previous[same] === next[same]) same++
  const attempted = next.length - same
  let correct = 0
  for (let i = same; i < next.length; i++) {
    if (next[i] === word[i]) correct++
  }
  return { attempted, correct, complete: next === word }
}
