<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import api from '@/services/api.js'

const orders = ref([])
const forceUpdate = ref(0)
const timerInterval = ref(null)
const orderInterval = ref(null)
const fetchError = ref('')
const refreshing = ref(false)
const isLoading = ref(true)

// Track checked items per table card (local frontend state)
const checkedItems = ref({})
const completingOrder = ref({})

const fetchActiveOrders = async () => {
  refreshing.value = true
  try {
    const res = await api.get('/order_item/kitchen_order')
    const allItems = res.data
    fetchError.value = ''

    // Group by table (or order_id as fallback if no table)
    const grouped = allItems.reduce((acc, item) => {
      const key = item.table_id ? `table_${item.table_id}` : `order_${item.order_id}`
      if (!acc[key]) {
        acc[key] = {
          key,
          table_id: item.table_id,
          source: item.table_number ? `TABLE ${String(item.table_number).padStart(2, '0')}` : `ORDER #${item.order_id}`,
          created_at: item.created_at,
          order_items: []
        }
      }
      acc[key].order_items.push(item)
      // Use earliest created_at for timer
      if (item.created_at && (!acc[key].created_at || item.created_at < acc[key].created_at)) {
        acc[key].created_at = item.created_at
      }
      return acc
    }, {})

    const newOrders = Object.values(grouped)

    // Init checked state for new cards, preserve existing
    for (const order of newOrders) {
      if (!checkedItems.value[order.key]) {
        checkedItems.value[order.key] = {}
      }
    }

    // Clean up checked items for cards no longer present
    const activeKeys = new Set(newOrders.map(o => o.key))
    for (const key of Object.keys(checkedItems.value)) {
      if (!activeKeys.has(key)) {
        delete checkedItems.value[key]
      }
    }

    orders.value = newOrders
  } catch (err) {
    console.error(err)
    fetchError.value = `${err.response?.status || 'Network'}: ${err.response?.data?.detail || err.message}`
  } finally {
    refreshing.value = false
    isLoading.value = false
  }
}

const toggleItem = (orderKey, itemId) => {
  if (!checkedItems.value[orderKey]) {
    checkedItems.value[orderKey] = {}
  }
  checkedItems.value[orderKey][itemId] = !checkedItems.value[orderKey][itemId]
}

const isChecked = (orderKey, itemId) => {
  return !!checkedItems.value[orderKey]?.[itemId]
}

const hasChecked = (order) => {
  return order.order_items.some(item => isChecked(order.key, item.id))
}

const completeOrder = async (index) => {
  const order = orders.value[index]
  const checked = checkedItems.value[order.key] || {}
  const checkedIds = order.order_items.filter(item => checked[item.id]).map(item => item.id)

  if (checkedIds.length === 0) return

  completingOrder.value[order.key] = true
  try {
    await api.patch('/order_item/kitchen_done', { item_ids: checkedIds })

    // Remove finished items from local card
    const remaining = order.order_items.filter(item => !checked[item.id])
    if (remaining.length === 0) {
      orders.value.splice(index, 1)
      delete checkedItems.value[order.key]
    } else {
      order.order_items = remaining
      for (const id of checkedIds) {
        delete checkedItems.value[order.key][id]
      }
    }
  } catch (err) {
    console.error(err)
  } finally {
    delete completingOrder.value[order.key]
  }
}

const getElapsedSeconds = (time) => {
  if (!time) return 0
  return Math.floor((Date.now() - new Date(time).getTime()) / 1000)
}

