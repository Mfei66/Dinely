<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { useCacheStore } from '@/stores/cache'

onMounted(() => { document.body.style.overflow = 'hidden' })
onUnmounted(() => { document.body.style.overflow = '' })

const router = useRouter()
const cache = useCacheStore()
const form = ref({
  name: '',
  seats: 1,
  location: '',
})

const errors = ref({})
const loading = ref(false)
const initialLoading = ref(true)
const qrPreview = ref(null)
const allTables = ref([])

const closeModal = () => {
  router.back()
}

const getNextAvailableNumber = (tables) => {
  const existing = new Set(tables.map(t => Number(t.number)))
  let num = 1
  while (existing.has(num)) num++
  return num
}

const fetchExistingTables = async () => {
  try {
    const res = await api.get('/table/all')
    allTables.value = res.data
    form.value.name = getNextAvailableNumber(res.data)
  } catch (err) {
    console.error('Failed to fetch tables:', err)
  } finally {
    initialLoading.value = false
  }
}

onMounted(() => {
  fetchExistingTables()
})

const handleSeatInput = () => {
  errors.value.seats = ''
}

const handleNumberInput = () => {
  errors.value.name = ''
}

const validateForm = () => {
  errors.value = {}
  let isValid = true

  const tableNum = Number(form.value.name)
  if (form.value.name === '' || form.value.name === null || form.value.name === undefined) {
    errors.value.name = 'Please enter table number'
    isValid = false
  } else if (!Number.isInteger(tableNum) || tableNum < 1) {
    errors.value.name = 'Table number must be above 0'
    isValid = false
  } else if (allTables.value.some(t => Number(t.number) === tableNum)) {
    errors.value.name = `Table number ${tableNum} already exists!`
    isValid = false
  }

  const seats = Number(form.value.seats)
  if (form.value.seats === '' || form.value.seats === null || form.value.seats === undefined) {
    errors.value.seats = 'Please enter seats capacity'
    isValid = false
  } else if (!Number.isInteger(seats) || seats < 1) {
    errors.value.seats = 'Seats capacity must be above 0'
    isValid = false
  }

  return isValid
}

const saveTable = async () => {
  if (!validateForm()) return

  loading.value = true

  try {
    const payload = {
      number: parseInt(form.value.name),
      number_of_seats: parseInt(form.value.seats),
      location: form.value.location || 'unknown'
    }

    const res = await api.post('/table/create', payload)

    const token = res.data.qr_token
    const BASE_URL = import.meta.env.VITE_APP_URL || window.location.origin
    qrPreview.value = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${BASE_URL}/customer?token=${token}`)}`

    cache.invalidate('tables')
    router.push({ name: 'staff-tables' })

  } catch (err) {
    console.error(err)
    alert(err.response?.data?.detail || 'An error occurred while creating table')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="loading" class="fixed inset-0 z-[60] cursor-wait"></div>

    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" role="dialog" aria-modal="true">
      
      <Transition name="fade" appear>
        <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" @click="!loading && closeModal()"></div>
      </Transition>

      <Transition name="zoom" appear>
        <div class="relative w-full max-w-[560px] 
            h-[95dvh] sm:h-auto
            rounded-2xl bg-white
            shadow-2xl flex flex-col overflow-hidden">
          
          <div class="flex items-center justify-between border-b border-slate-100 px-6 py-5 bg-white z-10">
            <div>
              <h3 class="text-xl font-bold text-slate-800">Add New Table</h3>
              <p class="text-sm text-slate-500 mt-1">Create a new table and setup capacity</p>
            </div>
            <button 
              @click="closeModal" 
              :disabled="loading"
              class="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors disabled:opacity-50"
            >
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <div class="px-6 py-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
            <div v-if="initialLoading" class="flex items-center justify-center py-20">
              <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
            </div>

            <template v-else>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div class="sm:col-span-2">
                <label class="text-sm font-semibold text-slate-700">Table Number <span class="text-red-500">*</span></label>
                <div class="relative mt-1.5">
                  <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">table_restaurant</span>
                  <input 
                    v-model="form.name" 
                    type="number" 
                    placeholder="Enter table number" 
                    class="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm border focus:ring-2 focus:outline-none transition-shadow font-medium"
                    :class="errors.name ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-200 focus:border-staff-primary focus:ring-staff-primary/20'"
                    @keydown="e => ['-', 'e', 'E', '+', '.'].includes(e.key) && e.preventDefault()"
                    @input="handleNumberInput" 
                  />
                </div>
                <p v-if="errors.name" class="text-xs text-red-500 mt-1.5">{{ errors.name }}</p>
              </div>

              <div>
                <label class="text-sm font-semibold text-slate-700">Seats Capacity <span class="text-red-500">*</span></label>
                <div class="relative mt-1.5">
                  <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">group</span>
                  <input v-model="form.seats"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Enter seats capacity"
                    class="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm border focus:ring-2 focus:outline-none transition-shadow font-medium"
                    :class="errors.seats ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-200 focus:border-staff-primary focus:ring-staff-primary/20'"
                    @keydown="e => ['-', 'e', 'E', '+', '.'].includes(e.key) && e.preventDefault()"
                    @input="handleSeatInput" />
                </div>
                <p v-if="errors.seats" class="text-xs text-red-500 mt-1.5">{{ errors.seats }}</p>
              </div>

              <div>
                <label class="text-sm font-semibold text-slate-700">Location / Zone</label>
                <div class="relative mt-1.5">
                  <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">map</span>
                  <input v-model="form.location" placeholder="Enter table location" class="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm border border-slate-200 focus:border-staff-primary focus:ring-staff-primary/20 focus:ring-2 focus:outline-none transition-shadow font-medium" />
                </div>
              </div>
            </div>

            <hr class="border-slate-100"/>

                      <div class="border-t pt-6 space-y-4">
            <h3 class="font-bold text-sm">QR Preview</h3>

            <div class="flex justify-center">
              <img 
                v-if="qrPreview"
                :src="qrPreview"
                class="w-40 h-40 border rounded-lg"
              />
              <div v-else class="text-sm text-slate-400">
                QR will generate after clicking Create
              </div>
            </div>
            </div>
            </template>
          </div>

          <div class="flex justify-end gap-3 border-t border-slate-100 px-6 py-4 bg-slate-50">
            <button 
              @click="closeModal" 
              :disabled="loading" 
              class="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50transition-colors disabled:opacity-50"
            >
              Cancel
            </button>

            <button 
              @click="saveTable" 
              :disabled="loading" 
              class="flex items-center justify-center gap-2 bg-staff-primary hover:bg-staff-dark active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed transition-all text-white px-6 py-2.5 rounded-lg font-semibold text-sm shadow-sm hover:shadow"
            >
              <svg v-if="loading" class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span v-else class="material-symbols-outlined text-[18px]">add</span>
              <span>{{ loading ? 'Saving...' : 'Create Table' }}</span>
            </button>
          </div>

        </div>
      </Transition>
    </div>
  </Teleport>
</template>