export const palettes = [
  ['天际线', 'Horizon', '#4931AE', '#F064AB', '#FFCA72'],
  ['初雪', 'First snow', '#26568C', '#61BAE9', '#DEFFFF'],
  ['杏子汽水', 'Apricot', '#EE4D4F', '#FF985F', '#FFEFA8'],
  ['森林浴', 'Canopy', '#063D46', '#18AA89', '#A0E7AF'],
  ['夜航', 'Nightfall', '#0D172E', '#354B96', '#728FF7'],
  ['紫丁香', 'Lilac', '#6548AF', '#B490F2', '#FFCDDB'],
  ['抹茶', 'Matcha', '#597656', '#B1C982', '#FFF6C2'],
  ['珊瑚', 'Coral', '#A62051', '#EF5B78', '#FFCCAB'],
  ['银河', 'Milky way', '#262156', '#7944E5', '#5EDAFF'],
  ['金橘', 'Kumquat', '#B85411', '#FFB219', '#FFF29B'],
  ['薄荷糖', 'Mint', '#1A6078', '#34D0BF', '#C0FFF4'],
  ['粉雾', 'Haze', '#843E99', '#DB80C4', '#FFF4FB'],
  ['蓝莓', 'Blueberry', '#231855', '#5276ED', '#A7A8FC'],
  ['焦糖', 'Caramel', '#4E241C', '#AD6838', '#F5DFB0'],
  ['极光', 'Aurora', '#114068', '#068F89', '#B9E65F'],
  ['石墨', 'Graphite', '#17171D', '#535565', '#C3C7D4'],
] as const

export function paletteCss(index: number, angle: number) {
  return `linear-gradient(${angle}deg, ${palettes[index].slice(2).join(', ')})`
}
