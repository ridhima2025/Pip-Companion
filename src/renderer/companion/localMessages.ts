// All speech for this milestone is written here. No network calls or context.
const greetings = [
  'Hi, study buddy!',
  'I’m cheering for you!',
  'You’ve got this.',
  'One little step at a time.',
  'A high five for you!',
  'Nice to see you!',
  'Ready to debug together?'
]
const comments = [
  'Time for a little stretch?',
  'What’s one thing you learned today?',
  'A sip of water sounds nice.',
  'Tiny steps still count!',
  'Every bug fixed is +1 XP.',
  'Even senior devs forget semicolons.',
  'You’re doing great—keep going!',
  'What would you try next?'
]

export function localMessages() {
  let greeting = 0
  let comment = Math.floor(Math.random() * comments.length)
  return {
    welcome: 'Hi, I’m Pip! Right-click for settings.',
    greeting: () => greetings[greeting++ % greetings.length]!,
    comment: () => comments[comment++ % comments.length]!
  }
}
