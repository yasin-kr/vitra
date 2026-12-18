import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { type Plugin } from 'vite'
import { prefix, validateDraft, release, draftId } from './src/weekly/model'
import type { Edition } from './src/weekly/calendar'

// This directory is the publication boundary. Private drafts live only in
// the editor's browser. CI rejects missing reviews and duplicate Mondays.
export async function approvedWeek(filename: string, json: string) {
  const value = JSON.parse(json)
  const body = validateDraft(value)
  if (value.approved !== true || filename !== body.monday + '.json' || !Array.isArray(value.review))
    throw Error('Onaylı bir haftalık yayın paketi gerekli: ' + filename)
  const id = await draftId(body)
  if (value.id !== id) throw Error('Görsel veya cam kalıbı değişti. Yeniden prova et: ' + filename)
  // Previous editions must build after their release dates as well.
  release({ ...body, id }, value.review, 0)
  return {
    entry: { id, monday: body.monday, title: body.title },
    art: Buffer.from(body.art.slice(prefix.length), 'base64'),
  }
}
export function weeklyEditions(): Plugin {
  const dir = join(process.cwd(), 'weekly')
  async function files() {
    const entries: Edition[] = []
    const output = new Map<string, string | Buffer>()
    for (const name of readdirSync(dir).sort()) {
      if (name.endsWith('.md') || name.startsWith('.')) continue
      if (!/^20\d\d-\d\d-\d\d\.json$/.test(name)) throw Error('Beklenmeyen haftalık dosya: ' + name)
      const { entry, art } = await approvedWeek(name, readFileSync(join(dir, name), 'utf8'))
      if (output.has(entry.id + '.webp')) throw Error('Bu vitray zaten planlanmış: ' + name)
      output.set(entry.id + '.webp', art)
      entries.push(entry)
    }
    output.set('index.json', JSON.stringify(entries))
    return output
  }
  let building = false
  return {
    name: 'vitra-weekly',
    configResolved(config) {
      building = config.command === 'build'
    },
    async buildStart() {
      if (!building) return
      for (const [name, source] of await files())
        this.emitFile({ type: 'asset', fileName: 'weekly/' + name, source })
    },
    configureServer(server) {
      server.middlewares.use('/weekly/', async (req, res, next) => {
        const name = req.url?.split('?')[0].slice(1) ?? ''
        try {
          const data = (await files()).get(name)
          if (!data) {
            res.statusCode = 404
            res.end()
            return
          }
          res.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'image/webp')
          res.end(data)
        } catch (e) {
          next(e)
        }
      })
    },
  }
}
