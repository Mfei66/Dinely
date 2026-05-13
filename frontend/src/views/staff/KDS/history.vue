<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import api from '@/services/api.js'

const historyOrders = ref([])
const loading = ref(true)
const refreshing = ref(false)
const searchQuery = ref('')
const refreshInterval = ref(null)

const fetchHistory = async (isRefresh = false) => {
  if (isRefresh) {
    refreshing.value = true
  } else {
    loading.value = true
  }
  try {
    const res = await api.get('/order/history')
    historyOrders.value = res.data || []
  } catch (err) {
    console.warn("Failed to fetch order history:", err)
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const filteredHistory = computed(() => {
  if (!searchQuery.value) return historyOrders.value
  const q = searchQuery.value.toLowerCase()
  return historyOrders.value.filter(order =>
    (order.order_number && order.order_number.toString().includes(q)) ||
    order.id.toString().includes(q) ||
    (order.order_items || []).some(i => i.name.toLowerCase().includes(q))
  )
})

onMounted(() => {
  fetchHistory()
  refreshInterval.value = setInterval(() => fetchHistory(true), 5000)
})

onUnmounted(() => {
  clearInterval(refreshInterval.value)
})
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 py-6 md:py-10 text-slate-900 antialiased">

    <div v-if="loading && !refreshing" class="flex justify-center items-center h-[60vh]">
      <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
    </div>
    <template v-else>

    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-8 md:mb-12">
      <div class="text-left">
        <div class="flex items-center gap-2">
          <h1 class="text-2xl md:text-2xl text-[#ff7b00] font-black tracking-tight uppercase">Order History</h1>
        </div>
        <p class="text-slate-400 font-bold text-[10px] md:text-xs uppercase tracking-[0.2em] mt-1">Last 10 Completed Orders</p>
      </div>

      <div class="relative w-full lg:w-96 group">
        <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors">search</span>
        <input v-model="searchQuery" type="text" placeholder="Search Ref # or Menu..." class="w-full pl-12 pr-4 py-3 md:py-4 bg-white border border-slate-200 rounded-2xl shadow-sm outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-bold text-sm" />
      </div>
    </div>

    <div class="space-y-6">
      <div v-for="order in filteredHistory" :key="order.id"
        class="bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col md:flex-row">

        <div class="w-full md:w-56 bg-staff-primary/50 p-6 md:p-8 border-b md:border-b-0 md:border-r flex md:flex-col justify-between items-start">
          <div>
            <span class="text-[10px] font-black text-slate-900 uppercase tracking-widest block mb-1">Order Ref</span>
            <div class="inline-flex items-center justify-center bg-staff-primary text-white px-3 py-1 rounded-lg text-sm font-black mb-4">
              #{{ order.order_number || order.id }}
            </div>
            <div class="hidden md:block">
              <p class="text-[11px] font-bold text-slate-500 uppercase leading-relaxed">
                <span class="flex items-center gap-1.5 mb-1"><span class="material-symbols-outlined text-[14px]">schedule</span> {{ new Date(order.updated_at || order.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) }}</span>
                <span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[14px]">calendar_today</span> {{ new Date(order.updated_at || order.created_at).toLocaleDateString([], {day: '2-digit', month:'short'}) }}</span>
              </p>
            </div>
          </div>
        </div>

        <div class="flex-1 p-6 md:p-8 bg-staff-bg">
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-6">
            <div v-for="item in order.order_items" :key="item.id" class="flex items-start gap-4 group/item">
              <div class="size-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center text-sm font-black shrink-0 border border-orange-100 group-hover/item:scale-110 transition-transform">
                {{ item.quantity }}x
              </div>

              <div class="flex-1 min-w-0">
                <p class="text-sm md:text-base font-black text-slate-800 uppercase tracking-tight leading-none mb-2">
                  {{ item.name }}
                </p>

                <div v-if="item.add_ons && Object.keys(item.add_ons).length" class="flex flex-wrap gap-1.5 mb-2">
                  <span v-for="(val, key) in item.add_ons" :key="key"
                    class="text-[12px] font-black bg-blue-50 text-blue-500 px-2 py-0.5 rounded-md border border-blue-100 uppercase italic">
                    + {{ key }}
                  </span>
                </div>

                <p v-if="item.notes" class="text-[10px] md:text-xs text-orange-400 font-bold italic flex items-center gap-1 bg-orange-50/50 w-fit px-2 py-1 rounded-md">
                    "{{ item.notes }}"
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="filteredHistory.length === 0 && !loading" class="py-20 text-center text-slate-300">
        <span class="material-symbols-outlined text-6xl mb-4">history_toggle_off</span>
        <p class="font-black uppercase tracking-widest">No order history found</p>
      </div>

    </div>
    </template>
  </div>
</template>
