<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffStore } from '../../../stores/staff.js'
import api from '@/services/api'

const router = useRouter()
const staffStore = useStaffStore()
const tables = ref([])
const loading = ref(true)
const refreshing = ref(false)
const showQRModal = ref(false)
const selectedTable = ref(null)

const filterStatus = ref('All')
const filterSeats = ref('All')

const user = ref({
  display_name: localStorage.getItem('display_name') || 'Staff',
  role: localStorage.getItem('role') || 'Cashier'
})

const currentTimeStr = ref('')
const showProfileMenu = ref(false)
const profileRef = ref(null)

const filteredTables = computed(() => {
  return tables.value.filter(t => {
    const matchStatus = filterStatus.value === 'All' || t.status === filterStatus.value
    const matchSeats = filterSeats.value === 'All' || t.seats === Number(filterSeats.value)
    return matchStatus && matchSeats
  })
})

const totalTables = computed(() => tables.value.length)
const availableCount = computed(() => tables.value.filter(t => t.status === 'FREE').length)
const activeCount = computed(() => tables.value.filter(t => t.status !== 'FREE').length)

const seatOptions = computed(() => {
  const seats = tables.value.map(t => t.seats)
  return [...new Set(seats)].sort((a, b) => a - b)
})

const fetchTables = async () => {
  loading.value = true
  try {
    const tableRes = await api.get('/table/all')
    const rawTables = tableRes.data || []

    const statusMap = {
      'free': 'FREE',
      'occupied': 'OCCUPIED',
      'pending': 'PENDING',
      'preparing': 'PREPARING',
      'waiting_for_payment': 'WAITING_FOR_PAYMENT'
    }

    tables.value = rawTables.map(t => {
      const cleanStatus = t.status ? String(t.status).trim().toLowerCase() : 'free'

      return {
        id: t.id,
        number: t.number,
        name: `Table ${t.number.toString().padStart(2, '0')}`,
        seats: t.number_of_seats || 1,
        location: t.location || 'General Zone',
        status: statusMap[cleanStatus] || 'FREE',
        session_token: t.session_token || null,
        qr_token: t.qr_token
      }
    }).sort((a, b) => a.number - b.number)

  } catch (err) {
    console.error('Fetch error:', err)
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const reloadTables = async () => {
  refreshing.value = true
  await fetchTables()
}


const checkoutTable = async (table) => {
  if (table.status === 'WAITING_FOR_PAYMENT') {
    router.push({ name: 'checkout', params: { table_id: table.id } })
  }
}

const closeTable = async (table) => {
  if (!confirm(`Are you sure you want to close ${table.name}?\n\nThis will cancel all pending orders and free the table. Order data will NOT be saved to statistics.`)) return

  try {
    const ordersRes = await api.get(`/order/get_table/${table.id}`)
    const pendingOrders = ordersRes.data || []

    for (const order of pendingOrders) {
      await api.patch(`/order/cancel/${order.id}`)
    }

    await api.patch(`/table/${table.id}`, { status: 'free' })
    await fetchTables()
  } catch (err) {
    console.error('Close table error:', err)
    alert('Failed to close table: ' + (err.response?.data?.detail || 'Server error'))
  }
}

const printQR = (table) => {
  if (!table.qr_token) {
    alert('QR Token not found for this table.')
    return
  }
  selectedTable.value = table
  showQRModal.value = true
  document.body.style.overflow = 'hidden'
}

const closeQRModal = () => {
  showQRModal.value = false
  selectedTable.value = null
  document.body.style.overflow = ''
}

const qrImageUrl = computed(() => {
  if (!selectedTable.value || !selectedTable.value.qr_token) return ''
  const baseUrl = window.location.origin + '/customer'
  const fullUrl = `${baseUrl}?token=${selectedTable.value.qr_token}`
  return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(fullUrl)}`
})

const downloadQRCode = async () => {
  if (!selectedTable.value) return
  try {
    const response = await fetch(qrImageUrl.value)
    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `QR_Code_${selectedTable.value.name.replace(/\s+/g, '_')}.png`
    link.click()
  } catch (err) {
    alert('Failed to download QR Code.')
  }
}

const toggleProfile = () => { showProfileMenu.value = !showProfileMenu.value }
const logout = () => {
  staffStore.switchRole()
  router.push({ name: 'role-select' })
}

const updateTime = () => {
  const now = new Date()
  currentTimeStr.value = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

let timeInterval
let refreshInterval

const handleClickOutside = (e) => {
  if (profileRef.value && !profileRef.value.contains(e.target)) {
    showProfileMenu.value = false
  }
}

onMounted(() => {
  updateTime()
  fetchTables()
  timeInterval = setInterval(updateTime, 60000)
  refreshInterval = setInterval(reloadTables, 5000)

  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  clearInterval(timeInterval)
  clearInterval(refreshInterval)
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div class="h-screen bg-staff-bg font-barlow text-slate-900 antialiased flex flex-col overflow-hidden">
    
    <header class="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shadow-sm z-50">
      <div class="flex items-center gap-6">
        <div class="flex flex-col">
          <h1 class="text-primary text-xl font-bold tracking-tight flex items-center gap-2">
            <span class="material-symbols-outlined text-primary">lunch_dining</span>
            Cashier Display
          </h1>
        </div>
      </div>
       <div class="flex items-center gap-3 sm:gap-4 shrink-0">
        <div class="relative" ref="profileRef">
          <div @click.stop="toggleProfile" class="size-8 sm:size-10 rounded-full border-2 border-[#ff7b00] bg-slate-800 flex items-center justify-center cursor-pointer hover:scale-105 transition active:scale-95">
            <span class="material-symbols-outlined text-white text-lg sm:text-xl">person</span>
          </div>
          <transition name="fade">
            <div v-if="showProfileMenu" class="absolute right-0 mt-3 w-44 sm:w-52 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[100]">
              <div class="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
                <p class="text-sm font-bold text-slate-800 truncate">{{ user.display_name }}</p>
                <div class="flex mt-1">
                  <p class="text-[9px] font-black bg-orange-100 text-[#ff7b00] px-2 py-0.5 rounded-full uppercase tracking-tighter">{{ user.role }}</p>
                </div>
              </div>
              <button @click="logout" class="w-full text-left px-5 py-4 text-sm font-bold text-red-500 hover:bg-red-50 transition-colors flex items-center gap-3">
                <span class="material-symbols-outlined text-lg">logout</span> Logout
              </button>
            </div>
          </transition>
        </div>
       </div>
    </header>

    <div v-if="loading && !refreshing" class="flex-1 flex items-center justify-center bg-staff-bg">
      <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
    </div>

    <main v-else class="flex-1 flex flex-col overflow-hidden bg-staff-bg">
      <div class="px-8 py-6 flex-shrink-0">
        <div class="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div class="flex items-center gap-3">
            <h2 class="text-2xl font-bold text-slate-900 leading-none">Table Management</h2>

          </div>

          <div class="flex items-center gap-3">
            <select v-model="filterStatus" class="bg-white border border-slate-200 text-slate-600 text-xs font-bold px-3 py-2 rounded-lg outline-none focus:ring-2 focus:ring-primary/20 transition cursor-pointer">
              <option value="All">All Status</option>
              <option value="FREE">Available</option>
              <option value="PENDING">Pending</option>
              <option value="PREPARING">Preparing</option>
              <option value="WAITING_FOR_PAYMENT">Waiting for Payment</option>
            </select>

            <select v-model="filterSeats" class="bg-white border border-slate-200 text-slate-600 text-xs font-bold px-3 py-2 rounded-lg outline-none focus:ring-2 focus:ring-primary/20 transition cursor-pointer">
              <option value="All">All Seats</option>
              <option v-for="seat in seatOptions" :key="seat" :value="seat">{{ seat }} Seats</option>
            </select>
          </div>
        </div>
        
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="bg-white rounded-xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
            <div>
              <p class="text-slate-500 text-sm font-medium uppercase tracking-wide">Total Tables</p>
              <p class="text-3xl font-bold text-slate-900 mt-1">{{ totalTables }}</p>
            </div>
            <div class="h-12 w-12 rounded-lg bg-slate-50 flex items-center justify-center text-slate-500">
              <span class="material-symbols-outlined text-2xl">deck</span>
            </div>
          </div>
          <div class="bg-white rounded-xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
            <div>
              <p class="text-slate-500 text-sm font-medium uppercase tracking-wide">Available</p>
              <p class="text-3xl font-bold text-green-600 mt-1">{{ availableCount }}</p>
            </div>
            <div class="h-12 w-12 rounded-lg bg-green-50 flex items-center justify-center text-green-600">
              <span class="material-symbols-outlined text-2xl font-bold">check_circle</span>
            </div>
          </div>
          <div class="bg-white rounded-xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
            <div>
              <p class="text-slate-500 text-sm font-medium uppercase tracking-wide">Active</p>
              <p class="text-3xl font-bold text-orange-600 mt-1">{{ activeCount }}</p>
            </div>
            <div class="h-12 w-12 rounded-lg bg-orange-50 flex items-center justify-center text-orange-600">
              <span class="material-symbols-outlined text-2xl font-bold">group</span>
            </div>
          </div>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-8 pb-8 custom-scrollbar">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          <div
            v-for="table in filteredTables" :key="table.id"
            :class="{
              'border-l-green-500': table.status === 'FREE',
              'border-l-blue-400': table.status === 'PENDING',
              'border-l-orange-500': table.status === 'PREPARING' || table.status === 'OCCUPIED',
              'border-l-amber-500': table.status === 'WAITING_FOR_PAYMENT'
            }"
            class="bg-white rounded-xl shadow-sm border-l-4 border-y border-r border-slate-200 p-5 flex flex-col h-[220px] hover:shadow-md transition-shadow relative overflow-hidden group"
          >
            <div class="flex justify-between items-start mb-4">
              <div>
                <h3 class="text-lg font-bold text-slate-900 leading-none tracking-tight">{{ table.name }}</h3>
                <div class="flex flex-col gap-1 mt-2">
                  <div class="flex items-center gap-1.5 text-slate-500 text-[11px] font-medium">
                    <span class="material-symbols-outlined text-[16px]">chair</span>
                    <span>{{ table.seats }} Seats</span>
                  </div>
                  <div class="flex items-center gap-1.5 text-slate-400 text-[10px] font-medium italic">
                    <span class="material-symbols-outlined text-[14px]">location_on</span>
                    <span>{{ table.location }}</span>
                  </div>
                </div>
              </div>
              <span :class="{
                'bg-green-100 text-green-700': table.status === 'FREE',
                'bg-blue-100 text-blue-700': table.status === 'PENDING',
                'bg-orange-100 text-orange-700': table.status === 'PREPARING' || table.status === 'OCCUPIED',
                'bg-amber-100 text-amber-700': table.status === 'WAITING_FOR_PAYMENT'
              }" class="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wide whitespace-nowrap">
                {{ { FREE: 'Available', PENDING: 'Pending', PREPARING: 'Preparing', WAITING_FOR_PAYMENT: 'Waiting', OCCUPIED: 'Occupied' }[table.status] || table.status }}
              </span>
            </div>

            <!-- Status indicator -->
            <div v-if="table.status === 'PENDING'" class="mb-4">
              <p class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Status</p>
              <div class="flex items-center gap-1.5 mt-0.5">
                <span class="relative flex h-2 w-2">
                  <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                  <span class="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                </span>
                <p class="text-sm font-bold text-blue-600">Customer Joined</p>
              </div>
            </div>

            <div v-else-if="table.status === 'PREPARING' || table.status === 'OCCUPIED'" class="mb-4">
              <p class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Status</p>
              <div class="flex items-center gap-1.5 mt-0.5">
                <span class="relative flex h-2 w-2">
                  <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                  <span class="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
                </span>
                <p class="text-sm font-bold text-orange-600">Preparing</p>
              </div>
            </div>

            <div v-else-if="table.status === 'WAITING_FOR_PAYMENT'" class="mb-4">
              <p class="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Status</p>
              <div class="flex items-center gap-1.5 mt-0.5">
                <span class="material-symbols-outlined text-emerald-500 text-[16px]">check_circle</span>
                <p class="text-sm font-bold text-amber-600">Waiting for Payment</p>
              </div>
            </div>

            <div v-else class="mb-4 flex-1 flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
               <p class="text-xs text-slate-400">Table Ready</p>
            </div>

            <!-- Action buttons -->
            <div class="mt-auto flex gap-2" :class="table.status === 'FREE' ? 'justify-center' : ''">
              <template v-if="table.status === 'WAITING_FOR_PAYMENT'">
                <button @click="checkoutTable(table)" class="flex-[2] flex items-center justify-center gap-1 py-2 rounded-lg bg-staff-primary hover:bg-staff-dark text-white text-sm font-bold shadow-sm transition-colors">
                  <span class="material-symbols-outlined text-[18px]">receipt_long</span> Checkout
                </button>
                <button @click="closeTable(table)" class="flex-1 flex items-center justify-center py-2 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">cancel</span>
                </button>
              </template>
              <template v-else-if="table.status !== 'FREE'">
                <button @click="closeTable(table)" class="flex-[3] flex items-center justify-center gap-1 py-2 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 transition-colors text-sm font-bold">
                  <span class="material-symbols-outlined text-[20px]">cancel</span> Close
                </button>
              </template>
              <button @click="printQR(table)" :class="table.status === 'FREE' ? 'w-1/4' : 'flex-1'" class="flex items-center justify-center py-2 rounded-lg border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors">
                <span class="material-symbols-outlined text-[20px]">qr_code</span>
              </button>
            </div>
          </div>
          
          <div v-if="filteredTables.length === 0" class="col-span-full py-12 text-center text-slate-400">
            <span class="material-symbols-outlined text-4xl mb-2">search_off</span>
            <p>No tables found matching your filters.</p>
          </div>
        </div>
      </div>
    </main>

    <div v-if="showQRModal" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div class="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center">
        <h3 class="text-xl font-bold mb-1 uppercase">{{ selectedTable?.name }}</h3>
        <p class="text-slate-500 text-sm mb-6">Scan to view menu & order</p>
        
        <div class="bg-white p-4 rounded-2xl mb-6 inline-block shadow-md">
          <img 
            v-if="selectedTable?.qr_token"
            :src="qrImageUrl" 
            alt="QR Code" 
            class="w-48 h-48 mx-auto"
          />
          <div v-else class="w-48 h-48 flex items-center justify-center text-slate-400 bg-slate-50 rounded-xl">
            <p class="text-xs">No QR Token</p>
          </div>
        </div>
        
        <div class="flex flex-col gap-3">
          <button @click="downloadQRCode" class="w-full py-3 bg-staff-primary text-white rounded-xl font-bold hover:bg-staff-dark transition flex items-center justify-center gap-2">
            <span class="material-symbols-outlined text-xl">download</span>
            Download QR Code
          </button>
          <button @click="closeQRModal" class="w-full py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition">Close</button>
        </div>
      </div>
    </div>
  </div>
</template>
