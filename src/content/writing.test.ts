import { describe, expect, it } from 'vitest'
import { countWords, findWritingTask, validateWritingLibrary, validateWritingTask, writingTaskSchema, writingTasks } from './writing'

describe('writing content', () => {
  it('loads letters and essays that pass all content rules', () => {
    expect(writingTasks.some((task) => task.task === 1)).toBe(true)
    expect(writingTasks.some((task) => task.task === 2)).toBe(true)
    expect(validateWritingLibrary(writingTasks)).toEqual([])
  })
})

describe('validateWritingTask', () => {
  const letter = () => structuredClone(findWritingTask('missing-desk-parts')!)
  const essay = () => structuredClone(findWritingTask('working-from-home')!)

  it('reports model answers below the task word minimum', () => {
    const task = essay()
    task.modelAnswer = task.modelAnswer.slice(0, 2)
    task.usefulLanguage = task.usefulLanguage.filter((phrase) => task.modelAnswer.join(' ').includes(phrase))
    expect(countWords(task.modelAnswer)).toBeLessThan(250)
    expect(validateWritingTask(task)).toEqual([expect.stringContaining('Task 2 needs at least 250')])
  })

  it('requires exactly one note per marking criterion', () => {
    const task = letter()
    task.notes = [...task.notes.filter((note) => note.criterion !== 'grammar'), { ...task.notes[0] }]
    expect(validateWritingTask(task)).toEqual([
      expect.stringContaining('criterion "task", found 2'),
      expect.stringContaining('criterion "grammar", found 0'),
    ])
  })

  it('requires useful phrases to appear in the model answer', () => {
    const task = letter()
    task.usefulLanguage.push('To whom it may concern')
    expect(validateWritingTask(task)).toEqual([expect.stringContaining('"To whom it may concern"')])
  })

  it('reports duplicate task ids across the library', () => {
    expect(validateWritingLibrary([letter(), letter()])).toEqual([expect.stringContaining('duplicate writing task id')])
  })
})

describe('writingTaskSchema', () => {
  it('requires three bullet points in a Task 1 prompt', () => {
    const task = structuredClone(findWritingTask('missing-desk-parts')!)
    if (task.task !== 1) throw new Error('expected a Task 1 fixture')
    task.prompt.bullets.pop()
    expect(writingTaskSchema.safeParse(task).success).toBe(false)
  })

  it('rejects a letter type on a Task 2 essay', () => {
    expect(writingTaskSchema.safeParse({ ...findWritingTask('working-from-home')!, type: 'formal-letter' }).success).toBe(false)
  })
})
