<script setup>
import { ref, onMounted } from 'vue'
import api from '@/services/api'
import { useCacheStore } from '@/stores/cache'

const cache = useCacheStore()
const loading = ref(true)
const saving = ref(false)
const isEditing = ref(false)
const restaurantId = ref(null)
const imageUploading = ref(false)
const imageTab = ref('file')
const fileInput = ref(null)

const formData = ref({
  name: '',
  currency_symbol: '฿',
  open_time: '',
  close_time: '',
  service_charge_pct: 0,
  tax_pct: 0,
  background_image_url: ''
})

const originalData = ref({})

const applySettingsData = (data) => {
  restaurantId.value = data.id
  formData.value = { ...data }
  originalData.value = { ...data }
}

const fetchSettingsFromApi = async () => {
  try {
    const res = await api.get('/restaurant_setting/all')
    if (res.data && res.data.length > 0) {
      const data = res.data[0]
      applySettingsData(data)
      cache.set('settings', data)
    }
  } catch (err) {
    console.error("Fetch Error:", err)
    if (err.response?.status !== 404) alert("Failed to load settings")
  }
}

const fetchSettings = async (force = false) => {
  const cached = cache.get('settings')
  if (!force && cached) {
    applySettingsData(cached)
    loading.value = false
    if (!cache.isFresh('settings')) fetchSettingsFromApi()
    return
  }
  loading.value = true
  await fetchSettingsFromApi()
  loading.value = false
}

const toggleEdit = () => {
  if (isEditing.value) {
    formData.value = { ...originalData.value }
  }
  isEditing.value = !isEditing.value
}

const saveSettings = async () => {
  if (!validateSettings()) return

  try {
    saving.value = true
    const payload = {
      name: formData.value.name.trim(),
      currency_symbol: formData.value.currency_symbol || '฿',
      open_time: formData.value.open_time || null,
      close_time: formData.value.close_time || null,
      service_charge_pct: Number(formData.value.service_charge_pct),
      tax_pct: Number(formData.value.tax_pct),
      background_image_url: formData.value.background_image_url || null
    }

    if (restaurantId.value) {
      await api.patch(`/restaurant_setting/${restaurantId.value}`, payload)
    } else {
      const res = await api.post('/restaurant_setting/create', payload)
      restaurantId.value = res.data.id
    }
    
    alert("Settings saved successfully!")
    originalData.value = { ...formData.value }
    cache.set('settings', { ...formData.value, id: restaurantId.value })
    cache.invalidate('currencySymbol', 'customerSettings')
    isEditing.value = false
  } catch (err) {
    console.error("Save Error:", err)
    alert(err.response?.data?.detail || "Failed to save settings")
  } finally {
    saving.value = false
  }
}

const validateSettings = () => {
  if (!formData.value.name || !formData.value.name.trim()) {
    alert("Restaurant Name is required")
    return false
  }

  if (formData.value.open_time && formData.value.close_time) {
    const [openH, openM] = formData.value.open_time.split(':').map(Number)
    const [closeH, closeM] = formData.value.close_time.split(':').map(Number)
    
    const openTotalMinutes = openH * 60 + openM
    const closeTotalMinutes = closeH * 60 + closeM

    if (closeTotalMinutes <= openTotalMinutes) {
      alert("Close Time must be later than Open Time")
      return false
    }
  }

  const sc = Number(formData.value.service_charge_pct)
  if (isNaN(sc) || sc < 0 || sc > 100) {
    alert("Service Charge must be between 0 and 100%")
    return false
  }

  const tax = Number(formData.value.tax_pct)
  if (isNaN(tax) || tax < 0 || tax > 100) {
    alert("Tax must be between 0 and 100%")
    return false
  }

  return true 
}

const switchImageTab = (tab) => {
  if (tab === imageTab.value) return
  formData.value.background_image_url = ''
  imageTab.value = tab
}

