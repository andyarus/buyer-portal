<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import {
  Building2,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Info,
  Layers,
  X,
  ArrowRight,
  RotateCcw,
} from '@lucide/vue'
import { money, orderView, scenario, states, sameDocument, snapshot, type Scenario } from './order'
import { ORDER_REQUEST_TIMEOUT_MS } from './timeouts'
import OrderItems from './OrderItems.vue'
import PackageArt from './PackageArt.vue'

const order = shallowRef(snapshot)
const source = ref<'loading' | 'sample' | 'live' | 'offline'>(import.meta.env.DEV ? 'sample' : 'loading')
async function refresh() {
  source.value = 'loading'
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), ORDER_REQUEST_TIMEOUT_MS)
  try {
    const reply = await fetch('/api/orders/' + snapshot.number, {
      signal: controller.signal,
      redirect: 'error',
    })
    if (!reply.ok) throw Error()
    const document = await reply.json()
    if (!sameDocument(document)) throw Error()
    order.value = document
    source.value = 'live'
  } catch {
    source.value = 'offline'
  } finally {
    clearTimeout(timeout)
  }
}

const current = () => scenario(new URL(location.href).searchParams.get('demo')).key
const chosen = ref<Scenario>(current())
const view = computed(() => orderView(order.value, chosen.value))
const customer = computed(() => order.value.payer)
const details = ref<HTMLDialogElement>()
const scenarios = ref<HTMLDialogElement>()
const items = ref<InstanceType<typeof OrderItems>>()
const compactStages = ['Принята', 'Подбор', 'Решение', 'Сборка', 'Отгрузка']
const stages = computed(() => {
  const agreed = chosen.value === 'approved' || view.value.step > 2
  const labels = [
    'Принята',
    'Подбор товаров',
    agreed ? 'Согласовано' : 'Согласование',
    'Подготовка',
    'Отгрузка',
  ]
  return labels.map((label, index) => ({
    label,
    compact: compactStages[index],
    complete: index < view.value.step || chosen.value === 'shipped' || (agreed && index === 2),
  }))
})
type CopyTarget = 'number' | 'payer'
const feedback = ref<{ target: CopyTarget; message: string }>()
let copyTimer = 0
let copyRequest = 0
function clearFeedback() {
  // Ignore clipboard promises that complete after opening or closing the dialog.
  copyRequest++
  clearTimeout(copyTimer)
  feedback.value = undefined
}
function openDetails() {
  clearFeedback()
  details.value?.showModal()
}
async function copy(target: CopyTarget) {
  clearFeedback()
  const request = copyRequest
  let message: string
  try {
    await navigator.clipboard.writeText(target === 'number' ? order.value.number : summary.value)
    message = target === 'number' ? 'Номер скопирован' : 'Реквизиты скопированы'
  } catch {
    message = 'Выделите текст и скопируйте вручную'
  }
  if (request !== copyRequest) return
  feedback.value = { target, message }
  copyTimer = window.setTimeout(clearFeedback, 2000)
}
const summary = computed(() => {
  const c = customer.value
  return [c.name, 'ИНН ' + c.inn, 'КПП ' + c.kpp, c.address, c.email].join('\n')
})
function navigate(key: Scenario) {
  scenarios.value?.close()
  if (chosen.value === key) return
  const url = new URL(location.href)
  if (key === 'matching') url.searchParams.delete('demo')
  else url.searchParams.set('demo', key)
  history.pushState(null, '', url)
  chosen.value = key
}
function back() {
  chosen.value = current()
  scenarios.value?.close()
  details.value?.close()
}
onMounted(() => {
  if (source.value === 'loading') void refresh()
  window.addEventListener('popstate', back)
})
onUnmounted(() => {
  window.removeEventListener('popstate', back)
  clearFeedback()
})
</script>

