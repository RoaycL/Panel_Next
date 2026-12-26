// State Council holiday notices, with local calendar dates and make-up workdays.
// https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html
// https://www.forestry.gov.cn/lyj/1/szxx/20261105/695102.html
export const holidays = [
  ['2026-01-01', 3, 'newyear', '01/04'],
  ['2026-02-15', 9, 'spring', '02/14 · 02/28'],
  ['2026-04-04', 3, 'qingming', ''],
  ['2026-05-01', 5, 'labour', '05/09'],
  ['2026-06-19', 3, 'dragon', ''],
  ['2026-09-25', 3, 'midautumn', ''],
  ['2026-10-01', 7, 'national', '09/20 · 10/10'],
  ['2027-01-01', 3, 'newyear', ''],
  ['2027-02-05', 9, 'spring', '01/31 · 02/14'],
  ['2027-04-03', 3, 'qingming', ''],
  ['2027-05-01', 5, 'labour', '05/08'],
  ['2027-06-09', 1, 'dragon', ''],
  ['2027-09-15', 1, 'midautumn', ''],
  ['2027-10-01', 7, 'national', '09/26 · 10/09'],
] as const

export function dayIndex(now: Date) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
}
export function upcoming(now: Date) {
  const today = dayIndex(now)
  return holidays.map(([start, length, name, work]) => {
    const time = Date.parse(start)
    const days = time / 86400000 - today
    const end = new Date(time + (length - 1) * 86400000).toISOString().slice(5, 10)
    return { start, end, days, length, name, work }
  }).filter(entry => entry.days + entry.length > 0)
}

// Original viewing notes. Titles and years checked against the BFI directors' poll.
export const films = [
  ['城市之光', 'City Lights', 1931, '留意最后一次握手。', 'Watch for the last handshake.'],
  ['迷魂记', 'Vertigo', 1958, '跟着画面里的绿色走。', 'Follow the traces of green.'],
  ['七武士', 'Seven Samurai', 1954, '雨水也参与了最后的战斗。', 'Rain joins the final battle.'],
  ['东京物语', 'Tokyo Story', 1953, '试试从榻榻米的高度看家人。', 'Meet the family at tatami height.'],
  ['潜行者', 'Stalker', 1979, '听一听铁轨和水的声音。', 'Listen to the rails and water.'],
  ['镜子', 'Mirror', 1975, '风把童年吹向了哪里？', 'Where does the wind carry childhood?'],
  ['罗生门', 'Rashomon', 1950, '同一片林子，有几种真相？', 'How many truths fit in one forest?'],
  ['八部半', '8½', 1963, '一场关于创作困境的梦。', 'A dream about creative doubt.'],
  ['教父', 'The Godfather', 1972, '每一扇合上的门都值得留意。', 'Notice each closing door.'],
  ['偷自行车的人', 'Bicycle Thieves', 1948, '沿着父子的脚步认识罗马。', 'Walk through Rome with father and son.'],
  ['公民凯恩', 'Citizen Kane', 1941, '镜头深处还发生了什么？', 'Look deep into the frame.'],
  ['假面', 'Persona', 1966, '沉默也能撑起一场对话。', 'Silence holds a conversation.'],
  ['摩登时代', 'Modern Times', 1936, '听机器如何给动作打拍子。', 'Watch the machines set the pace.'],
  ['巴里·林登', 'Barry Lyndon', 1975, '一场烛光下的油画展。', 'A gallery lit by candles.'],
  ['2001 太空漫游', '2001: A Space Odyssey', 1968, '剪辑可以跨越多少年？', 'How many years can one cut span?'],
  ['精疲力尽', 'Breathless', 1960, '跳剪像一阵急促的呼吸。', 'Feel how each jump cut breathes.'],
] as const