const handleImageUpload = async (e) => {
  const file = e.target.files[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    alert('Please upload image files only')
    return
  }

  if (file.size > 2 * 1024 * 1024) {
    alert('Image size must not exceed 2MB')
    return
  }

  formData.value.background_image_url = URL.createObjectURL(file)
  imageUploading.value = true

  try {
    const fd = new FormData()
    fd.append('file', file)
    const res = await api.post('/menu_item/upload_image', fd)
    formData.value.background_image_url = res.data.image_url
  } catch (err) {
    alert('Failed to upload image')
    formData.value.background_image_url = originalData.value.background_image_url || ''
  } finally {
    imageUploading.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

onMounted(fetchSettings)
</script>

<template>
  <main class="bg-staff-bg min-h-screen p-4 md:p-8">
    
    <div class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <h2 class="text-2xl font-bold text-slate-900">Store Settings</h2>
        <p class="text-sm text-slate-500 mt-1">Manage your restaurant's details and configurations</p>
      </div>

      <div class="flex gap-3">
        <button
          @click="toggleEdit"
          :disabled="saving"
          class="px-5 py-2.5 rounded-lg font-semibold border transition flex items-center gap-2"
          :class="isEditing ? 'bg-white text-slate-600 border-slate-300' : 'bg-white text-staff-primary border-staff-primary/30 hover:bg-slate-50'"
        >
          <span class="material-symbols-outlined text-[20px]">{{ isEditing ? 'close' : 'edit' }}</span>
          {{ isEditing ? 'Cancel' : 'Edit Settings' }}
        </button>

        <button
          v-if="isEditing"
          @click="saveSettings"
          :disabled="saving || imageUploading"
          class="bg-staff-primary hover:bg-staff-dark text-white px-6 py-2.5 rounded-lg font-semibold shadow-sm transition flex items-center gap-2"
        >
          <span v-if="saving" class="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
          <span v-else class="material-symbols-outlined text-[20px]">save</span>
          {{ saving ? 'Saving...' : 'Save Changes' }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="flex items-center justify-center py-20">
        <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
      
      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col transition-opacity" :class="{'opacity-80': !isEditing}">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
          <span class="material-symbols-outlined text-staff-primary text-[20px]">storefront</span>
          <h3 class="font-bold text-slate-800">General Information</h3>
        </div>
        <div class="p-5 space-y-4">
          <div>
            <label class="block text-sm font-semibold text-slate-700 mb-1.5">Restaurant Name <span class="text-red-500">*</span></label>
            <input type="text" v-model="formData.name" :disabled="!isEditing"
              class="w-full px-4 py-2 border rounded-lg text-sm transition outline-none"
              :class="isEditing ? 'bg-white border-slate-200 focus:ring-2 focus:ring-staff-primary/20' : 'bg-slate-50 border-transparent text-slate-500 cursor-not-allowed'" />
          </div>
          <div>
            <label class="block text-sm font-semibold text-slate-700 mb-1.5">Currency Symbol</label>
            <input type="text" v-model="formData.currency_symbol" :disabled="!isEditing"
              class="w-full px-4 py-2 border rounded-lg text-sm transition outline-none"
              :class="isEditing ? 'bg-white border-slate-200 focus:ring-2 focus:ring-staff-primary/20' : 'bg-slate-50 border-transparent text-slate-500'" />
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col transition-opacity" :class="{'opacity-80': !isEditing}">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
          <span class="material-symbols-outlined text-staff-primary text-[20px]">schedule</span>
          <h3 class="font-bold text-slate-800">Operating Hours</h3>
        </div>
        <div class="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-semibold text-slate-700 mb-1.5">Open Time</label>
            <input type="time" v-model="formData.open_time" :disabled="!isEditing"
              class="w-full px-4 py-2 border rounded-lg text-sm transition"
              :class="isEditing ? 'bg-white border-slate-200' : 'bg-slate-50 border-transparent text-slate-500'" />
          </div>
          <div>
            <label class="block text-sm font-semibold text-slate-700 mb-1.5">Close Time</label>
            <input type="time" v-model="formData.close_time" :disabled="!isEditing"
              class="w-full px-4 py-2 border rounded-lg text-sm transition"
              :class="isEditing ? 'bg-white border-slate-200' : 'bg-slate-50 border-transparent text-slate-500'" />
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col transition-opacity" :class="{'opacity-80': !isEditing}">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
          <span class="material-symbols-outlined text-staff-primary text-[20px]">request_quote</span>
          <h3 class="font-bold text-slate-800">Financial Setup</h3>
        </div>
        <div class="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-semibold text-slate-700 mb-1.5">Service Charge (%)</label>
            <div class="relative">
              <input type="number" v-model="formData.service_charge_pct" :disabled="!isEditing"
                class="w-full px-4 py-2 pr-10 border rounded-lg text-sm transition"
                :class="isEditing ? 'bg-white border-slate-200' : 'bg-slate-50 border-transparent text-slate-500'" />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-xs">%</span>
            </div>
          </div>
          <div>
            <label class="block text-sm font-semibold text-slate-700 mb-1.5">VAT / Tax (%)</label>
            <div class="relative">
              <input type="number" v-model="formData.tax_pct" :disabled="!isEditing"
                class="w-full px-4 py-2 pr-10 border rounded-lg text-sm transition"
                :class="isEditing ? 'bg-white border-slate-200' : 'bg-slate-50 border-transparent text-slate-500'" />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-xs">%</span>
            </div>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col transition-opacity" :class="{'opacity-80': !isEditing}">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50">
          <span class="material-symbols-outlined text-staff-primary text-[20px]">wallpaper</span>
          <h3 class="font-bold text-slate-800">Appearance</h3>
        </div>
        <div class="p-5 space-y-4">
          <div>
            <label class="block text-sm font-semibold text-slate-700 mb-1.5">Background Image</label>

            <div v-if="isEditing" class="space-y-3">
              <div class="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
                <button v-for="tab in [{ key: 'file', label: 'Upload', icon: 'upload' }, { key: 'url', label: 'URL', icon: 'link' }]"
                  :key="tab.key" type="button" @click="switchImageTab(tab.key)"
                  :class="imageTab === tab.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'"
                  class="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 transition-all">
                  <span class="material-symbols-outlined" style="font-size:14px">{{ tab.icon }}</span>
                  {{ tab.label }}
                </button>
              </div>

              <div v-if="imageTab === 'file'">
                <input type="file" class="hidden" ref="fileInput" accept="image/*" @change="handleImageUpload" />
                <button type="button" @click="fileInput.click()" :disabled="imageUploading"
                  class="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 hover:text-slate-900 transition-colors focus:ring-2 focus:ring-staff-primary/20 disabled:opacity-50 flex items-center gap-2">
                  <span v-if="imageUploading" class="animate-spin size-4 border-2 border-staff-primary border-t-transparent rounded-full"></span>
                  {{ imageUploading ? 'Uploading...' : 'Upload New Image' }}
                </button>
                <p class="text-xs text-slate-500 mt-2">JPG, PNG or WEBP. Max size of 2MB.</p>
              </div>

              <div v-if="imageTab === 'url'">
                <input type="text" v-model="formData.background_image_url" placeholder="https://example.com/image.jpg"
                  class="w-full px-4 py-2 border rounded-lg text-sm transition bg-white border-slate-200 focus:ring-2 focus:ring-staff-primary/20 outline-none" />
              </div>
            </div>

            <div v-else>
              <input type="text" :value="formData.background_image_url" disabled
                class="w-full px-4 py-2 border rounded-lg text-sm transition bg-slate-50 border-transparent text-slate-500 cursor-not-allowed" />
            </div>
          </div>

          <div class="h-40 w-full rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative flex items-center justify-center">
            <img v-if="formData.background_image_url" :src="formData.background_image_url" class="w-full h-full object-cover">
            <div v-else class="flex flex-col items-center text-slate-400">
              <span class="material-symbols-outlined text-4xl">image</span>
              <span class="text-xs">No Image Preview</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  </main>
</template>