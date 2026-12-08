/**
 * The shapes the bulk grid and the one-row editor share.
 *
 * @typedef {{ key: string, label: string, type: string, options?: { value: string, label: string }[], wide?: boolean, required?: boolean }} Column
 * @typedef {{ key: string, label: string, href?: string, cells: Record<string, string>, changed?: Record<string, boolean>,
 *   errors?: Record<string, string>, note?: string, tone?: 'ok'|'bad'|'warn'|'done'|'', locked?: boolean }} GridRow
 */
export {};
