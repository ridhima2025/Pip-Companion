import type { Rule } from './assistance'

interface HintCopy {
  summary: string
  explain: string
}

export const hintCopy: Record<Rule, HintCopy> = {
  semicolon: {
    summary: 'Looks like a missing semicolon (;).',
    explain: 'Statements here end with a semicolon. Check the end of this line or the line right above it.'
  },
  colon: {
    summary: 'Missing a colon (:) on this header.',
    explain: 'Python blocks after if, else, for, while, def, and class need a colon at the end of the line.'
  },
  indent: {
    summary: 'Check the indentation on this line.',
    explain: 'Python uses consistent spaces at the start of each line to group blocks. Make sure tabs and spaces are not mixed.'
  },
  bracket: {
    summary: 'A bracket or parenthesis is unmatched.',
    explain: 'Every opening (, [, or { needs a matching closing ), ], or } in the right order.'
  },
  quote: {
    summary: 'This string is missing a closing quote.',
    explain: 'Text values start and end with matching quotes. Check if a quote was left open or escaped.'
  },
  name: {
    summary: 'This name is not defined here.',
    explain: 'Check for a typo, or make sure the variable or function is declared before you use it in this scope.'
  },
  type: {
    summary: 'These types do not match.',
    explain: 'The value you passed or assigned has a different type than what this operation expects.'
  },
  return: {
    summary: 'Check the return value on this path.',
    explain: 'This function promises to return a value, or the returned value does not match its expected type.'
  },
  value: {
    summary: 'An expression or value is missing here.',
    explain: 'The editor expected a value, variable, or calculation right at this spot.'
  },
  compare: {
    summary: 'Did you mean == instead of =?',
    explain: 'A single = assigns a value, while == checks whether two values are equal.'
  },
  unused: {
    summary: 'This looks unused right now.',
    explain: 'This variable or import is declared, but nothing reads it yet. You can use it or remove it to keep things tidy.'
  },
  include: {
    summary: 'Could not find this included file.',
    explain: 'Double-check the header filename spelling and whether it uses quotes "..." or angle brackets <...>.'
  },
  import: {
    summary: 'Could not resolve this import.',
    explain: 'Check the module name spelling and make sure the package is installed in the active environment.'
  },
  argument: {
    summary: 'Check the arguments passed to this call.',
    explain: 'The number or order of inputs does not match what this function expects.'
  },
  redefine: {
    summary: 'This name is already defined here.',
    explain: 'You already declared this identifier in the same scope. Rename one of them or reuse the existing one.'
  },
  uninitialised: {
    summary: 'This variable may be used before it has a value.',
    explain: 'Give the variable a starting value before reading from it on every branch.'
  },
  division: {
    summary: 'Watch out for division by zero.',
    explain: 'The divisor here can be zero, which causes a runtime error or undefined behaviour.'
  },
  syntax: {
    summary: 'Something looks out of place in the syntax.',
    explain: 'Check this line and the line right above it for a missing symbol, keyword, or typo.'
  },
  error: {
    summary: 'Something needs attention on this line.',
    explain: 'Click Go to line to inspect the editor diagnostic right at this spot.'
  },
  warning: {
    summary: 'Heads up — there is a warning here.',
    explain: 'The code may still run, but the editor spotted something worth double-checking.'
  }
}
