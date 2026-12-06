/**
 * RFC 4180 CSV. Cells that start with a formula trigger (`=`, `+`, `-`, `@`)
 * and are not plain numbers get a leading apostrophe so spreadsheet apps do
 * not evaluate user text as a formula.
 */
const NUMBER = /^-?\d+(?:\.\d+)?$/

function escapeCell(value: string): string {
  let cell = value
  if (/^[=+\-@\t\r]/.test(cell) && !NUMBER.test(cell)) cell = `'${cell}`
  if (/[",\r\n]/.test(cell)) cell = `"${cell.replace(/"/g, '""')}"`
  return cell
}

export function toCsv(rows: ReadonlyArray<ReadonlyArray<string>>): string {
  return rows.map(row => row.map(escapeCell).join(',')).join('\r\n') + '\r\n'
}
