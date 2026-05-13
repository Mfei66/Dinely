<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/services/api'
import { useCacheStore } from '@/stores/cache'

const router = useRouter()
const route = useRoute()
const cache = useCacheStore()

const search = ref('')
const selectedStatus = ref('All')
const selectedSeats = ref('All')

const loading = ref(true)
const tables = ref([])

const transformTables = (data) => data.map(t => ({
  ...t,
  status: t.status ? String(t.status).toUpperCase() : 'FREE',
  seats: t.number_of_seats || 1,
  location: t.location || 'General Zone'
}))

const fetchFromApi = async () => {
  try {
    const res = await api.get('/table/all')
    const mapped = transformTables(res.data)
    tables.value = mapped
    cache.set('tables', mapped)
  } catch (error) {
    console.error('Error fetching tables:', error)
    if (!tables.value.length) alert('Failed to load table data')
  }
}

const fetchTables = async (force = false) => {
  const cached = cache.get('tables')
  if (!force && cached) {
    tables.value = cached
    loading.value = false
    if (!cache.isFresh('tables')) fetchFromApi()
    return
  }
  loading.value = true
  await fetchFromApi()
  loading.value = false
}

watch(() => route.name, (name) => {
  if (name === 'staff-tables') fetchTables()
}, { immediate: true })

const filteredTables = computed(() => {
  const result = tables.value.filter(table => {
    const tableName = `Table ${String(table.number).padStart(2, '0')}`
    const matchSearch = tableName.toLowerCase().includes(search.value.toLowerCase())

    const matchStatus = selectedStatus.value === 'All' || 
                        String(table.status).toUpperCase() === selectedStatus.value
    
    const matchSeats = selectedSeats.value === 'All' || 
                       table.seats == selectedSeats.value

    return matchSearch && matchStatus && matchSeats
  })

  return result.sort((a, b) => a.number - b.number)
})
const getStatusBgColor = (status) => {
  return String(status).toUpperCase() === 'FREE' ? 'bg-emerald-500' : 'bg-red-500'
}

const getStatusTextColor = (status) => {
  return String(status).toUpperCase() === 'FREE' ? 'text-emerald-600' : 'text-red-600'
}

const getTableName = (number) => {
  return `Table ${String(number).padStart(2, '0')}`
}

const goToAddTable = () => {
    router.push({ name: 'staff-tables-addTable' })
}

const editTable = (table) => {
    router.push({ name: 'staff-tables-edit', params: { id: table.id } })
}

const seatOptions = computed(() => {
  const seats = tables.value.map(t => t.seats).filter(s => s != null);
  return [...new Set(seats)].sort((a, b) => a - b);
});

const deleteTable = async (id) => {
  const confirmDelete = confirm('Are you sure you want to delete this table?')
  if (!confirmDelete) return

  try {
    await api.delete(`/table/${id}`)
    tables.value = tables.value.filter(t => t.id !== id)
    cache.set('tables', tables.value)
  } catch (error) {
    console.error('Error deleting table:', error)
    alert('Failed to delete table. It might be in use.')
  }
}

</script>