<template>
  <header class="topbar">
    <div class="wrap bar">
      <div class="brand">
        <svg width="35" height="35" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
          <path d="M1 26V11.5C1 9.6 2.3 8 4.1 7.5L23.2 2v7.7L9 14v10z" />
          <path d="M11.3 29.3V15.8l18.9-5.5c2-.6 4 .9 4 3v13.6l-8.1 2.4V19.8l-6.7 2V31l-8.1 2.4z" />
        </svg>
        Поток
      </div>
      <span class="brand-caption">Кабинет покупателя</span>
      <button
        class="customer-link"
        @click="openDetails"
        aria-haspopup="dialog"
        aria-label="Реквизиты покупателя"
      >
        <span class="customer-icon"><Building2 :size="19" /></span>
        <span class="customer-name">{{ customer.name }}</span><span class="mobile-only">Реквизиты</span>
        <ChevronDown :size="16" />
      </button>
    </div>
  </header>

  <main class="wrap">
    <div class="title-row">
      <div class="number">
        <h1>Заявка №&nbsp;{{ order.number }}</h1>
        <button
          class="icon-button"
          title="Скопировать номер заявки"
          aria-label="Скопировать номер заявки"
          @click="copy('number')"
        >
          <Copy :size="17" />
        </button>
      </div>
      <button
        class="demo-button"
        @click="scenarios?.showModal()"
        aria-haspopup="dialog"
        aria-label="Демо-сценарии"
      >
        <Layers :size="17" /><span>Демо<span class="wide-only">-сценарии</span></span
        ><ChevronDown :size="15" />
      </button>
    </div>

    <div class="summary" :data-step="chosen">
      <section class="progress-card panel" aria-label="Ход обработки" aria-live="polite">
        <PackageArt />
        <div class="status-text">
          <span
            class="state-badge"
            :class="{ success: chosen === 'shipped', attention: chosen === 'review' }"
            >{{ view.badge }}</span
          >
          <template v-if="chosen === 'received'">
            <h2>Получили вашу заявку</h2>
            <p>
              Проверяем все {{ view.items.length }} позиций. Затем подберём товары и уточним цены. Пока от вас
              ничего не требуется.
            </p>
          </template>
          <template v-else-if="chosen === 'matching'">
            <h2>
              Подобрано
              <span class="matched-count"
                ><b>{{ view.matched }} из {{ view.items.length }}</b> позиций</span
              >
            </h2>
            <p>
              Ещё ищем
              <button class="inline-link" @click="items?.showPending()">тройник DN160/110 45°</button>. Пока
              ничего делать не нужно. После подбора попросим согласовать заявку.
            </p>
          </template>
          <template v-else-if="chosen === 'review'">
            <h2>Проверьте предложение</h2>
            <p>Тройник DN160/110 45° недоступен. Согласуйте остальные 9 позиций без него.</p>
            <button class="accept" @click="navigate('approved')">
              Согласовать 9 позиций <ArrowRight :size="16" />
            </button>
          </template>
          <template v-else-if="chosen === 'approved'">
            <h2>Согласовали 9 позиций</h2>
            <p>
              Следующий шаг — оплата по счёту. В демо платить не нужно. Выберите «Подготовка к отгрузке» в
              сценариях, чтобы увидеть следующий этап.
            </p>
          </template>
          <template v-else-if="chosen === 'preparing'">
            <h2>Готовим товары к отгрузке</h2>
            <p>
              Оплату получили. Семь позиций отгрузим за 2–3 рабочих дня, ещё две — за 5–7. От вас ничего не
              требуется.
            </p>
          </template>
          <template v-else>
            <h2>Отгрузили все 9 позиций</h2>
            <p>Согласованные товары переданы в доставку. При получении сверьте количество со счётом.</p>
          </template>
        </div>
        <ol class="steps" aria-label="Этапы заявки">
          <li
            v-for="(stage, i) in stages"
            :key="stage.label"
            :aria-current="i === view.step ? 'step' : undefined"
            :class="{ complete: stage.complete, reached: i <= view.step }"
          >
            <i><Check v-if="stage.complete" :size="13" :stroke-width="3" /></i>
            <span class="stage-label">{{ stage.label }}</span>
            <span class="stage-short" aria-hidden="true">{{ stage.compact }}</span>
          </li>
        </ol>
      </section>

      <section class="invoice panel" aria-label="Счёт и оплата" aria-live="polite">
        <div class="bill-header">
          <span><FileText :size="17" /> Счёт{{ view.invoice ? ' № ' + view.invoice.number : '' }}</span>
          <span v-if="view.payment !== 'none'" class="payment" :class="{ paid: view.payment === 'paid' }">
            {{ view.payment === 'paid' ? 'Оплачен' : 'Не оплачен' }}
          </span>
        </div>
        <template v-if="view.invoice && view.total !== null">
          <div class="amount">{{ money(view.total) }}</div>
          <p v-if="chosen === 'matching'">
            За 9 позиций. Итог может измениться после подбора последнего товара.
          </p>
          <p v-else-if="view.payment === 'paid'">
            За 9 позиций. В исходном счёте указан статус на момент выставления.
          </p>
          <p v-else>За 9 позиций. Тройник DN160/110 45° в сумму счёта не входит.</p>
          <a class="download" :href="view.invoice.url" :download="view.invoice.filename">
            <Download :size="19" />Скачать счёт<span>PDF · 78 КБ</span>
          </a>
        </template>
        <template v-else>
          <h2>Счёт ещё не выставлен</h2>
          <p>Здесь появятся сумма и PDF, когда поставщик подтвердит цены.</p>
        </template>
        <small><Info :size="14" />Учебный счёт, не для оплаты</small>
      </section>
    </div>

    <OrderItems ref="items" :key="chosen" :view="view" />
    <footer :aria-busy="source === 'loading'">
      <span>Поток <span class="footer-sep">/</span> Кабинет покупателя</span>
      <span v-if="source === 'offline'" role="status"
        >Показана копия заявки. <button class="inline-link" @click="refresh">Обновить</button></span
      >
      <span v-else>Учебные данные · Демо</span>
    </footer>
  </main>

  <dialog ref="details" aria-labelledby="payer-title" @close="clearFeedback" @click.self="details?.close()">
    <section class="modal">
      <button class="close icon-button" aria-label="Закрыть" autofocus @click="details?.close()">
        <X />
      </button>
      <h2 id="payer-title">Покупатель и плательщик</h2>
      <h3>{{ customer.name }}</h3>
      <dl>
        <dt>ИНН</dt>
        <dd>{{ customer.inn }}</dd>
        <dt>КПП</dt>
        <dd>{{ customer.kpp }}</dd>
        <dt>Адрес</dt>
        <dd>{{ customer.address }}</dd>
        <dt>Эл. почта</dt>
        <dd>{{ customer.email }}</dd>
      </dl>
      <p>{{ customer.note }}</p>
      <button class="download" @click="copy('payer')"><Copy :size="17" />Скопировать реквизиты</button>
      <span v-if="feedback?.target === 'payer'" role="status" class="feedback">{{ feedback.message }}</span>
    </section>
  </dialog>
  <dialog ref="scenarios" aria-labelledby="scenarios-title" @click.self="scenarios?.close()">
    <section class="modal">
      <button class="close icon-button" aria-label="Закрыть" autofocus @click="scenarios?.close()">
        <X />
      </button>
      <h2 id="scenarios-title">Демо-сценарии</h2>
      <p>Посмотрите, как меняется заявка. Выбор влияет только на вашу страницу.</p>
      <div class="scenario-list">
        <button
          v-for="(s, i) in states"
          :key="s.key"
          :aria-pressed="chosen === s.key"
          @click="navigate(s.key)"
        >
          <span class="scenario-n">{{ i + 1 }}</span>
          <span
            >{{ s.title }}<small>{{ s.caption }}</small></span
          >
          <Check v-if="chosen === s.key" :size="19" />
        </button>
      </div>
      <button v-if="chosen !== 'matching'" class="reset" @click="navigate('matching')">
        <RotateCcw :size="15" />Вернуть исходную заявку
      </button>
    </section>
  </dialog>
  <span v-if="feedback?.target === 'number'" role="status" class="toast">{{ feedback.message }}</span>
</template>
