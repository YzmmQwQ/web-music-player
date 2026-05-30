<template>
  <main class="music-page" :class="{ dark: isDarkMode }">
    <header class="titlebar">
      <h1>Yzmm's Playlist</h1>
      <span class="now-playing">
        <i class="np-corner tl"></i>
        <i class="np-corner tr"></i>
        <span>{{ currentSong?.name || 'SEARCH' }}</span>
        <i class="np-corner bl"></i>
        <i class="np-corner br"></i>
      </span>
      <button class="theme-toggle" type="button" @click="isDarkMode = !isDarkMode">
        {{ isDarkMode ? 'LIGHT' : 'DARK' }}
      </button>
    </header>

    <section class="player-shell">
      <aside class="player-panel">
        <span class="block top-left"></span>
        <span class="block top-right"></span>
        <span class="block bottom-left"></span>
        <span class="block bottom-right"></span>

        <div class="cover-wrap">
          <img class="cover" :src="currentSong?.cover || fallbackCover" alt="" />
          <i class="corner a"></i>
          <i class="corner b"></i>
          <i class="corner c"></i>
          <i class="corner d"></i>
        </div>

        <div class="song-meta">
          <h2>{{ currentSong?.name || 'Loading' }}</h2>
          <p>{{ currentSong?.artist || 'Loading' }}</p>
        </div>

        <div class="progress-block">
          <div class="time">
            <span>{{ formatTime(progress) }}</span>
            <span>{{ formatTime(duration) }}</span>
          </div>
          <input
            class="slider"
            type="range"
            min="0"
            :max="duration || 0"
            step="1"
            :value="progress"
            :style="progressStyle"
            @input="changeProgress"
          />
        </div>

        <div class="controls">
          <button class="control" type="button" aria-label="Previous" @click="playLast">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path d="M40 14 22 32l18 18" />
            </svg>
          </button>
          <button class="control" type="button" :aria-label="playing ? 'Pause' : 'Play'" @click="togglePlay">
            <svg v-if="playing" viewBox="0 0 64 64" aria-hidden="true">
              <path d="M25 17v30M39 17v30" />
            </svg>
            <svg v-else viewBox="0 0 64 64" aria-hidden="true">
              <path class="play-icon" d="M24 15 48 32 24 49Z" />
            </svg>
          </button>
          <button class="control" type="button" aria-label="Next" @click="playNext">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path d="m24 14 18 18-18 18" />
            </svg>
          </button>
        </div>

        <div class="volume-block">
          <input class="slider" type="range" min="0" max="1" step="0.01" v-model.number="volume" :style="volumeStyle" />
          <div class="volume-label">
            <span>VOLUME</span>
            <strong>{{ Math.round(volume * 100) }}</strong>
          </div>
        </div>
      </aside>

      <section class="library-panel">
        <header class="library-title">
          <h2>
            <span>{{ viewMode === 'lyric' ? 'LYRIC' : 'PLAYLIST' }}</span>
          </h2>
          <ViewSwitch v-model="viewMode" :options="viewOptions" />
        </header>

        <div v-if="loading" class="notice">Loading playlist...</div>
        <div v-else-if="error" class="notice error">{{ error }}</div>

        <div v-else-if="viewMode === 'lyric'" ref="lyricScroll" class="lyric-area">
          <div v-if="isInstrumental" class="instrumental-view">
            <div class="instrumental-mark">
              <span></span>
              <span></span>
              <span></span>
              <span></span>
            </div>
            <h3>INSTRUMENTAL</h3>
            <p>{{ currentSong?.name || 'Pure music' }}</p>
            <strong>{{ currentSong?.artist || 'Loading' }}</strong>
          </div>
          <template v-else-if="lyricLines.length">
            <button
              v-for="(line, index) in lyricLines"
              :key="`${line.time}-${index}`"
              ref="lyricItems"
              class="lyric-line"
              :class="{ active: activeLyricIndex === index }"
              type="button"
              @click="seekTo(line.time)"
            >
              <span class="line-main">{{ line.text }}</span>
              <span v-if="line.translation" class="line-translation">{{ line.translation }}</span>
              <i class="hilight"></i>
            </button>
          </template>
          <div v-else class="notice lyric-notice">No lyric available</div>
        </div>

        <div v-else class="song-list">
          <button
            v-for="(song, index) in songList"
            :key="song.id"
            class="song-row"
            :class="{ active: currentIndex === index }"
            type="button"
            @click="selectSong(index)"
            @dblclick="addSong(index, true)"
          >
            <span class="song-index">
              <span v-if="currentIndex === index && playing" class="playing-bars"><i></i><i></i><i></i></span>
              <span v-else>{{ String(index + 1).padStart(2, '0') }}</span>
            </span>
            <img :src="song.cover || fallbackCover" alt="" />
            <span class="song-name">{{ song.name }}</span>
            <span class="song-artist">{{ song.artist }}</span>
            <span class="song-state">{{ currentIndex === index ? (playing ? 'PLAYING' : 'PLAYING') : 'WAITING' }}</span>
          </button>
        </div>
      </section>
    </section>

    <audio
      ref="audio"
      :src="currentSong?.url"
      preload="metadata"
      @loadedmetadata="syncDuration"
      @timeupdate="syncProgress"
      @play="playing = true"
      @pause="playing = false"
      @ended="playNext"
    ></audio>
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { getPlayerList } from '../api'
import ViewSwitch from './ViewSwitch.vue'

