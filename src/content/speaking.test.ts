import { describe, expect, it } from 'vitest'
import { findSpeakingTopic, speakingTopicSchema, speakingTopics, validateSpeakingLibrary } from './speaking'

describe('speaking content', () => {
  it('loads Part 1 topics and Part 2 cue cards that pass all content rules', () => {
    expect(speakingTopics.some((topic) => topic.part === 1)).toBe(true)
    expect(speakingTopics.some((topic) => topic.part === 2)).toBe(true)
    expect(validateSpeakingLibrary(speakingTopics)).toEqual([])
  })

  it('reports duplicate ids and questions repeated across topics', () => {
    const topic = structuredClone(findSpeakingTopic('p1-hometown')!)
    if (topic.part !== 1) throw new Error('expected a Part 1 fixture')
    expect(validateSpeakingLibrary([topic, topic])).toEqual([
      'duplicate speaking topic id "p1-hometown"',
      ...topic.questions.map((question) => expect.stringContaining(question)),
    ])
  })
})

describe('speakingTopicSchema', () => {
  const cueCard = () => structuredClone(findSpeakingTopic('p2-new-skill')!)

  it('requires three cue card bullets', () => {
    const topic = cueCard()
    if (topic.part !== 2) throw new Error('expected a Part 2 fixture')
    topic.cueCard.bullets.pop()
    expect(speakingTopicSchema.safeParse(topic).success).toBe(false)
  })

  it('requires questions to end with a question mark', () => {
    const topic = cueCard()
    if (topic.part !== 2) throw new Error('expected a Part 2 fixture')
    topic.discussion[0] = 'Tell me about skills.'
    expect(speakingTopicSchema.safeParse(topic).success).toBe(false)
  })

  it('rejects Part 1 topics with too few questions', () => {
    const topic = structuredClone(findSpeakingTopic('p1-hometown')!)
    if (topic.part !== 1) throw new Error('expected a Part 1 fixture')
    topic.questions = topic.questions.slice(0, 3)
    expect(speakingTopicSchema.safeParse(topic).success).toBe(false)
  })
})
