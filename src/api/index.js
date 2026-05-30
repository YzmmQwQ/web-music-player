import fetchJsonp from 'fetch-jsonp'

const DEFAULT_SONG_API = 'https://met.api.xiaoguan.fit/api'

export const songConfig = {
  api: import.meta.env.VITE_SONG_API || DEFAULT_SONG_API,
  server: import.meta.env.VITE_SONG_SERVER || 'netease',
  type: import.meta.env.VITE_SONG_TYPE || 'playlist',
  id: import.meta.env.VITE_SONG_ID || '17925231611',
}

export const getPlayerList = async (
  server = songConfig.server,
  type = songConfig.type,
  id = songConfig.id,
) => {
  const res = await fetch(
    `${songConfig.api}?server=${server}&type=${type}&id=${id}`,
  )

  if (!res.ok) {
    throw new Error(`Music API request failed: ${res.status}`)
  }

  const data = await res.json()
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Music API returned an empty playlist')
  }

  if (typeof data[0]?.url === 'string' && data[0].url.startsWith('@')) {
    const [, , , url] = data[0].url.split('@').slice(1)
    const jsonpData = await fetchJsonp(url).then((jsonpRes) => jsonpRes.json())
    const sip = jsonpData.req_0.data.sip
    const domain = (sip.find((item) => !item.startsWith('http://ws')) || sip[0]).replace(
      'http://',
      'https://',
    )

    return data.map((item, index) => normalizeSong({
      ...item,
      url: domain + jsonpData.req_0.data.midurlinfo[index].purl,
    }, index))
  }

  return data.map((item, index) => normalizeSong(item, index))
}

const getMetingId = (item, index) => {
  if (item.id) return item.id
  const apiUrl = item.url || item.lrc || ''
  try {
    const id = new URL(apiUrl, songConfig.api).searchParams.get('id')
    if (id) return id
  } catch {
    // Fall through to a stable-ish display key.
  }
  return `${item.name || item.title || 'song'}-${index}`
}

const normalizeSong = (item, index) => ({
  id: getMetingId(item, index),
  name: item.name || item.title || 'Untitled',
  artist: item.artist || item.author || 'Unknown artist',
  url: item.url,
  cover: item.cover || item.pic || '',
  lrc: item.lrc || '',
  source: 'meting',
})
