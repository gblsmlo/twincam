import type { Collection } from '@twincam/core/collections'

export const collectionColorOptions: Record<
  Collection['color'],
  { background: string; border: string; name: string }
> = {
  gray: { background: '#e5e7eb', border: '#9ca3af', name: 'Cinza suave' },
  lavender: { background: '#dcd7ff', border: '#a99fe8', name: 'Lavanda' },
  periwinkle: { background: '#d8dcff', border: '#a8b0ed', name: 'Íris' },
  blue: { background: '#d9e4ff', border: '#9db5e8', name: 'Azul claro' },
  sky: { background: '#d9efff', border: '#9cc8e5', name: 'Céu' },
  mint: { background: '#d7eee9', border: '#9fcfc5', name: 'Menta' },
  green: { background: '#d8f0e3', border: '#9fcbb2', name: 'Sálvia' },
  lime: { background: '#e6f4cf', border: '#bdd88e', name: 'Lima' },
  yellow: { background: '#f8e5aa', border: '#d8be67', name: 'Baunilha' },
  sand: { background: '#ffe9b8', border: '#e1bf72', name: 'Areia' },
  peach: { background: '#ffe2d7', border: '#e2ae9b', name: 'Pêssego' },
  coral: { background: '#ffd8d8', border: '#de9b9b', name: 'Coral' },
  pink: { background: '#ffd9ee', border: '#df9fc0', name: 'Rosa' },
  rose: { background: '#f5d6e8', border: '#d3a2bb', name: 'Rosé' },
  violet: { background: '#e8dbff', border: '#bca3e5', name: 'Violeta' },
  purple: { background: '#e3d8ff', border: '#b5a0e2', name: 'Orquídea' },
  teal: { background: '#d8e9e8', border: '#9fc2c0', name: 'Azul-petróleo' },
  steel: { background: '#dbe8f4', border: '#a5bdd1', name: 'Aço' },
  beige: { background: '#f0e3d5', border: '#cdb39a', name: 'Linho' },
  stone: { background: '#e2e2e2', border: '#a8a8a8', name: 'Pedra' },
}
