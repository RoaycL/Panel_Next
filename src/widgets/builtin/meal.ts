export const mealTypes = ['noodles', 'rice', 'salad', 'pizza'] as const
export type MealType = typeof mealTypes[number]
export type MealCategory = MealType | 'all' | 'menu'

interface Dish {
  kind: MealType
  name: string
}

const dishes: Record<MealType, string[]> = {
  noodles: ['ramen', 'udon', 'beef', 'soba', 'danDan'],
  rice: ['salmon', 'chicken', 'bibimbap', 'pork', 'eel'],
  salad: ['caesar', 'avocado', 'greek', 'shrimp', 'quinoa'],
  pizza: ['pepperoni', 'margherita', 'mushroom', 'hawaiian', 'cheese'],
}

function artwork(name: string): MealType {
  if (/披[萨薩]|比[萨薩]|pizza/i.test(name)) return 'pizza'
  if (/沙拉|沙律|轻食|輕食|salad/i.test(name)) return 'salad'
  if (/[面麵粉]|乌冬|烏冬|ramen|noodle|udon|pasta|soba/i.test(name)) return 'noodles'
  return 'rice'
}

export function parseMenu(menu = ''): Dish[] {
  const names = menu.slice(0, 300).split(/[,，、;；\n]/).map(item => item.trim()).filter(Boolean)
  return [...new Set(names)].map(name => ({ name, kind: artwork(name) }))
}

export function menuChoices(category: MealCategory, custom: Dish[]): Dish[] {
  if (category === 'menu' && custom.length) return custom
  return mealTypes.flatMap(kind =>
    category === 'all' || category === kind || category === 'menu'
      ? dishes[kind].map(name => ({ kind, name }))
      : [],
  )
}

// Draw uniformly from every other dish without retrying a random draw.
export function nextMeal(index: number, count: number, random = Math.random()) {
  if (count < 2) return 0
  return (index + 1 + Math.floor(random * (count - 1))) % count
}
