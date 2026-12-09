import type { QuestionItem, QuestionType } from '../content/schema'
import { formatNumbers } from '../scoring'

interface Props {
  item: QuestionItem
  type: QuestionType
  selected: string[]
  onChange: (selected: string[]) => void
}

export function QuestionItemView({ item, type, selected, onChange }: Props) {
  const limit = item.numbers.length
  const multi = type === 'multi-choice'

  const toggle = (optionId: string) => {
    if (!multi) return onChange([optionId])
    if (selected.includes(optionId)) return onChange(selected.filter((id) => id !== optionId))
    if (selected.length < limit) onChange([...selected, optionId])
  }

  return (
    <fieldset className="question">
      <legend>
        <span className="question-number">{formatNumbers(item.numbers)}</span>
        <span className="question-prompt">{item.prompt}</span>
      </legend>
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
              <span className="option-letter">{option.id}</span>
              <span>{option.text}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