const fallbackCover = 'https://p3.music.126.net/UeTuwE7pvjBpypWLudqukA==/3132508627578625.jpg?param=400y400'
const VOLUME_STORAGE_KEY = 'yzmm-music-volume'
const THEME_STORAGE_KEY = 'yzmm-music-theme'

const songList = ref([])
const currentIndex = ref(0)
const playing = ref(false)
const progress = ref(0)
const duration = ref(0)
const volume = ref(readStoredVolume())
const loading = ref(true)
const error = ref('')
const audio = ref(null)
const lyricLines = ref([])
const lyricStatus = ref('normal')
const activeLyricIndex = ref(-1)
const viewMode = ref('playlist')
const isDarkMode = ref(readStoredTheme())
const lyricScroll = ref(null)
const lyricItems = ref([])
let lyricRequestToken = 0

const viewOptions = [
  { label: 'LYRIC', value: 'lyric' },
  { label: 'LIST', value: 'playlist' },
]

const currentSong = computed(() => songList.value[currentIndex.value] || null)
const isInstrumental = computed(() => lyricStatus.value === 'instrumental')
const progressStyle = computed(() => ({
  '--value': `${duration.value ? Math.min((progress.value / duration.value) * 100, 100) : 0}%`,
}))
const volumeStyle = computed(() => ({
  '--value': `${Math.round(volume.value * 100)}%`,
}))

const loadSongs = async () => {
  loading.value = true
  error.value = ''

  try {
    songList.value = await getPlayerList()
    currentIndex.value = 0
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load playlist'
    songList.value = []
  } finally {
    loading.value = false
  }
}

const selectSong = (index) => {
  currentIndex.value = index
}

const addSong = async (index, autoplay = false) => {
  currentIndex.value = index
  await nextTick()
  if (autoplay) await startMusic()
}

const startMusic = async () => {
  if (!currentSong.value) return
  await audio.value?.play().catch(() => {
    playing.value = false
  })
}

const pauseMusic = () => {
  audio.value?.pause()
}

const togglePlay = () => {
  if (playing.value) pauseMusic()
  else startMusic()
}

const playLast = () => {
  if (songList.value.length === 0) return
  addSong((currentIndex.value - 1 + songList.value.length) % songList.value.length, true)
}

