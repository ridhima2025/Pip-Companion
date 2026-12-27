import { displayLanguage, type FileInfo, type Hint } from '../../shared/assistance'
import { hintCopy } from '../../shared/hints'

export function describeHint(hint: Hint, file: FileInfo | null) {
  const entry = hintCopy[hint.rule]
  const location = file
    ? `${file.name} · ${displayLanguage(file.language)} · Line ${hint.line}`
    : `Line ${hint.line}`
  return {
    location,
    summary: entry.summary,
    explain: entry.explain
  }
}
