import type { Rule, Severity } from '../../src/shared/assistance'

// Only the category leaves the editor. Messages often quote source text,
// identifiers and full file paths, so don't serialize the original diagnostic.
export function classify(language: string, message: string, code: string, severity: Severity): Rule {
  const reason = (code + ' ' + message.slice(0, 800)).toLowerCase()
  const python = language === 'python'
  if (python && /indent|tabs? and spaces/.test(reason)) return 'indent'
  if (python && /expected ['"`]?[:]|['"`]:['"`] (?:is )?expected|missing colon|expected colon/.test(reason)) return 'colon'
  if (python && /missingimports|reportmissingmodulesource|import .*could not be resolved|no module named/.test(reason)) return 'import'
  if ((language === 'c' || language === 'cpp') &&
      /expected ['"`]?;|missing ['"`]?;|semicolon|expected_semi|expected ';'/.test(reason)) return 'semicolon'
  if (/file not found|cannot open (?:source|include) file|no such file or directory|pp_file_not_found/.test(reason)) return 'include'
  if (/uninitiali[sz]ed|used before (?:being )?assigned|unboundvariable|possiblyunbound/.test(reason)) return 'uninitialised'
  if (/division by zero|divide by zero|divisionbyzero/.test(reason)) return 'division'
  if (/unused|never read|never used|not accessed/.test(reason)) return 'unused'
  if (/redefinition|already (?:been )?defined|redeclaration|redeclared/.test(reason)) return 'redefine'
  if (/missing terminating|unterminated (?:string|character)|unclosed string|quote character/.test(reason)) return 'quote'
  if (/unclosed|was never closed|not closed|unmatched|expected ['"`]?[)\]}]|matching (?:bracket|paren)|extraneous closing/.test(reason)) return 'bracket'
  if (/assignment (?:as|within)|assign.*(?:in a condition|truth value)|instead of ['"]?=|use ==|mean ['"]?==/.test(reason)) return 'compare'
  if (/undeclared|not (?:been )?declared|undefined (?:name|variable|identifier)|not defined|reportundefinedvariable|cannot find name|identifier .* undefined|unknown type name/.test(reason)) return 'name'
  if (/too (?:many|few) arguments|no matching function|missing.*argument|argument.*(?:missing|required)|reportcallissue|parameter .* missing/.test(reason)) return 'argument'
  if (/non-void function|return(?:s|ed)? (?:a )?value|control reaches end|return statement|returntype|missing return/.test(reason)) return 'return'
  if (/incompatible|invalid operands|cannot convert|type mismatch|assignable|argumenttype|assignmenttype|conversion|unsupported operand|not callable/.test(reason)) return 'type'
  if (/expected (?:an? )?expression|expression expected|missing expression/.test(reason)) return 'value'
  if (/invalid syntax|syntax error|expected (?:an? )?(?:token|statement)|unexpected token/.test(reason)) return 'syntax'
  return severity
}

export interface Problem {
  rule: Rule
  severity: Severity
  line: number    // zero-based here, one-based on Pip's display
  column: number
  end: number
}

const causesFirst: Rule[] = ['quote', 'bracket', 'semicolon', 'colon', 'indent', 'include', 'import', 'value', 'syntax']

export function priority(problem: Problem) {
  const { severity, rule } = problem
  const weight = causesFirst.includes(rule) ? 0 : rule === severity ? 3 : rule === 'unused' ? 2 : 1
  return (severity === 'error' ? 0 : 10) + weight
}

export function best(problems: Problem[], includeWarnings: boolean) {
  return problems.filter(item => includeWarnings || item.severity === 'error')
    .sort((a, b) => priority(a) - priority(b) || a.line - b.line || a.column - b.column)
}
