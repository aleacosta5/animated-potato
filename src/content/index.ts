import { practiceSetSchema, type PracticeSet } from './schema'

const modules = import.meta.glob('./reading/*.json', { eager: true, import: 'default' })

function load(): PracticeSet[] {
  return Object.keys(modules)
    .sort()
    .map((path) => {
      const parsed = practiceSetSchema.safeParse(modules[path])
      if (!parsed.success) {
        throw new Error(`Invalid practice set ${path}: ${parsed.error.message}`)
      }
      return parsed.data
    })
    .sort((a, b) => a.section - b.section || a.title.localeCompare(b.title))
}

export const practiceSets: PracticeSet[] = load()

export function findPracticeSet(id: string): PracticeSet | undefined {
  return practiceSets.find((set) => set.id === id)
}
