const rules = [
  { label: '12 χαρακτήρες ή περισσότερο', test: (value: string) => Array.from(value).length >= 12 },
  { label: 'πεζά και κεφαλαία γράμματα', test: (value: string) => /\p{Ll}/u.test(value) && /\p{Lu}/u.test(value) },
  { label: 'τουλάχιστον έναν αριθμό', test: (value: string) => /\p{N}/u.test(value) },
  { label: 'τουλάχιστον ένα σύμβολο', test: (value: string) => /[^\p{L}\p{N}\s]/u.test(value) },
] as const

export function getPasswordChecks(value: string) {
  return rules.map(rule => ({ label: rule.label, valid: rule.test(value) }))
}

export function isStrongPassword(value: string) {
  return getPasswordChecks(value).every(check => check.valid)
}

export default function PasswordStrength({ value }: { value: string }) {
  const checks = getPasswordChecks(value)
  const score = checks.filter(check => check.valid).length

  return <div className={`password-strength ${score === checks.length ? 'is-strong' : ''}`} aria-live="polite">
    <div className="password-strength-heading">
      <span>Ισχύς κωδικού</span>
      <b className={score === checks.length ? 'strong' : ''}>{score === checks.length ? 'Ισχυρός' : 'Χρειάζεται ενίσχυση'}</b>
    </div>
    <div className="password-strength-meter" aria-hidden="true"><i style={{ width: `${score / checks.length * 100}%` }} /></div>
    <ul>{checks.map(check => <li key={check.label} className={check.valid ? 'valid' : ''}>
      <span aria-hidden="true">{check.valid ? '✓' : '○'}</span>{check.label}
    </li>)}</ul>
  </div>
}
