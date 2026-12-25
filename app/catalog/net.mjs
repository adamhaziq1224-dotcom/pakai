import { createHash } from 'node:crypto'

export const sha = (data, length = 64) => createHash('sha256').update(data).digest('hex').slice(0, length)
