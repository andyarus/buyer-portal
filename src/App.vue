<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

type Health = {
  ok: true
  database: 'postgresql'
  version: string
  time: string
  environment: 'local' | 'netlify' | 'netlify-dev'
}
type Probe = { id: string; createdAt: string }

const key = 'probe.last-id'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const messages = {
  connecting: 'Проверяем соединение с базой…',
  ready: 'База доступна. Запись ещё не проверяли.',
  offline: 'Нет связи с базой. Повторите проверку подключения.',
  restoring: 'Ищем последнюю запись в базе…',
  restored: 'Последняя запись найдена в базе.',
  writing: 'Отправляем новую запись…',
  reading: 'Сверяем ответ с записью в базе…',
  verified: 'Запись и чтение прошли успешно. Данные совпадают.',
  expired: 'Срок хранения записи истёк. Можно создать новую.',
  mismatch: 'Ответы сервера не совпадают. Проверьте запись ещё раз.',
  failed: 'Проверку не удалось завершить. Повторите попытку.',
  limited: 'Слишком много запросов. Подождите немного и повторите.',
  insecure: 'Чтобы создать идентификатор, откройте стенд по HTTPS или на localhost.',
}
type Phase = keyof typeof messages
const phase = ref<Phase>('connecting')
const health = ref<Health>()
const probe = ref<Probe>()
const lastId = ref('')
const stored = ref(true)
const busy = computed(() => ['connecting', 'restoring', 'writing', 'reading'].includes(phase.value))
const problem = computed(() => ['offline', 'failed', 'limited', 'mismatch', 'insecure'].includes(phase.value))
const environment = computed(() => {
  if (!health.value) return 'Среда не определена'
  if (health.value.environment === 'netlify-dev') return 'Netlify Dev'
  return health.value.environment === 'netlify' ? 'Netlify' : 'Локально'
})

function date(iso: string) {
  return new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}

async function request(path: string, body?: { id: string }) {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 21000)
  try {
    const response = await fetch('/api/' + path, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      signal: abort.signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!response.ok) throw response
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

function remember(id: string) {
  lastId.value = id
  try {
    localStorage.setItem(key, id)
    stored.value = true
  } catch {
    stored.value = false
  }
}

function valid(row: unknown, id: string): row is Probe {
  if (!row || typeof row !== 'object') return false
  return 'id' in row && row.id === id && 'createdAt' in row &&
    typeof row.createdAt === 'string' && Number.isFinite(Date.parse(row.createdAt))
}

async function readBack(id: string, written?: Probe) {
  phase.value = written ? 'reading' : 'restoring'
  let row: unknown
  try {
    row = await request('probes/' + id)
  } catch (error) {
    if (!(error instanceof Response) || error.status !== 404) throw error
    lastId.value = ''
    try {
      if (localStorage.getItem(key) === id) localStorage.removeItem(key)
    } catch { stored.value = false }
    phase.value = 'expired'
    return
  }
  if (!valid(row, id) || (written && written.createdAt !== row.createdAt)) {
    phase.value = 'mismatch'
    return
  }
  probe.value = row
  phase.value = written ? 'verified' : 'restored'
}

function fail(error: unknown) {
  if (error instanceof Response && error.status === 429) {
    phase.value = 'limited'
  } else if (!health.value || (error instanceof Response && error.status === 503)) {
    health.value = undefined
    phase.value = 'offline'
  } else {
    phase.value = 'failed'
  }
}

async function connect() {
  phase.value = 'connecting'
  health.value = undefined
  probe.value = undefined
  try {
    const data = await request('health')
    if (data?.ok !== true || data.database !== 'postgresql' ||
        !['local', 'netlify', 'netlify-dev'].includes(data.environment) ||
        typeof data.version !== 'string' || !Number.isFinite(Date.parse(data.time))) {
      throw new Error('Unexpected health response')
    }
    health.value = data
    if (lastId.value) await readBack(lastId.value)
    else phase.value = 'ready'
  } catch (error) {
    fail(error)
  }
}

async function write() {
  if (!globalThis.crypto?.randomUUID) {
    phase.value = 'insecure'
    return
  }
  phase.value = 'writing'
  probe.value = undefined
  try {
    const id = crypto.randomUUID()
    const written = await request('probes', { id })
    if (!valid(written, id)) {
      phase.value = 'mismatch'
      return
    }
    remember(id)
    await readBack(id, written)
  } catch (error) {
    fail(error)
  }
}

onMounted(() => {
  try {
    const id = localStorage.getItem(key) ?? ''
    if (uuid.test(id)) lastId.value = id
  } catch { stored.value = false }
  void connect()
})
</script>

<template>
  <main>
    <header>
      <div class="brand">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="1" y="1" width="22" height="22" rx="6" fill="currentColor" stroke="none" />
          <path stroke="white" d="M5 12h3l2-5 4 10 2-5h3" />
        </svg>
        Тестовый стенд
      </div>
      <span class="environment">{{ environment }}</span>
    </header>
    <h1>Проверка подключения</h1>
    <p class="lead">Сервер сохранит случайный идентификатор в базе, затем прочитает запись и сверит данные.</p>
    <section aria-label="Состояние подключения">
      <ol class="stack" aria-label="Путь запроса">
        <li>
          <svg viewBox="0 0 28 28" aria-hidden="true">
            <rect x="3" y="4" width="22" height="16" rx="2" />
            <path d="M10 24h8M14 20v4M3 8h22" />
          </svg>
          <strong>Vue 3</strong>
          <span>Интерфейс</span>
        </li>
        <li>
          <svg viewBox="0 0 28 28" aria-hidden="true">
            <rect x="3" y="4" width="22" height="8" rx="2" />
            <rect x="3" y="16" width="22" height="8" rx="2" />
            <path d="M7 8h.3M7 20h.3M17 8h4M17 20h4" />
          </svg>
          <strong>Fastify</strong>
          <span>API</span>
        </li>
        <li>
          <svg viewBox="0 0 28 28" aria-hidden="true">
            <ellipse cx="14" cy="7" rx="10" ry="4" />
            <path d="M4 7v14a10 4 0 0 0 20 0V7M4 14a10 4 0 0 0 20 0" />
          </svg>
          <strong>PostgreSQL</strong>
          <span>{{ health ? 'Версия ' + health.version : 'База данных' }}</span>
        </li>
      </ol>
      <div class="result" aria-live="polite" aria-atomic="true">
        <div class="status" :class="{ problem, busy }">
          <span class="dot" aria-hidden="true"></span>
          {{ messages[phase] }}
        </div>
        <dl v-if="probe">
          <dt>Идентификатор</dt>
          <dd><code>{{ probe.id }}</code></dd>
          <dt>Дата записи</dt>
          <dd><time :datetime="probe.createdAt">{{ date(probe.createdAt) }}</time></dd>
        </dl>
        <p v-if="!stored" class="note">Хранилище браузера недоступно. При перезагрузке страницу придётся проверить заново.</p>
      </div>
      <div class="actions">
        <button type="button" :disabled="busy" @click="health ? write() : connect()">
          {{ !health && !busy ? 'Повторить подключение' : 'Проверить запись' }}
        </button>
        <button v-if="health" type="button" class="secondary" :disabled="busy" @click="connect">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-2-5.3L20 9m0-6v6h-6" />
          </svg>
          Обновить статус
        </button>
      </div>
    </section>
    <footer v-if="health">Последняя проверка связи <time :datetime="health.time">{{ date(health.time) }}</time></footer>
  </main>
</template>
