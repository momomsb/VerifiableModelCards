import { afterEach, describe, expect, it, vi } from 'vitest'
import { IPFS_GATEWAY } from '../lib/cardUri.ts'
import { fetchCardOverHttp } from './cardFetch.ts'

function stubFetch(impl: () => Promise<Response>) {
  const fetch = vi.fn(impl)
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchCardOverHttp', () => {
  it('renvoie le texte exact de la card', async () => {
    stubFetch(async () => new Response('{\n  "a": 1\n}'))
    await expect(fetchCardOverHttp('https://exemple.org/c.json')).resolves.toBe('{\n  "a": 1\n}')
  })

  it('lit les URI ipfs:// via la passerelle', async () => {
    const fetch = stubFetch(async () => new Response('{}'))
    await fetchCardOverHttp('ipfs://bafy123/card.json')
    expect(fetch).toHaveBeenCalledWith(`${IPFS_GATEWAY}bafy123/card.json`, { cache: 'no-store' })
  })

  it('traduit un 404 en NOT_FOUND', async () => {
    stubFetch(async () => new Response('Not Found', { status: 404 }))
    await expect(fetchCardOverHttp('https://exemple.org/c.json')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })
  })

  it('traduit une autre erreur HTTP en SERVER_ERROR', async () => {
    stubFetch(async () => new Response('', { status: 503 }))
    await expect(fetchCardOverHttp('https://exemple.org/c.json')).rejects.toMatchObject({
      code: 'SERVER_ERROR',
      status: 503,
    })
  })

  it('traduit un échec réseau ou CORS en NETWORK_ERROR', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')))
    await expect(fetchCardOverHttp('https://exemple.org/c.json')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: expect.stringContaining('CORS'),
    })
  })
})
