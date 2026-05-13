<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api.js'
import { useCacheStore } from '@/stores/cache.js'

const cache = useCacheStore()
const businessStats = ref([])
const itemPerformance = ref([])
const loading = ref(false)
const activeFilter = ref('today')
const showDeleteConfirm = ref(false)
const deleteFilter = ref('today')
const deleting = ref(false)

const formatDate = (d) => {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const getFilterRange = (filter) => {
  const now = new Date()
  let start, end
  end = formatDate(now)

  if (filter === 'today') {
    start = end
  } else if (filter === '7days') {
    const d = new Date(now)
    d.setDate(d.getDate() - 6)
    start = formatDate(d)
  } else if (filter === '30days') {
    const d = new Date(now)
    d.setDate(d.getDate() - 29)
    start = formatDate(d)
  } else {
    start = null
    end = null
  }
  return { start, end }
}

const fetchDataFromApi = async () => {
  try {
    const [statsRes, perfRes] = await Promise.all([
      api.get('/daily_business_stats/all'),
      api.get('/daily_item_performance/all')
    ])
    businessStats.value = statsRes.data || []
    itemPerformance.value = perfRes.data || []
    cache.set('businessStats', businessStats.value)
    cache.set('itemPerformance', itemPerformance.value)
  } catch (err) {
    console.error('Failed to fetch statistics:', err)
  }
}

const fetchData = async (force = false) => {
  const cachedStats = cache.get('businessStats')
  const cachedPerf = cache.get('itemPerformance')

  if (!force && cachedStats && cachedPerf) {
    businessStats.value = cachedStats
    itemPerformance.value = cachedPerf
    loading.value = false
    if (!cache.isFresh('businessStats')) fetchDataFromApi()
    return
  }
  loading.value = true
  await fetchDataFromApi()
  loading.value = false
}

const filteredStats = computed(() => {
  if (activeFilter.value === 'all') return businessStats.value

  const { start, end } = getFilterRange(activeFilter.value)
  if (!start || !end) return businessStats.value

  return businessStats.value.filter(s => s.date >= start && s.date <= end)
})

const filteredPerformance = computed(() => {
  if (activeFilter.value === 'all') return itemPerformance.value

  const { start, end } = getFilterRange(activeFilter.value)
  if (!start || !end) return itemPerformance.value

  return itemPerformance.value.filter(p => p.date >= start && p.date <= end)
})

const totalRevenue = computed(() => filteredStats.value.reduce((sum, s) => sum + Number(s.total_revenue || 0), 0))
const totalOrders = computed(() => filteredStats.value.reduce((sum, s) => sum + (s.total_orders || 0), 0))
const totalCustomers = computed(() => filteredStats.value.reduce((sum, s) => sum + (s.total_customers || 0), 0))

const topMenuItems = computed(() => {
  const map = {}
  filteredPerformance.value.forEach(p => {
    const id = p.menu_item?.id || p.menu_item_id
    const name = p.menu_item?.name || 'Unknown'
    if (!map[id]) {
      map[id] = { id, name, quantity: 0, revenue: 0 }
    }
    map[id].quantity += p.quantity_sold || 0
    map[id].revenue += Number(p.gross_revenue || 0)
  })
  return Object.values(map).sort((a, b) => b.quantity - a.quantity).slice(0, 10)
})

const handleDelete = async () => {
  let start, end
  if (deleteFilter.value === 'all') {
    start = '2000-01-01'
    end = '2099-12-31'
  } else {
    const range = getFilterRange(deleteFilter.value)
    start = range.start
    end = range.end
  }
  if (!start || !end) return

  deleting.value = true
  try {
    await Promise.all([
      api.delete(`/daily_business_stats/range?start_date=${start}&end_date=${end}`),
      api.delete(`/daily_item_performance/range?start_date=${start}&end_date=${end}`)
    ])
    showDeleteConfirm.value = false
    cache.invalidate('businessStats', 'itemPerformance')
    await fetchData(true)
  } catch (err) {
    console.error('Delete failed:', err)
    alert('Failed to delete: ' + (err.response?.data?.detail || 'Server error'))
  } finally {
    deleting.value = false
  }
}

onMounted(fetchData)
</script>

<template>
  <main class="bg-staff-bg min-h-screen p-4 md:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Statistics</h1>
          <p class="text-sm text-slate-500 mt-0.5">Manage your overall restaurant performance</p>
        </div>
        <button @click="showDeleteConfirm = true" class="flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 text-red-500 hover:bg-red-50 text-sm font-bold transition-colors">
          <span class="material-symbols-outlined text-lg">delete_sweep</span>
          Delete Data
        </button>
      </div>

      <!-- Filters -->
      <div class="flex flex-wrap items-center gap-2 mb-6">
        <button v-for="f in [{key:'today',label:'Today'},{key:'7days',label:'Last 7 Days'},{key:'30days',label:'Last 30 Days'},{key:'all',label:'All Time'}]" :key="f.key"
          @click="activeFilter = f.key"
          :class="activeFilter === f.key ? 'bg-staff-primary text-white shadow-lg' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'"
          class="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all">
          {{ f.label }}
        </button>
      </div>

      <div v-if="loading" class="flex justify-center py-20">
        <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
      </div>

      <template v-else>
        <!-- Summary Cards -->
        <div class="grid grid-cols-3 gap-4 mb-8">
          <div class="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total Revenue</p>
            <p class="text-2xl font-black text-slate-900">{{ totalRevenue.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}</p>
          </div>
          <div class="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total Orders</p>
            <p class="text-2xl font-black text-slate-900">{{ totalOrders.toLocaleString() }}</p>
          </div>
          <div class="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total Customers</p>
            <p class="text-2xl font-black text-slate-900">{{ totalCustomers.toLocaleString() }}</p>
          </div>
        </div>

        <!-- Daily Breakdown Table -->
        <div class="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 mb-8">
          <h3 class="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">Daily Breakdown</h3>
          <div v-if="filteredStats.length === 0" class="text-center py-8 text-slate-400 text-sm">No data available</div>
          <div v-else class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-100">
                  <th class="text-left py-3 px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date</th>
                  <th class="text-right py-3 px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Revenue</th>
                  <th class="text-right py-3 px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Orders</th>
                  <th class="text-right py-3 px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Customers</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="s in [...filteredStats].sort((a, b) => b.date.localeCompare(a.date))" :key="s.date" class="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                  <td class="py-3 px-2 font-bold text-slate-700">{{ s.date }}</td>
                  <td class="py-3 px-2 text-right font-bold text-slate-900">{{ Number(s.total_revenue || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}</td>
                  <td class="py-3 px-2 text-right text-slate-600">{{ s.total_orders || 0 }}</td>
                  <td class="py-3 px-2 text-right text-slate-600">{{ s.total_customers || 0 }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Top 10 Menu Items -->
        <div class="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <h3 class="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">Top 10 Popular Menu</h3>
          <div v-if="topMenuItems.length === 0" class="text-center py-8 text-slate-400 text-sm">No data available</div>
          <div v-else class="space-y-3">
            <div v-for="(item, i) in topMenuItems" :key="item.id" class="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors">
              <div :class="i < 3 ? 'bg-[#ff7b00] text-white' : 'bg-slate-100 text-slate-600'" class="size-8 rounded-lg flex items-center justify-center font-black text-sm shrink-0">
                {{ i + 1 }}
              </div>
              <div class="flex-1 min-w-0">
                <p class="font-bold text-slate-800 text-sm truncate">{{ item.name }}</p>
                <p class="text-[10px] text-slate-400 font-bold">{{ item.revenue.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }} revenue</p>
              </div>
              <div class="text-right shrink-0">
                <p class="font-black text-slate-900 text-lg">{{ item.quantity }}</p>
                <p class="text-[9px] text-slate-400 font-bold uppercase">sold</p>
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- Delete Modal -->
      <div v-if="showDeleteConfirm" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
          <div class="flex items-center gap-3 mb-4">
            <div class="p-2 bg-red-50 rounded-xl">
              <span class="material-symbols-outlined text-red-500 text-2xl">warning</span>
            </div>
            <div>
              <h3 class="font-bold text-slate-900 text-lg">Delete Statistics Data</h3>
              <p class="text-xs text-slate-400">This action cannot be undone</p>
            </div>
          </div>

          <div class="space-y-3 mb-6">
            <div class="flex flex-wrap gap-2">
              <button v-for="f in [{key:'today',label:'Today'},{key:'7days',label:'Last 7 Days'},{key:'30days',label:'Last 30 Days'},{key:'all',label:'All Data'}]" :key="f.key"
                @click="deleteFilter = f.key"
                :class="deleteFilter === f.key ? 'bg-red-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all">
                {{ f.label }}
              </button>
            </div>
            <p v-if="deleteFilter === 'all'" class="text-xs text-red-400 font-bold">This will permanently delete ALL statistics data.</p>
          </div>

          <div class="flex gap-3">
            <button @click="showDeleteConfirm = false" :disabled="deleting" class="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 transition-colors">Cancel</button>
            <button @click="handleDelete" :disabled="deleting" class="flex-1 py-3 rounded-xl bg-red-500 text-white font-bold text-sm hover:bg-red-600 transition-colors flex items-center justify-center gap-2">
              <span v-if="deleting" class="animate-spin size-4 border-2 border-white/30 border-t-white rounded-full"></span>
              {{ deleting ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>
