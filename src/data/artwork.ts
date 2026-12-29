type Illustration = {
  image: string
  label: string
  details?: string
}

// Labels identify the dimensions that matter when illustrations look alike.
// All commercial information comes from order.json.
const artwork: Record<number, Illustration> = {
  1: { image: 'pipe', label: 'DN110 · 3 м', details: 'DN110 · 3 м · SN4' },
  2: { image: 'pipe-short', label: 'DN110 · 2 м', details: 'DN110 · 2 м · SN4' },
  3: { image: 'bend45', label: 'DN110 · 45°' },
  4: { image: 'bend87', label: 'DN110 · 87°' },
  5: { image: 'wye', label: 'DN110 · 45°' },
  6: { image: 'coupling', label: 'DN110' },
  7: { image: 'cap', label: 'DN110' },
  8: { image: 'pipe-wide', label: 'DN160 · 3 м', details: 'DN160 · 3 м · SN4' },
  9: { image: 'valve', label: 'DN110' },
  10: { image: 'outline', label: 'DN160/110 · 45°' },
}

export function art(id: number) {
  return artwork[id]
}
