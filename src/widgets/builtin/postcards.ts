export const photos = [
  ['1761990768318-70834b8aa564', 'Artem Shuba', 'RMrEIOMAxOA'],
  ['1752898514963-e36929a03859', 'PJH', 'ErFt-wgrOFg'],
  ['1502992773540-5737134d2ced', '@derekstory', 'cdzDvBS9ZqE'],
  ['1572214575087-6bda9e906543', 'Rafael Garcin', 'igvr1k17RE4'],
  ['1791812455363-3066e7817493', '@mana5280', 'lubBqNuczUs'],
  ['1781377111311-1a5485f42b70', 'Michał Bielejewski', 'IDg3GaJ11aI'],
  ['1779079516745-f69da0843b99', 'Petra Reid', 'tBqzLL3PEFc'],
  ['1778689637177-64f3a48e10eb', 'Vitalii Khodzinskyi', '4LPYPw35FjM'],
  ['1623312037257-c8ef89cc62d1', '@dewang', '0kZtD9gqBVE'],
  ['1752898515001-9066ac597941', 'PJH', 't0j6qmpAF8Q'],
] as const

export function photoUrl(index: number, width: number) {
  const [src] = photos[index % photos.length]
  return `https://images.unsplash.com/photo-${src}?auto=format&fit=crop&w=${width}&h=${Math.round(width * 13 / 24)}&q=77`
}

// Short original pairs. The same daily index selects a matching landscape.
export const sentences = [
  ['Mist softens the mountains.', '薄雾柔化了远山的轮廓。'],
  ['Let’s take the long way home.', '我们绕远一点回家吧。'],
  ['The tide is coming in.', '海水正在涨潮。'],
  ['We took a break at the summit.', '我们在山顶歇了一会儿。'],
  ['The cliffs caught the last light.', '崖壁接住了最后一缕光。'],
  ['I could stay by this lake all day.', '我可以在这片湖边待一整天。'],
  ['The sky is turning pink.', '天空正慢慢染上粉色。'],
  ['Could I have a window seat?', '可以给我一个靠窗的座位吗？'],
  ['We’re flying above the clouds.', '我们正在云层之上飞行。'],
  ['The city comes alive at dusk.', '黄昏时分，城市热闹起来。'],
  ['The trail fades into the mist.', '小径渐渐隐入雾中。'],
  ['This street feels familiar.', '这条街让人觉得很熟悉。'],
  ['Leave your shoes on the sand.', '把鞋留在沙滩上吧。'],
  ['What a view from up here!', '从这里望出去真美！'],
  ['Keep an eye on the trail.', '留心脚下的小径。'],
  ['The lake is as still as glass.', '湖面平静如镜。'],
  ['We made it just in time.', '我们刚好赶上了。'],
  ['How long is the flight?', '这段航程有多久？'],
  ['I watched the plane take off.', '我看着飞机起飞。'],
  ['Meet me across the street.', '到街对面来见我。'],
  ['It should clear up by noon.', '到中午天应该会放晴。'],
  ['Let’s explore on foot.', '我们步行逛逛吧。'],
  ['I can hear the waves from here.', '在这里我就能听见海浪声。'],
  ['We’re almost there.', '我们快到了。'],
  ['The sun is low in the sky.', '太阳低悬在天边。'],
  ['We had the lake to ourselves.', '湖边只有我们几个人。'],
  ['How about a walk before dinner?', '晚饭前去散个步怎么样？'],
  ['Let me know when you land.', '落地了跟我说一声。'],
  ['The sun has just set.', '太阳刚刚落山。'],
  ['Is the station within walking distance?', '走路能到车站吗？'],
] as const

export const thoughts = [
  ['留一点空白，给计划之外的好事。', 'Leave a little room for the unexpected.'],
  ['一扇窗，也能收藏一整天的光。', 'One window can hold a whole day of light.'],
  ['忙里偷闲，读一页没有折角的书。', 'Steal a quiet minute to turn a fresh page.'],
  ['路过熟悉的街，再抬一次头。', 'Look up again on a familiar street.'],
  ['茶还有余温，话可以慢慢说。', 'The tea is warm. Take your time.'],
  ['把散步当作今天的一件正事。', 'Put a walk on the calendar today.'],
  ['新的一页，从写下日期开始。', 'A fresh page begins with a date.'],
  ['雨停以后，巷子里多了一片天空。', 'After rain, a street holds a second sky.'],
  ['给明天的自己留一张小纸条。', 'Leave a note for tomorrow’s you.'],
  ['天色尚早，换一条小路回去。', 'There’s still light. Take the scenic way home.'],
  ['把刚才的小发现说给朋友听。', 'Share a little discovery with a friend.'],
  ['晚风像一封迟到的回信。', 'The evening breeze feels like a late reply.'],
] as const