<template>
  <main class="bg-staff-bg min-h-screen p-4 md:p-8">

    <div class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <h2 class="text-2xl font-bold text-slate-900">
          Table Management
        </h2>
        <p class="text-sm text-slate-500 mt-1">
          Manage your tables and availability
        </p>
      </div>

      <div class="flex flex-col sm:flex-row gap-3 w-full md:w-auto sm:items-stretch">
        <div class="relative w-full sm:w-64"> 
          <input
            v-model="search"
            type="text"
            placeholder="Search tables..."
            class="w-full h-full px-4 py-2.5 pr-12 bg-slate-100 rounded-lg text-sm focus:ring-2 focus:ring-staff-primary outline-none transition"
          />
          <span class="material-symbols-outlined absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
            search
          </span>
        </div>

        <button
          @click="goToAddTable"
          class="hidden md:inline-flex items-center justify-center bg-staff-primary hover:bg-staff-dark text-white px-5 py-2.5 rounded-lg font-semibold transition shadow-sm hover:shadow-md whitespace-nowrap"
        >
          <span class="leading-none">+ Add Table</span>
        </button>
      </div>
    </div>
    
    <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
      <div class="flex items-center gap-3 overflow-x-auto">

        <select
          v-model="selectedStatus"
          class="px-4 py-2 text-sm bg-slate-100 rounded-lg w-full md:w-auto"
        >
          <option value="All">All Status</option>
          <option value="FREE">Available</option>
          <option value="OCCUPIED">Occupied</option>
        </select>

        <select
          v-model="selectedSeats"
          class="px-4 py-2 text-sm bg-slate-100 rounded-lg w-full md:w-auto"
        >
          <option value="All">All Seats</option>
          
          <option v-for="seat in seatOptions" :key="seat" :value="seat">
            {{ seat }} Seats
          </option>
        </select>

        <div class="text-sm text-slate-500 flex items-center whitespace-nowrap shrink-0 md:ml-auto">
            Showing
            <span class="font-semibold mx-1">
              {{ filteredTables.length }}
            </span>
            tables
        </div>
      </div>
    </div>

    <div v-if="loading" class="flex justify-center items-center py-20">
      <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 sm:gap-6">

      <div
        v-for="table in filteredTables"
        :key="table.id"
        class="bg-white rounded shadow-sm border border-card-border hover:shadow transition-all duration-300 group relative flex flex-col overflow-hidden h-48"
      >
        <div :class="['absolute left-0 top-0 bottom-0 w-1', getStatusBgColor(table.status)]">
        </div>

        <div class="p-5 flex flex-col h-full relative">

          <div class="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <button
                    @click="editTable(table)"
                    :disabled="String(table.status).toUpperCase() !== 'FREE'"
                    class="p-1.5 text-slate-400 hover:text-primary rounded transition-colors
                            disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-400"
                    >
                    <span class="material-symbols-outlined text-[18px]">edit</span>
                </button>
                <button
                    @click="deleteTable(table.id)"
                    :disabled="String(table.status).toUpperCase() !== 'FREE'"
                    class="p-1.5 text-slate-400 hover:text-primary rounded transition-colors
                            disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-400"
                    >
                    <span class="material-symbols-outlined text-[18px]">delete</span>
                </button>
            </div>

          <div class="flex items-start justify-between mb-2">
            <div>
              <h3 class="text-lg font-bold text-slate-800 ">
                {{ getTableName(table.number) }}
              </h3>
              <span :class="['text-[10px] uppercase font-semibold tracking-wider', getStatusTextColor(table.status)]">
                {{ String(table.status).toUpperCase() === 'FREE' ? 'Available' : 'Occupied' }}
              </span>
            </div>
          </div>

          <div class="mt-auto space-y-2 text-sm text-slate-500">
            <div>Seats: {{ table.seats ?? '-' }}</div>
            <div>Location: {{ table.location ?? 'General Area' }}</div>
          </div>
        </div>
      </div>
      
      <div
        @click="goToAddTable"
        class="bg-slate-50 rounded shadow-sm border border-dashed border-slate-300 hover:border-staff-primary hover:bg-white transition-all duration-200 flex flex-col items-center justify-center p-6 h-48 cursor-pointer group"
      >
        <div class="w-12 h-12 rounded bg-white flex items-center justify-center text-slate-400 mb-3 shadow-sm border border-slate-200 group-hover:text-staff-primary group-hover:border-staff-primary/30 transition-colors">
            <span class="material-symbols-outlined text-2xl">add</span>
        </div>
        <h3 class="text-sm font-semibold text-slate-600 group-hover:text-staff-primary transition-colors">
            Add Table
        </h3>
        <p class="text-xs text-slate-400">New arrangement</p>
      </div>

    </div>
  </main>
  
  <router-view/>
</template>