const playNext = () => {
  if (songList.value.length === 0) return
  addSong((currentIndex.value + 1) % songList.value.length, true)
}

const changeProgress = (event) => {
  const nextProgress = Number(event.target.value)
  if (!Number.isFinite(nextProgress) || !audio.value) return
  audio.value.currentTime = nextProgress
  progress.value = nextProgress
}

const syncDuration = () => {
  duration.value = Number.isFinite(audio.value?.duration) ? audio.value.duration : 0
}

const syncProgress = () => {
  progress.value = audio.value?.currentTime || 0
  syncLyricIndex()
}

const formatTime = (seconds) => {
  const safeSeconds = Number.isFinite(seconds) ? seconds : 0
  const minute = Math.floor(safeSeconds / 60)
  const second = Math.floor(safeSeconds % 60)
  return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`
}

function readStoredVolume() {
  const storedVolume = Number(localStorage.getItem(VOLUME_STORAGE_KEY))
  return Number.isFinite(storedVolume) ? clampVolume(storedVolume) : 0.3
}

function clampVolume(value) {
  if (!Number.isFinite(value)) return 0.3
  return Math.min(Math.max(value, 0), 1)
}

function readStoredTheme() {
  return localStorage.getItem(THEME_STORAGE_KEY) === 'dark'
}

watch(volume, (value) => {
  const safeVolume = clampVolume(value)
  if (safeVolume !== value) {
    volume.value = safeVolume
    return
  }
  if (audio.value) audio.value.volume = safeVolume
  localStorage.setItem(VOLUME_STORAGE_KEY, String(safeVolume))
}, { immediate: true })

watch(isDarkMode, (value) => {
  localStorage.setItem(THEME_STORAGE_KEY, value ? 'dark' : 'light')
})

watch(currentSong, () => {
  progress.value = 0
  duration.value = 0
  lyricStatus.value = 'normal'
  activeLyricIndex.value = -1
  loadLyric()
})

watch(viewMode, (mode) => {
  if (mode === 'lyric') {
    nextTick(syncLyricIndex)
  }
})

onMounted(loadSongs)

const seekTo = (seconds) => {
  if (!audio.value || !Number.isFinite(seconds)) return
  audio.value.currentTime = seconds
  progress.value = seconds
  syncLyricIndex()
}

const loadLyric = async () => {
  const token = ++lyricRequestToken
  const lrcUrl = currentSong.value?.lrc
  lyricLines.value = []
  lyricStatus.value = 'normal'

  if (!lrcUrl) return

  try {
    const res = await fetch(lrcUrl)
    const text = await res.text()
    if (token !== lyricRequestToken) return
    lyricLines.value = parseLrc(text)
    lyricStatus.value = detectInstrumentalLyric(lyricLines.value) ? 'instrumental' : 'normal'
    if (lyricLines.value.length || lyricStatus.value === 'instrumental') viewMode.value = 'lyric'
    await nextTick()
    syncLyricIndex()
  } catch {
    if (token === lyricRequestToken) lyricLines.value = []
  }
}

const parseLrc = (text) => {
  return String(text || '')
    .split(/\r?\n/)
    .flatMap((line) => {
      const matches = [...line.matchAll(/\[(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?\]/g)]
      const content = line.replace(/\[[^\]]+\]/g, '').trim()
      if (!matches.length || !content) return []

      return matches.map((match) => {
        const minutes = Number(match[1])
        const seconds = Number(match[2])
        const fraction = Number(`0.${match[3] || 0}`)
        const lyricText = splitLyricTranslation(content)
        return {
          time: minutes * 60 + seconds + fraction,
          text: lyricText.text,
          translation: lyricText.translation,
        }
      })
    })
    .sort((a, b) => a.time - b.time)
}

const detectInstrumentalLyric = (lines) => {
  const meaningfulLines = lines
    .map((line) => line.text.trim())
    .filter((text) => text && !/^(作词|作詞|作曲|编曲|編曲|制作人|composer|lyricist)\s*[:：]/i.test(text))

  if (meaningfulLines.some(isPureMusicNotice)) return true
  if (meaningfulLines.length === 0 || meaningfulLines.length > 2) return false

  return meaningfulLines.every(isInstrumentalNotice)
}

const isInstrumentalNotice = (text) => {
  const normalizedText = text
    .replace(/^[\s[(（【「『《]+|[\s\])）】」』》.!！?？。:：,，;；-]+$/g, '')
    .trim()

  return /^(无歌词|無歌詞|没有歌词|沒有歌詞|暂无歌词|暫無歌詞|instrumental|no lyrics)$/i.test(normalizedText)
    || isPureMusicNotice(normalizedText)
}

const isPureMusicNotice = (text) => {
  const normalizedText = text
    .replace(/^[\s[(（【「『《]+|[\s\])）】」』》.!！?？。:：,，;；-]+$/g, '')
    .trim()

  return /^纯音乐[，,、\s]*(请欣赏|請欣賞)$/i.test(normalizedText)
}

const splitLyricTranslation = (content) => {
  const text = String(content || '').trim()
  const normalizedText = text.replace(/[（(]\s*[（(]([^()（）]*[\u3400-\u9fff][^()（）]*)[）)]\s*[）)]\s*$/, '（$1）')
  const match = normalizedText.match(/^(.*?)[\s　]*[（(]([^()（）]*[\u3400-\u9fff][^()（）]*)[）)]\s*$/)
  if (!match) return { text, translation: '' }

  return {
    text: match[1].trim() || text,
    translation: match[2].trim(),
  }
}

const syncLyricIndex = () => {
  if (!lyricLines.value.length || viewMode.value !== 'lyric') return
  const index = lyricLines.value.findIndex((line, lineIndex) => {
    const nextLine = lyricLines.value[lineIndex + 1]
    return progress.value >= line.time && (!nextLine || progress.value < nextLine.time)
  })

  if (index === -1 || index === activeLyricIndex.value) return
  activeLyricIndex.value = index
  nextTick(() => {
    const scrollEl = lyricScroll.value
    const itemEl = lyricItems.value[index]
    if (!scrollEl || !itemEl) return
    scrollEl.scrollTo({
      top: Math.max(0, itemEl.offsetTop - scrollEl.clientHeight * 0.38),
      behavior: 'smooth',
    })
  })
}
</script>

<style scoped lang="scss">
.music-page {
  --bg: #f4f6f8;
  --text: #111213;
  --muted: #5b6066;
  --panel: rgba(255, 255, 255, 0.35);
  --layer: rgba(255, 255, 255, 0.35);
  --row: transparent;
  --row-active: rgba(0, 0, 0, 0.045);
  --soft-hover: rgba(0, 0, 0, 0.045);
  --border: rgba(0, 0, 0, 0.2);
  --title-layer: rgba(255, 255, 255, 0.35);
  --page-gradient:
    linear-gradient(rgba(176, 209, 217, 0.9) -20%, rgba(176, 209, 217, 0.4) 50%, rgba(176, 209, 217, 0.9) 120%);
  --danger: #b42318;
  height: 100vh;
  padding: 76px 48px 42px;
  overflow: hidden;
  background-color: var(--bg);
  background-image: var(--page-gradient);
  color: var(--text);
  font-family: "MiSans", "Segoe UI", "Microsoft YaHei", system-ui, sans-serif;
}

.music-page.dark {
  --bg: #21262b;
  --text: #f1f3f5;
  --muted: #c9ccd2;
  --panel: rgba(44, 50, 58, 0.92);
  --layer: rgba(255, 255, 255, 0.14);
  --row: transparent;
  --row-active: rgba(255, 255, 255, 0.06);
  --soft-hover: rgba(255, 255, 255, 0.06);
  --border: rgba(255, 255, 255, 0.22);
  --title-layer: rgba(255, 255, 255, 0.14);
  --page-gradient:
    radial-gradient(70% 90% at 18% 14%, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0) 60%),
    radial-gradient(60% 80% at 82% 86%, rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0) 60%),
    linear-gradient(180deg, rgba(48, 54, 62, 1) 0%, rgba(36, 42, 50, 1) 100%);
  --danger: #ffb4ab;
}

.titlebar {
  position: fixed;
  top: 18px;
  left: 28px;
  right: 28px;
  height: 34px;
  display: flex;
  align-items: center;
  gap: 9px;
  z-index: 10;

  h1 {
    margin: 0 24px 0 8px;
    font-size: 20px;
    line-height: 1;
  }
}

.now-playing {
  min-width: 92px;
  height: 30px;
  padding: 0 18px;
  position: relative;
  display: inline-grid;
  place-items: center;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
}

.np-corner {
  width: 7px;
  height: 7px;
  position: absolute;
  border-color: var(--text);
}

.np-corner.tl {
  top: 4px;
  left: 4px;
  border-top: 2px solid;
  border-left: 2px solid;
}

.np-corner.tr {
  top: 4px;
  right: 4px;
  border-top: 2px solid;
  border-right: 2px solid;
}

.np-corner.bl {
  bottom: 4px;
  left: 4px;
  border-bottom: 2px solid;
  border-left: 2px solid;
}

.np-corner.br {
  right: 4px;
  bottom: 4px;
  border-right: 2px solid;
  border-bottom: 2px solid;
}

.theme-toggle {
  margin-left: auto;
  border: 0;
  padding: 6px 10px;
  background: var(--title-layer);
  color: var(--text);
  font-size: 10px;
  font-weight: 900;
  cursor: pointer;
}

.player-shell {
  height: calc(100vh - 118px);
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 44px;
  min-height: 0;
}

.player-panel {
  position: relative;
  padding: 22px 20px 34px;
  display: flex;
  flex-direction: column;
  background: var(--panel);
}

.block {
  width: 11px;
  height: 11px;
  position: absolute;
  background: var(--text);
}

.top-left { top: 0; left: 0; }
.top-right { top: 0; right: 0; }
.bottom-left { bottom: 0; left: 0; }
.bottom-right { right: 0; bottom: 0; }

.top-left { transform: translate(-50%, -50%); }
.top-right { transform: translate(50%, -50%); }
.bottom-left { transform: translate(-50%, 50%); }
.bottom-right { transform: translate(50%, 50%); }

.cover-wrap {
  position: relative;
  padding: 12px;
}

.cover {
  width: 100%;
  aspect-ratio: 1;
  display: block;
  object-fit: cover;
}

.corner {
  width: 30px;
  height: 30px;
  position: absolute;
  border-color: var(--text);
}

.corner.a {
  top: 0;
  left: 0;
  border-top: 2px solid;
  border-left: 2px solid;
}

.corner.b {
  top: 0;
  right: 0;
  border-top: 2px solid;
  border-right: 2px solid;
}

.corner.c {
  right: 0;
  bottom: 0;
  border-right: 2px solid;
  border-bottom: 2px solid;
}

.corner.d {
  bottom: 0;
  left: 0;
  border-left: 2px solid;
  border-bottom: 2px solid;
}

.song-meta {
  margin-top: 28px;
  text-align: left;

  h2 {
    margin: 0 0 12px;
    position: relative;
    font-size: 21px;
    line-height: 1.15;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  p {
    margin: 0;
    color: var(--muted);
    font-size: 10px;
    font-weight: 800;
  }
}

.progress-block {
  margin-top: auto;
}

.time,
.volume-label {
  display: flex;
  justify-content: space-between;
  color: var(--text);
  font-size: 12px;
  font-weight: 900;
}

.slider {
  width: 100%;
  height: 10px;
  margin: 4px 0 0;
  appearance: none;
  background: transparent;
}

.slider::-webkit-slider-runnable-track {
  height: 10px;
  border: 1px solid var(--text);
  background: linear-gradient(90deg, var(--text), var(--text)) 0 / var(--value, 0%) 100% no-repeat, transparent;
}

.slider::-webkit-slider-thumb {
  width: 0;
  height: 0;
  appearance: none;
}

.controls {
  padding: 30px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.control {
  width: 52px;
  height: 52px;
  border: 0;
  position: relative;
  display: grid;
  place-items: center;
  background: transparent;
  color: var(--text);
  cursor: pointer;
}

.control svg {
  width: 52px;
  height: 52px;
  display: block;
}

.control path {
  fill: none;
  stroke: var(--text);
  stroke-width: 4;
  stroke-linecap: square;
  stroke-linejoin: miter;
}

.control .play-icon {
  fill: var(--text);
  stroke: none;
}

.library-panel {
  min-width: 0;
  min-height: 0;
  position: relative;
  display: flex;
  flex-direction: column;
}

.library-title {
  width: calc(100% - 36px);
  height: 78px;
  min-height: 78px;
  max-height: 78px;
  flex: 0 0 78px;
  margin: 0 18px 12px;
  padding: 0 18px 0 28px;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 24px;
  overflow: hidden;
  background: var(--title-layer);

  h2 {
    margin: 0;
    min-width: 0;
    height: 32px;
    padding-left: 12px;
    position: relative;
    display: flex;
    align-items: center;
    font-size: 22px;
    line-height: 1;
    letter-spacing: 0;
    white-space: nowrap;

    &::before {
      content: "";
      width: 5px;
      height: 22px;
      position: absolute;
      left: 0;
      top: 50%;
      background: var(--text);
      transform: translateY(-50%);
    }
  }
}

.song-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding-right: 4px;
  scrollbar-color: transparent transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 8px;
    background: transparent;
  }

  &:hover {
    scrollbar-color: var(--border) transparent;
  }

  &:hover::-webkit-scrollbar-thumb {
    background: var(--border);
  }
}

.lyric-area {
  flex: 1 1 auto;
  min-height: 0;
  position: relative;
  overflow: auto;
  padding: 24px 24px 72px;
  scrollbar-color: transparent transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 8px;
    background: transparent;
  }

  &:hover {
    scrollbar-color: var(--border) transparent;
  }

  &:hover::-webkit-scrollbar-thumb {
    background: var(--border);
  }
}

.lyric-line {
  width: 100%;
  min-height: 52px;
  border: 0;
  padding: 10px 130px 10px 25px;
  display: block;
  position: relative;
  overflow: hidden;
  background: transparent;
  color: var(--text);
  text-align: left;
  cursor: pointer;
  transition: 0.58s cubic-bezier(0.4, 0, 0.12, 1);

  span {
    position: relative;
    z-index: 1;
    display: block;
    font-size: 20px;
    font-weight: 900;
    line-height: 1.25;
    transition: 0.4s cubic-bezier(0.3, 0, 0.12, 1);
  }

  .line-main {
    display: inline-block;
  }

  .line-translation {
    margin-top: 7px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 800;
    line-height: 1.35;
    opacity: 0.9;
  }

  .hilight {
    width: 100%;
    height: 100%;
    background: var(--text);
    position: absolute;
    z-index: 0;
    top: 0;
    left: 0;
    transform: translateX(-101%);
    transition: 0.55s cubic-bezier(0.3, 0, 0.12, 1);
  }

  &:hover {
    background: var(--soft-hover);
  }

  &.active {
    span {
      color: var(--bg);
      transform-origin: left center;
      transform: scale(1.08);
    }

    .line-translation {
      color: var(--bg);
      opacity: 0.72;
      transform: none;
    }

    .hilight {
      transform: translateX(0);
    }
  }
}

.instrumental-view {
  min-height: 100%;
  padding: 22px 24px 40px;
  display: grid;
  align-content: start;
  justify-items: start;
  color: var(--text);

  h3 {
    margin: 22px 0 12px;
    font-size: 42px;
    line-height: 1;
  }

  p {
    margin: 0 0 10px;
    max-width: 100%;
    overflow: hidden;
    color: var(--text);
    font-size: 22px;
    font-weight: 900;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    color: var(--muted);
    font-size: 13px;
  }
}

.instrumental-mark {
  height: 42px;
  display: inline-flex;
  align-items: end;
  gap: 7px;

  span {
    width: 7px;
    background: var(--text);
    transform-origin: bottom center;
    animation: instrumental-bars 1.1s ease-in-out infinite;
  }

  span:nth-child(1) {
    height: 18px;
  }

  span:nth-child(2) {
    height: 34px;
    animation-delay: 0.12s;
  }

  span:nth-child(3) {
    height: 26px;
    animation-delay: 0.24s;
  }

  span:nth-child(4) {
    height: 42px;
    animation-delay: 0.36s;
  }
}

.song-row {
  width: 100%;
  min-height: 72px;
  display: grid;
  grid-template-columns: 52px 46px minmax(120px, 1fr) minmax(100px, 0.65fr) 76px;
  align-items: center;
  gap: 14px;
  border: 0;
  border-bottom: 1px solid var(--border);
  padding: 8px 14px;
  background: var(--row);
  color: var(--text);
  text-align: left;
  cursor: default;

  &:hover,
  &.active {
    background: var(--row-active);
  }

  img {
    width: 42px;
    height: 42px;
    object-fit: cover;
  }
}

.song-index,
.song-state {
  color: var(--muted);
  font-size: 11px;
  font-weight: 900;
}

.song-name,
.song-artist {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.song-name {
  font-size: 16px;
  font-weight: 900;
}

.song-artist {
  color: var(--muted);
  font-size: 12px;
  font-weight: 800;
}

.playing-bars {
  height: 14px;
  display: inline-flex;
  align-items: end;
  gap: 2px;

  i {
    width: 2px;
    height: 12px;
    background: var(--text);
    animation: bar 0.75s ease-in-out infinite;
  }

  i:nth-child(2) { animation-delay: 0.15s; }
  i:nth-child(3) { animation-delay: 0.3s; }
}

.notice {
  height: 100%;
  display: grid;
  place-items: center;
  color: var(--muted);
  font-weight: 800;
}

.lyric-notice {
  min-height: 180px;
}

.notice.error {
  color: var(--danger);
}

@keyframes bar {
  0%, 100% { height: 4px; }
  50% { height: 14px; }
}

@keyframes instrumental-bars {
  0%, 100% { transform: scaleY(0.45); }
  50% { transform: scaleY(1); }
}

@media (max-width: 1180px) and (min-width: 861px) {
  .music-page {
    padding-inline: 30px;
  }

  .player-shell {
    grid-template-columns: 280px minmax(0, 1fr);
    gap: 26px;
  }

  .library-title {
    width: 100%;
    margin-inline: 0;
    padding-left: 22px;
    padding-right: 22px;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 16px;

    h2 {
      min-width: 0;
    }
  }

  .song-row {
    grid-template-columns: 42px 42px minmax(0, 1fr) minmax(90px, 0.5fr);
  }

  .song-state {
    display: none;
  }

  .lyric-line {
    padding-right: 38px;
  }
}

@media (min-width: 861px) and (max-height: 680px) {
  .music-page {
    padding-top: 60px;
    padding-bottom: 24px;
  }

  .titlebar {
    top: 12px;
  }

  .player-shell {
    height: calc(100vh - 84px);
  }

  .player-panel {
    min-height: 0;
    padding: 14px 16px 18px;
    display: grid;
    grid-template-columns: 120px minmax(0, 1fr);
    grid-template-areas:
      "cover meta"
      "cover progress"
      "controls controls"
      "volume volume";
    gap: 10px 16px;
  }

  .cover-wrap {
    grid-area: cover;
    padding: 7px;
    width: 120px;
    align-self: start;
  }

  .corner {
    width: 20px;
    height: 20px;
  }

  .song-meta {
    grid-area: meta;
    margin-top: 0;
    align-self: end;

    h2 {
      margin-bottom: 8px;
      font-size: 20px;
    }
  }

  .progress-block {
    grid-area: progress;
    margin-top: 0;
    align-self: center;
  }

  .controls {
    grid-area: controls;
    padding: 2px 44px 0;
  }

  .control {
    width: 42px;
    height: 42px;
  }

  .control svg {
    width: 42px;
    height: 42px;
  }

  .volume-block {
    grid-area: volume;
  }

  .library-title {
    height: 62px;
    min-height: 62px;
    max-height: 62px;
    flex-basis: 62px;
  }

  .lyric-area,
  .song-list {
    min-height: 0;
  }
}

@media (max-width: 860px) {
  .music-page {
    height: 100vh;
    min-height: 100vh;
    padding: 78px 16px 22px;
    overflow: hidden;
  }

  .titlebar {
    top: 14px;
    left: 16px;
    right: 16px;
    height: auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px 12px;

    h1 {
      margin: 0;
      font-size: 18px;
    }
  }

  .now-playing {
    display: none;
  }

  .theme-toggle {
    grid-column: 2;
    grid-row: 1;
  }

  .player-shell {
    height: calc(100vh - 100px);
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 18px;
    min-height: 0;
  }

  .player-panel {
    min-height: 0;
    padding: 14px 14px 18px;
    display: grid;
    grid-template-columns: 86px minmax(0, 1fr);
    grid-template-areas:
      "cover meta"
      "cover progress"
      "controls controls"
      "volume volume";
    gap: 10px 14px;
  }

  .cover-wrap {
    grid-area: cover;
    padding: 7px;
    align-self: start;
  }

  .corner {
    width: 18px;
    height: 18px;
  }

  .song-meta {
    grid-area: meta;
    margin-top: 0;
    min-width: 0;

    h2 {
      margin-bottom: 7px;
      font-size: 18px;
    }
  }

  .progress-block {
    grid-area: progress;
    align-self: end;
    margin-top: 0;
  }

  .controls {
    grid-area: controls;
    padding: 4px 24px 0;
  }

  .control {
    width: 42px;
    height: 42px;
  }

  .control svg {
    width: 42px;
    height: 42px;
  }

  .volume-block {
    grid-area: volume;
  }

  .library-title {
    width: 100%;
    height: auto;
    min-height: 0;
    max-height: none;
    flex-basis: auto;
    margin: 0 0 10px;
    padding: 14px;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 12px;

    h2 {
      height: 28px;
      font-size: 20px;
    }
  }

  .lyric-area {
    flex: 1 1 auto;
    max-height: none;
    padding: 12px 0 42px;
  }

  .lyric-line {
    min-height: 46px;
    padding: 9px 12px;

    span {
      font-size: 18px;
    }

    .line-translation {
      font-size: 12px;
    }
  }

  .instrumental-view {
    min-height: min(360px, 54vh);
    padding: 18px 12px 32px;

    h3 {
      font-size: 30px;
    }

    p {
      font-size: 18px;
    }
  }

  .song-list {
    flex: 1 1 auto;
    max-height: none;
    padding-right: 0;
  }

  .song-row {
    min-height: 64px;
    grid-template-columns: 34px 42px minmax(0, 1fr);
    gap: 10px;
    padding: 8px 10px;
  }

  .song-artist,
  .song-state {
    display: none;
  }
}
</style>