const formatTimer = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`

onMounted(() => {
  fetchActiveOrders()
  timerInterval.value = setInterval(() => { forceUpdate.value++ }, 1000)
  orderInterval.value = setInterval(fetchActiveOrders, 5000)
})

onUnmounted(() => {
  clearInterval(timerInterval.value)
  clearInterval(orderInterval.value)
})
</script>

<template>
  <div class="bg-slate-50 min-h-screen p-4 sm:p-6">
    <div v-if="isLoading" class="flex justify-center items-center h-[60vh]">
      <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
    </div>
    <template v-else>
    <div class="flex flex-wrap gap-6">
      <div v-for="(order, index) in orders" :key="order.key" class="flex flex-col w-full md:w-[340px] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden shrink-0 h-fit max-h-[85vh]">

        <div class="px-5 py-4 flex justify-between items-center transition-colors duration-500"
             :class="[getElapsedSeconds(order.created_at) > 600 ? 'bg-red-600' : 'bg-[#ff7b00]']">
          <span class="text-white font-black text-xl uppercase tracking-tighter">{{ order.source }}</span>
          <div class="bg-black/20 px-3 py-1 rounded text-white font-mono font-bold">
            <span :key="forceUpdate">{{ formatTimer(getElapsedSeconds(order.created_at)) }}</span>
          </div>
        </div>

        <div class="p-5 flex-1 space-y-4 overflow-y-auto">
          <div v-for="item in order.order_items" :key="item.id"
               class="border-b border-dashed border-slate-100 pb-3 last:border-0 cursor-pointer select-none transition-opacity"
               :class="isChecked(order.key, item.id) ? 'opacity-40' : ''"
               @click="toggleItem(order.key, item.id)">
            <div class="flex items-start gap-3">
              <div class="flex items-center gap-2">
                <div class="size-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors"
                     :class="isChecked(order.key, item.id) ? 'bg-green-500 border-green-500' : 'border-slate-300'">
                  <span v-if="isChecked(order.key, item.id)" class="material-symbols-outlined text-white text-sm">check</span>
                </div>
                <span class="bg-slate-100 text-slate-900 font-black px-2 py-1 rounded-lg text-lg">{{ item.quantity }}x</span>
              </div>
              <div class="flex-1">
                <p class="text-base font-bold uppercase" :class="isChecked(order.key, item.id) ? 'line-through text-slate-400' : ''">{{ item.name }}</p>
                <div v-if="item.add_ons && typeof item.add_ons === 'object' && Object.keys(item.add_ons).length > 0" class="flex flex-wrap gap-1 mt-1">
                  <span v-for="(price, name) in item.add_ons" :key="name" class="text-[10px] font-black bg-blue-50 text-blue-500 px-1.5 py-0.5 rounded border border-blue-100 uppercase">
                    + {{ name }}
                  </span>
                </div>
                <p v-if="item.notes" class="text-xs text-orange-400 font-bold italic mt-1">* {{ item.notes }}</p>
              </div>
            </div>
          </div>
        </div>

        <div class="p-4 bg-slate-50 flex justify-center border-t border-slate-100">
          <button @click="completeOrder(index)"
                  :disabled="!hasChecked(order) || completingOrder[order.key]"
                  class="w-2/3 py-3 rounded-xl font-black text-xs uppercase transition-all flex items-center justify-center gap-2"
                  :class="[!hasChecked(order) || completingOrder[order.key] ? 'bg-slate-300 text-slate-400 cursor-not-allowed' : 'bg-[#ff7b00] text-white shadow-lg shadow-orange-500/30 hover:brightness-110 active:scale-95']">
            <span v-if="completingOrder[order.key]" class="animate-spin size-4 border-2 border-white/30 border-t-white rounded-full"></span>
            {{ completingOrder[order.key] ? 'Processing...' : 'Done' }}
          </button>
        </div>
      </div>
    </div>
    <div v-if="orders.length === 0" class="flex flex-col items-center justify-center h-[60vh] text-slate-400 gap-2">
      <span class="material-symbols-outlined text-5xl">restaurant</span>
      <p class="italic">No active orders at the moment.</p>
      <p v-if="fetchError" class="text-red-400 text-sm font-mono">{{ fetchError }}</p>
    </div>
    </template>
  </div>
</template>
