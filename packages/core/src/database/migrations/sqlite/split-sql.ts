/**
 * Split a SQLite script into statements.
 *
 * D1 `prepare()` accepts one statement. Trigger bodies contain inner
 * semicolons, so a naive split on `;` would break `CREATE TRIGGER`.
 */
export function splitSqliteStatements(sql: string): string[] {
  const text = sql.replace(/\r\n/g, '\n')
  const statements: string[] = []
  let current = ''
  let index = 0
  let quote: '\'' | '"' | '`' | null = null
  let depth = 0

  while (index < text.length) {
    const char = text[index]!
    const next = text[index + 1]

    if (quote) {
      current += char
      if (char === quote) {
        if (next === quote) {
          current += next
          index += 2
          continue
        }
        quote = null
      }
      index += 1
      continue
    }

    if (char === '-' && next === '-') {
      const end = text.indexOf('\n', index)
      const comment = end === -1 ? text.slice(index) : text.slice(index, end)
      current += comment
      index += comment.length
      continue
    }

    if (char === '/' && next === '*') {
      const end = text.indexOf('*/', index + 2)
      const comment = end === -1 ? text.slice(index) : text.slice(index, end + 2)
      current += comment
      index += comment.length
      continue
    }

    if (char === '\'' || char === '"' || char === '`') {
      quote = char
      current += char
      index += 1
      continue
    }

    const keyword = readKeyword(text, index)
    if (keyword) {
      current += text.slice(index, index + keyword.length)
      const upper = keyword.toUpperCase()
      if (upper === 'BEGIN' || upper === 'CASE') {
        depth += 1
      }
      else if (upper === 'END' && depth > 0) {
        depth -= 1
      }
      index += keyword.length
      continue
    }

    if (char === ';' && depth === 0) {
      const statement = current.trim()
      if (statement) {
        statements.push(statement)
      }
      current = ''
      index += 1
      continue
    }

    current += char
    index += 1
  }

  const tail = current.trim()
  if (tail) {
    statements.push(tail)
  }
  return statements
}

function readKeyword(text: string, index: number): string | undefined {
  if (index > 0 && isIdentChar(text[index - 1]!)) {
    return undefined
  }
  const match = /^(BEGIN|CASE|END)\b/i.exec(text.slice(index))
  return match?.[0]
}

function isIdentChar(char: string): boolean {
  return /[A-Za-z0-9_]/.test(char)
}
