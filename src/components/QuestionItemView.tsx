import { useId } from 'react'
import { maxCompletionLength } from '../content/completion'
import type { QuestionItem, QuestionType, Responses } from '../content/schema'
import { formatNumbers } from '../scoring'

interface Props {
  item: QuestionItem
  type: QuestionType
  response: Responses[string] | undefined
  onChange: (response: Responses[string]) => void
}

export function QuestionItemView({ item, type, response, onChange }: Props) {
  const questionId = `question-${item.id}`
  const promptId = useId()
  const legend = (
    <legend id={promptId}>
      <span className="question-number">{formatNumbers(item.numbers)}</span>
      <span className="question-prompt">{item.prompt}</span>
    </legend>
  )

  if ('maxWords' in item) {
    const wordLimitId = `${promptId}-word-limit`
    return (
      <fieldset className="question" id={questionId}>
        {legend}
        <p className="selection-count" id={wordLimitId}>
          No more than {item.maxWords} {item.maxWords === 1 ? 'word' : 'words'}.
        </p>
        <input
          className="completion-input"
          type="text"
          aria-labelledby={promptId}
          aria-describedby={wordLimitId}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={maxCompletionLength}
          value={typeof response === 'string' ? response : ''}
          onChange={(event) => onChange(event.target.value)}
        />
      </fieldset>
    )
  }

  const selected = Array.isArray(response) ? response : []
  const limit = item.numbers.length
  const multi = type === 'multi-choice'

  const toggle = (optionId: string) => {
    if (!multi) return onChange([optionId])
    if (selected.includes(optionId)) return onChange(selected.filter((id) => id !== optionId))
    if (selected.length < limit) onChange([...selected, optionId])
  }

  return (
    <fieldset className="question" id={questionId}>
      {legend}
      {multi && (
        <p className="selection-count" aria-live="polite">
          Selected {selected.length} of {limit}
        </p>
      )}
      <div className="options">
        {item.options.map((option) => {
          const checked = selected.includes(option.id)
          const inputId = `${item.id}-${option.id}`
          return (
            <label key={option.id} htmlFor={inputId} className={`option${checked ? ' option-selected' : ''}`}>
              <input
                id={inputId}
                type={multi ? 'checkbox' : 'radio'}
                name={item.id}
                value={option.id}
                checked={checked}
                disabled={multi && !checked && selected.length >= limit}
                onChange={() => toggle(option.id)}
              />
              {type !== 'true-false-not-given' && <span className="option-letter">{option.id}</span>}
              <span>{option.text}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
