<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Check, Search, X, ArrowRight, Clock3, SearchX, Truck } from '@lucide/vue'
import { filterItems, money, type Filter, type orderView } from './order'
import ProductArt from './ProductArt.vue'

const props = defineProps<{ view: ReturnType<typeof orderView> }>()
const filter = ref<Filter>('all')
const query = ref('')
const section = ref<HTMLElement>()
const filters = computed(
  () =>
    [
      { key: 'all', label: 'Все', count: props.view.items.length },
      { key: 'matched', label: 'Подобраны', count: props.view.matched },
      { key: 'pending', label: props.view.pendingLabel, count: props.view.remaining },
    ] as const,
)
const visible = computed(() => filterItems(props.view.items, filter.value, query.value))
function reset(to: Filter) {
  filter.value = to
  query.value = ''
}
async function showPending() {
  reset('pending')
  await nextTick()
  section.value?.focus({ preventScroll: true })
  section.value?.scrollIntoView({ block: 'start' })
}
defineExpose({ showPending })
const title = (name: string) => name.replace(/(\d) (мм|м)(?![а-я])/gu, '$1\u00a0$2')
const eta = (s: string) => s.replace(/ после оплаты$/, '').replace(/(\d)-(\d)/, '$1–$2')
</script>

<template>
  <section ref="section" class="products panel" aria-labelledby="goods-title" tabindex="-1">
    <div class="tools">
      <h2 id="goods-title">Позиции заявки</h2>
      <div role="group" aria-label="Показать позиции" class="filters">
        <button v-for="f in filters" :key="f.key" :aria-pressed="filter === f.key" @click="filter = f.key">
          {{ f.label }} <span>{{ f.count }}</span>
        </button>
      </div>
      <div class="search-box">
        <Search :size="17" />
        <input
          v-model="query"
          type="search"
          placeholder="Название или артикул"
          aria-label="Поиск по названию или артикулу"
          @keydown.esc="query = ''"
        />
        <button v-if="query" class="icon-button" aria-label="Очистить поиск" @click.prevent="query = ''">
          <X :size="16" />
        </button>
      </div>
    </div>
    <div class="sr-only" role="status">Показано позиций — {{ visible.length }}</div>
    <table v-if="visible.length" aria-label="Запрошенные товары и предложения поставщика">
      <colgroup>
        <col class="n-col" />
        <col class="client-col" />
        <col class="link-col" />
        <col class="supplier-col" />
        <col class="qty-col" />
        <col class="price-col" />
        <col class="sum-col" />
        <col class="date-col" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">№</th>
          <th scope="col">Ваша заявка</th>
          <th aria-label="Сопоставление"></th>
          <th scope="col">Предложение поставщика</th>
          <th class="numeric" scope="col">Кол-во</th>
          <th class="numeric" scope="col">Цена за шт.</th>
          <th class="numeric" scope="col">Сумма</th>
          <th scope="col" class="shipping">
            <span><Truck :size="16" /> Отгрузка</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in visible" :key="item.id" :class="{ unmatched: item.status === 'pending' }">
          <td class="idx">{{ item.id }}</td>
          <th class="client" scope="row">
            <div class="client-side">
              <div class="piece"><ProductArt :id="item.id" /></div>
              <div>
                <small class="mobile-label">Ваша заявка · № {{ item.id }}</small
                >{{ title(item.clientName) }}
              </div>
            </div>
          </th>
          <td class="pair"><ArrowRight :size="16" /></td>
          <td class="supplier">
            <small class="mobile-label">Предложение поставщика</small>
            <template v-if="item.supplierName">
              {{ title(item.supplierName) }}<small>{{ item.supplierSku }}</small>
            </template>
            <template v-else>
              <span class="pending"
                ><Clock3 :size="14" />{{ view.closed ? 'Без предложения' : 'Ожидает подбора' }}</span
              >
              <small>{{ view.closed ? 'Не входит в счёт' : 'Цена и срок пока неизвестны' }}</small>
            </template>
          </td>
          <td class="numeric quantity">
            <small class="mobile-label">Кол-во</small>{{ item.quantity }} {{ item.unit }}
          </td>
          <td class="numeric price">
            <small class="mobile-label">Цена за шт.</small
            >{{ item.unitPriceKopecks === null ? '—' : money(item.unitPriceKopecks) }}
          </td>
          <td class="numeric sum">
            <small class="mobile-label">Сумма</small
            >{{ item.lineTotalKopecks === null ? '—' : money(item.lineTotalKopecks) }}
          </td>
          <td class="shipping">
            <span class="mobile-label"><Truck :size="16" />Отгрузка</span>
            <span v-if="view.key === 'shipped' && item.status === 'matched'" class="sent"
              ><Check :size="15" />Отгружено</span
            >
            <div v-else-if="item.shippingEta">{{ eta(item.shippingEta) }} <small>после оплаты</small></div>
            <span v-else>{{ view.closed ? 'Не запланирована' : 'Уточняется' }}</span>
          </td>
        </tr>
      </tbody>
    </table>
    <div v-else class="no-results">
      <SearchX :size="28" />
      <h3>{{ query ? 'Ничего не найдено' : 'В этой группе пока нет товаров' }}</h3>
      <button class="inline-link" @click="reset('all')">Показать все позиции</button>
    </div>
    <div class="bottom-line">
      <span>Показано {{ visible.length }} из {{ view.items.length }}</span>
      <div v-if="view.total !== null">
        По заявке за {{ view.matched }} позиций <strong>{{ money(view.total) }}</strong>
      </div>
      <div v-else>Итог будет известен после подбора</div>
    </div>
  </section>
</template>
