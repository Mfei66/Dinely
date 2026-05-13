<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/services/api.js'
import { useCacheStore } from '@/stores/cache'

onMounted(() => { document.body.style.overflow = 'hidden' })
onUnmounted(() => { document.body.style.overflow = '' })

const router = useRouter()
const cache = useCacheStore()
const route = useRoute()

const form = ref({
  number: '',
  seats: 1,
  location: '',
})

const errors = ref({})
const loading = ref(false)
const saving = ref(false)
const qrPreview = ref(null)
const currentToken = ref('')
const tableId = route.params.id
const locationOptions = ref([])
const originalNumber = ref(null)
const allTables = ref([])

const closeModal = () => {
  router.back()
}

const generateQRUrl = (token) => {
  const BASE_URL = import.meta.env.VITE_APP_URL || window.location.origin
  const customerUrl = `${BASE_URL}/customer?token=${token}`
  return `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(customerUrl)}`
}

const fetchTableData = async () => {
  try {
    loading.value = true
    const res = await api.get(`/table/${tableId}`)
    const data = res.data
    
    form.value = {
      number: data.number,
      seats: data.number_of_seats || 1,
      location: data.location
    }
    
    originalNumber.value = data.number

    if (data.qr_token) {
      currentToken.value = data.qr_token
      qrPreview.value = generateQRUrl(data.qr_token)
    }
  } catch (err) {
    console.error('Fetch Error:', err)
    alert('Table not found')
    router.back()
  } finally {
    loading.value = false
  }
}
const fetchLocations = async () => {
  try {
    const res = await api.get('/table/all')
    allTables.value = res.data
    const locations = res.data
      .map(t => t.location)
      .filter(loc => loc && loc.trim() !== '')
    locationOptions.value = [...new Set(locations)]
  } catch (err) {
    console.error('Failed to fetch locations:', err)
  }
}

onMounted(() => {
  fetchTableData()
  fetchLocations()
})

const handleSeatInput = () => {
  if (!form.value.seats || form.value.seats < 1) {
    form.value.seats = 1
  }
  errors.value.seats = ''
}

const handleNumberInput = () => {
  if (form.value.number !== '' && form.value.number < 0) {
    form.value.number = '' 
  }
  errors.value.name = ''
}

const validateForm = () => {
  errors.value = {}
  let isValid = true

  const currentNum = parseInt(form.value.number)

  if (!String(form.value.number).trim()) {
    errors.value.name = 'Please enter table number'
    isValid = false
  } else if (currentNum !== originalNumber.value) {
    const isDuplicate = allTables.value.some(t => t.number === currentNum)
    if (isDuplicate) {
      errors.value.name = `Table number ${currentNum} already exists!`
      isValid = false
    }
  }

  if (!form.value.seats || form.value.seats < 1) {
      errors.value.seats = 'Seats must be at least 1'
      isValid = false
  }

  return isValid
}

const updateTable = async () => {
  if (!validateForm()) return
  saving.value = true

  try {
    const payload = {
      number: parseInt(form.value.number),
      number_of_seats: parseInt(form.value.seats),
      location: form.value.location
    }
    await api.patch(`/table/${tableId}`, payload)
    cache.invalidate('tables')
    router.push({ name: 'staff-tables' })
  } catch (err) {
    console.error(err)
   alert(err.response?.data?.detail || 'CSRF Token missing - Please login via HTTPS')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="loading || saving" class="fixed inset-0 z-[60] cursor-wait"></div>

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
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-staff-primary">edit_square</span>
                <h3 class="text-xl font-bold text-slate-800 ">Edit Table Details</h3>
              </div>
              <p class="text-sm text-slate-500 mt-1">Modify table information and seating capacity</p>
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

            <div v-if="loading" class="flex items-center justify-center py-20">
              <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
            </div>

            <template v-else>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
              
              <div class="sm:col-span-2">
                <label class="text-sm font-semibold text-slate-700">Table Number <span class="text-red-500">*</span></label>
                <div class="relative mt-1.5">
                  <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">table_restaurant</span>
                  <input 
                    v-model="form.number" 
                    type="number" 
                    class="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm border focus:ring-2 focus:outline-none transition-shadow font-medium"
                    :class="errors.name ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-200 focus:border-staff-primary focus:ring-staff-primary/20'"
                    @input="handleNumberInput"
                    @keydown="e => ['-', 'e', 'E', '+', '.'].includes(e.key) && e.preventDefault()"
                  />
                </div>
                <p v-if="errors.name" class="text-xs text-red-500 mt-1.5">{{ errors.name }}</p>
              </div>

              <div>
                <label class="text-sm font-semibold text-slate-700">
                  Seats Capacity <span class="text-red-500">*</span>
                </label>
                <div class="relative mt-1.5">
                  <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">group</span>
                  <input
                    v-model.number="form.seats"
                    type="number"
                    min="1"
                    class="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm border focus:ring-2 focus:outline-none transition-shadow font-medium"
                    :class="errors.seats ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-200 focus:border-staff-primary focus:ring-staff-primary/20'"
                    @input="handleSeatInput"
                  />
                </div>
                <p v-if="errors.seats" class="text-xs text-red-500 mt-1.5">{{ errors.seats }}</p>
              </div>

              <div>
                <label class="text-sm font-semibold text-slate-700">Location / Zone</label>
                <div class="relative mt-1.5">
                  <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">map</span>
                  <input
                    v-model="form.location"
                    list="locationList"
                    class="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm border border-slate-200 focus:border-staff-primary focus:ring-staff-primary/20 focus:ring-2 focus:outline-none transition-shadow font-medium"
                  />
                  <datalist id="locationList">
                    <option v-for="loc in locationOptions" :key="loc" :value="loc" />
                  </datalist>
                </div>
              </div>

            </div>

            <hr class="border-slate-100"/>

            <div class="space-y-4">
              <div class="flex justify-between items-center">
                <h3 class="text-sm font-bold text-slate-900">
                  Active QR Code
                </h3>
              </div>
              
              <div class="bg-slate-50 rounded-xl p-5 border border-slate-100 flex items-center justify-center text-center">
                <div class="flex flex-col items-center gap-3 py-2">
                    <div v-if="qrPreview" class="w-40 h-40 bg-white rounded-lg shadow border flex items-center justify-center overflow-hidden">
                      <img :src="qrPreview" alt="QR Code" class="w-full h-full object-contain" />
                    </div>
                    <div>
                      <p class="text-xs text-slate-500 mt-1">This QR is linked to this specific table.</p>
                    </div>
                </div>
              </div>
            </div>
            </template>

          </div>

          <div class="flex justify-end gap-3 border-t border-slate-100 px-6 py-4 bg-slate-50 z-10">
            <button 
              @click="closeModal" 
              :disabled="loading" 
              class="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              @click="updateTable"
              :disabled="loading || saving"
              class="flex items-center justify-center gap-2 bg-staff-primary hover:bg-staff-dark active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed transition-all text-white px-6 py-2.5 rounded-lg font-semibold text-sm shadow-sm hover:shadow"
            >
              <svg v-if="saving" class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span v-else class="material-symbols-outlined text-[18px]">save</span>
              <span>{{ saving ? 'Saving...' : loading ? 'Loading...' : 'Save Changes' }}</span>
            </button>
          </div>

        </div>
      </Transition>
    </div>
  </Teleport>
</template>