import { mondayOf, DAY } from './calendar'
import { validateDraft, draftId, maxBytes, type Draft } from './model'

// Never send private files to a service or the service-worker pack. Only open this DB in the studio.
export function draftStore(write?: Draft): Promise<Draft | null> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('vitra.studio.v1', 1)
    open.onerror = () => reject(open.error)
    open.onupgradeneeded = () => open.result.createObjectStore('studio')
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('studio', write ? 'readwrite' : 'readonly')
      const store = tx.objectStore('studio')
      if (write) store.put(write, 'current')
      const op = store.get('current')
      tx.oncomplete = () => {
        db.close()
        resolve(op.result ?? null)
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error)
      }
    }
  })
}
export async function importDraft(file: File, now: number): Promise<Draft> {
  if (file.size > 2100000) throw Error('Dosya çok büyük. 1,5 MB’a kadar kare WebP kullan.')
  let value
  if (/\.webp$/i.test(file.name)) {
    if (file.size > maxBytes) throw Error('Görsel en fazla 1,5 MB olabilir.')
    const art = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(Error('Dosya okunamadı.'))
      reader.readAsDataURL(new Blob([file], { type: 'image/webp' }))
    })
    value = {
      version: 1,
      title: file.name.slice(0, -5).trim(),
      monday: mondayOf(now + 7 * DAY),
      art,
    }
  } else {
    try {
      value = JSON.parse(await file.text())
    } catch {
      throw Error('Bir VİTRA taslağı veya kare WebP seç.')
    }
  }
  const draft = validateDraft(value)
  const image = new Image()
  image.src = draft.art
  await image.decode()
  if (
    image.naturalWidth !== image.naturalHeight ||
    image.naturalWidth < 320 ||
    image.naturalWidth > 2048
  )
    throw Error('320 ile 2048 piksel arasında kare bir görsel seç.')
  return { ...draft, id: await draftId(draft) }
}
export function downloadRelease(pack: Draft) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([JSON.stringify(pack)], { type: 'application/json' }))
  link.href = url
  link.download = pack.monday + '.json'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
