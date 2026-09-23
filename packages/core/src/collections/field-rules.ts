export const collectionNameRule = {
  max: 80,
  min: 1,
} as const

export const collectionDescriptionRule = {
  max: 280,
} as const

export const collectionColors = [
  'gray',
  'lavender',
  'periwinkle',
  'blue',
  'sky',
  'mint',
  'green',
  'lime',
  'yellow',
  'sand',
  'peach',
  'coral',
  'pink',
  'rose',
  'violet',
  'purple',
  'teal',
  'steel',
  'beige',
  'stone',
] as const

export const flashcardTextRule = {
  max: 1000,
  min: 1,
} as const

export const flashcardExampleRule = {
  max: 2000,
} as const
