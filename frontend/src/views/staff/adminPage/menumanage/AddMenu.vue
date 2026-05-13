<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api.js'
import { useCacheStore } from '@/stores/cache'

onMounted(() => { document.body.style.overflow = 'hidden' })
onUnmounted(() => { document.body.style.overflow = '' })

const router = useRouter()
const cache = useCacheStore()

const form = ref({
  name: '',
  category: '',
  price: 0,
  inStock: true,
  quantity: 1,
  description: '',
  image: '',
  add_ons: {}
})

const errors = ref({})
const loading = ref(false)
const imageUploading = ref(false)

/* CATEGORY */
const categoryObjects = ref([])
const categories = computed(() => categoryObjects.value.map(c => c.name).filter(n => n !== 'Recommend'))
const newCategory = ref('')
const showNewCategoryInput = ref(false)

const newAddon = ref({ name: '', price: 0 })
const showAddonInput = ref(false)
const initialLoading = ref(true)

const fetchCategories = async () => {
  try {
    const res = await api.get('/category/all')
    categoryObjects.value = res.data
  } catch (err) {
    console.error('Failed to fetch categories', err)
  } finally {
    initialLoading.value = false
  }
}

onMounted(() => {
  fetchCategories()
})

const addCategory = async () => {
  const value = newCategory.value.trim()
  if (!value) return

  if (value.toLowerCase() === 'recommend') {
    errors.value.category = '"Recommend" is a reserved category name'
    return
  }

  const exists = categoryObjects.value.some(
    c => c.name.toLowerCase() === value.toLowerCase()
  )

  if (exists) {
    form.value.category = value
    newCategory.value = ''
    showNewCategoryInput.value = false
    return
  }

  try {
    const res = await api.post('/category/create', { name: value })
    categoryObjects.value.push(res.data)
    form.value.category = value
    newCategory.value = ''
    showNewCategoryInput.value = false
    errors.value.category = ''
  } catch (err) {
    errors.value.category = err.response?.data?.detail || 'Failed to create category'
  }
}

/* IMAGE UPLOAD */
const fileInput = ref(null)
const imageTab = ref('file')
const imageUrlInput = ref('')

const switchImageTab = (tab) => {
  if (tab === imageTab.value) return
  form.value.image = ''
  imageUrlInput.value = ''
  errors.value.image = ''
  imageTab.value = tab
}

const applyImageUrl = () => {
  const url = imageUrlInput.value.trim()
  if (!url) { errors.value.image = 'Please enter an image URL'; return }
  errors.value.image = ''
  form.value.image = url
  imageUrlInput.value = ''
}

const handleImageUpload = async (e) => {
  const file = e.target.files[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    errors.value.image = 'Please upload image files only'
    return
  }

  if (file.size > 2 * 1024 * 1024) {
    errors.value.image = 'Image size must not exceed 2MB'
    return
  }

  errors.value.image = ''
  form.value.image = URL.createObjectURL(file)
  imageUploading.value = true

  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await api.post('/menu_item/upload_image', formData)

    form.value.image = res.data.image_url
    
  } catch (err) {
    errors.value.image = 'Failed to upload image'
    form.value.image = ''
  } finally {
    imageUploading.value = false
  }
}

/* TEMP ADDON */
const addTempAddon = () => {
  const name = newAddon.value.name.trim()
  if (!name) return

  form.value.add_ons = {
    ...form.value.add_ons,
    [name]: String(newAddon.value.price)
  }

  newAddon.value = { name: '', price: 0 }
}

const removeTempAddon = (name) => {
  const temp = { ...form.value.add_ons }
  delete temp[name]
  form.value.add_ons = temp
}

const closeModal = () => {
  router.back()
}

/* VALIDATE */
const validateForm = () => {
  errors.value = {}
  let isValid = true

  if (!form.value.name.trim()) {
    errors.value.name = 'Please enter item name'
    isValid = false
  }

  if (!form.value.category) {
    errors.value.category = 'Please select a category'
    isValid = false
  }

  if (form.value.price < 0) {
    errors.value.price = 'Price cannot be negative'
    isValid = false
  }

  if (form.value.inStock && form.value.quantity < 0) {
    errors.value.quantity = 'Quantity cannot be negative'
    isValid = false
  }

  return isValid
}

/* SAVE NEW */
const saveChanges = async () => {
  if (!validateForm()) return

  loading.value = true

  try {
    const catObj = categoryObjects.value.find(
      c => c.name === form.value.category
    )

    const cleanAddons = {}
    for (const key in form.value.add_ons) {
      cleanAddons[key] = String(form.value.add_ons[key])
    }

    const payload = {
      name: form.value.name,
      description: form.value.description,
      price: form.value.price,
      category_id: catObj?.id,
      image_url: form.value.image || null,
      add_ons: cleanAddons,
      available: true,
      stock_enabled: form.value.inStock,
      stock_quantity: form.value.quantity
    }
    // console.log("clean_addons", cleanAddons)
    // console.log("category", catObj)
    // console.log("addons", form.value.add_ons)
    // console.log("payload", payload)
    // console.log("FINAL PAYLOAD GOING TO BACKEND:", JSON.stringify(payload, null, 2));
    const res = await api.post('/menu_item/create', payload)
    console.log("SUCCESS", res.data)
    cache.invalidate('menuItems', 'categories', 'categoriesRaw', 'customerMenus', 'customerCategories')
    router.push({ name: 'staff-menu' })

  } catch (err) {
    console.error(err)
    console.log("FULL ERROR", err)
    console.log("SERVER", err.response)
    console.log("DETAIL", err.response?.data)
    alert(err.response?.data?.detail || 'An error occurred while saving data')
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
        <div class="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col max-h-full">
          
          <div class="flex items-center justify-between border-b px-6 py-4 bg-white z-10">
            <h3 class="text-xl font-bold text-slate-800">Add New Menu Item</h3>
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

            <div>
              <label class="text-sm font-semibold text-slate-700">Item Image</label>
              <div class="flex items-center gap-5 mt-2">
                <div class="h-24 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-slate-100 bg-slate-50 shadow-sm relative group">
                  <img :src="form.image || 'https://placehold.co/150'" class="h-full w-full object-cover" alt="Item Preview" />
                  <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" @click="fileInput.click()">
                    <span class="material-symbols-outlined text-white">edit</span>
                  </div>
                </div>

              <div class="flex-1 space-y-2">
                <!-- Tab bar -->
                <div class="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
                  <button v-for="tab in [{ key: 'file', label: 'Upload', icon: 'upload' }, { key: 'url', label: 'URL', icon: 'link' }]"
                    :key="tab.key" type="button" @click="switchImageTab(tab.key)"
                    :class="imageTab === tab.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'"
                    class="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 transition-all">
                    <span class="material-symbols-outlined" style="font-size:14px">{{ tab.icon }}</span>
                    {{ tab.label }}
                  </button>
                </div>

                <!-- Tab: File -->
                <div v-if="imageTab === 'file'">
                  <input type="file" class="hidden" ref="fileInput" accept="image/*" @change="handleImageUpload" />
                  <button type="button" @click="fileInput.click()" class="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 hover:text-slate-900 transition-colors focus:ring-2 focus:ring-staff-primary/20">
                    Upload New Image
                  </button>
                  <p class="text-xs text-slate-500 mt-2">JPG, PNG or WEBP. Max size of 2MB.</p>
                </div>

                <!-- Tab: URL -->
                <div v-if="imageTab === 'url'" class="space-y-2">
                  <input v-model="imageUrlInput" type="url" placeholder="https://example.com/image.jpg"
                    @keyup.enter="applyImageUrl"
                    class="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-staff-primary focus:ring-2 focus:ring-staff-primary/20 focus:outline-none" />
                  <button type="button" @click="applyImageUrl"
                    class="rounded-lg bg-slate-800 text-white px-3 py-2 text-xs font-medium hover:bg-slate-700 transition-colors">
                    Apply
                  </button>
                </div>

              </div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div class="sm:col-span-2">
                <label class="text-sm font-semibold text-slate-700">Item Name <span class="text-red-500">*</span></label>
                <input v-model="form.name" type="text" placeholder="e.g. Classic Cheeseburger" 
                  class="w-full mt-1.5 rounded-lg bg-white px-4 py-2.5 text-sm border focus:ring-2 focus:outline-none transition-shadow"
                  :class="errors.name ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:border-staff-primary focus:ring-staff-primary/20'"
                  @input="errors.name = ''" />
                <p v-if="errors.name" class="text-xs text-red-500 mt-1.5">{{ errors.name }}</p>
              </div>

              <div>
                <label class="text-sm font-semibold text-slate-700">Category <span class="text-red-500">*</span></label>
                <select v-model="form.category" 
                  class="w-full mt-1.5 rounded-lg bg-white px-4 py-2.5 text-sm border focus:ring-2 focus:outline-none transition-shadow"
                  :class="errors.category ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:border-staff-primary focus:ring-staff-primary/20'"
                  @change="errors.category = ''">
                  <option disabled value="">Select Category</option>
                  <option v-for="cat in categories" :key="cat" :value="cat">{{ cat }}</option>
                </select>
                <p v-if="errors.category" class="text-xs text-red-500 mt-1.5">{{ errors.category }}</p>

                <button type="button" @click="showNewCategoryInput = !showNewCategoryInput" class="text-xs font-medium text-staff-primary hover:text-staff-dark mt-2 transition-colors">
                  + Add New Category
                </button>

                <Transition name="fade">
                  <div v-if="showNewCategoryInput" class="flex gap-2 mt-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <input v-model="newCategory" @keyup.enter="addCategory" type="text" placeholder="New category name" class="flex-1 rounded-md border-slate-200 px-3 py-1.5 text-sm focus:border-staff-primary focus:ring-1 focus:ring-staff-primary outline-none" />
                    <button type="button" @click="addCategory" class="bg-slate-800 text-white px-3 py-1.5 rounded-md text-sm hover:bg-slate-700 transition-colors">Add</button>
                  </div>
                </Transition>
              </div>

              <div>
                <label class="text-sm font-semibold text-slate-700">Price<span class="text-red-500">*</span></label>
                <input 
                    v-model.number="form.price" 
                    type="number" 
                    min="0"
                    step="1"
                    @input="form.price = Math.max(0, form.price)"
                    class="w-full mt-1.5 rounded-lg bg-white px-4 py-2.5 text-sm border focus:ring-2 focus:outline-none transition-shadow"
                    :class="errors.price 
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' 
                      : 'border-slate-300 focus:border-staff-primary focus:ring-staff-primary/20'"
                  />
                <p v-if="errors.price" class="text-xs text-red-500 mt-1.5">{{ errors.price }}</p>
              </div>
            </div>

            <div class="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <!-- Header -->
                <div class="flex items-center justify-between">
                  <div>
                    <h4 class="text-sm font-semibold text-slate-800">Add-ons</h4>
                    <p class="text-xs text-slate-500 mt-0.5">
                      Select available options for this item
                    </p>
                  </div>

                  <button
                    type="button"
                    @click="showAddonInput = !showAddonInput"
                    class="text-xs font-bold text-staff-primary bg-staff-primary/10 px-3 py-1.5 rounded-lg"
                  >
                    {{ showAddonInput ? 'Cancel' : '+ New Add-on' }}
                  </button>
                </div>

                <!-- Add form -->
                <div
                  v-if="showAddonInput"
                  class="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border border-dashed border-slate-300"
                >
                  <input
                    v-model="newAddon.name"
                    type="text"
                    placeholder="Addon Name"
                    class="text-sm rounded border-slate-200 px-3 py-1.5"
                  />

                  <input
                    v-model.number="newAddon.price"
                    type="number"
                    min="0"
                    @input="newAddon.price = Math.max(0, newAddon.price)"
                    placeholder="Price"
                    class="text-sm rounded border-slate-200 px-3 py-1.5"
                  />

                  <button
                    @click="addTempAddon"
                    type="button"
                    class="bg-staff-primary text-white py-1.5 rounded text-sm font-semibold"
                  >
                    Add
                  </button>
                </div>

                <!-- Temp addons -->
                <div v-if="Object.keys(form.add_ons).length > 0" class="space-y-2 mt-4">
                  <div
                    v-for="(price, name) in form.add_ons"
                    :key="name"
                    class="flex items-center justify-between bg-slate-50 border rounded-lg px-3 py-2 text-sm"
                  >
                    <span class="font-medium text-slate-700">
                      {{ name }} <span class="text-staff-primary ml-1">(+{{ price }}฿)</span>
                    </span>

                    <button
                      type="button"
                      @click="removeTempAddon(name)" 
                      class="text-red-500 hover:text-red-700 text-xs font-semibold p-1"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>

            <div class="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h4 class="text-sm font-semibold text-slate-800">Inventory Tracking</h4>
                  <p class="text-xs text-slate-500 mt-0.5">Manage stock availability for this item</p>
                </div>

                <label class="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" v-model="form.inStock" class="peer sr-only" />
                  <div class="h-6 w-11 rounded-full bg-slate-300 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-all peer-checked:bg-staff-primary peer-checked:after:translate-x-full hover:bg-slate-400 peer-checked:hover:bg-staff-dark transition-colors"></div>
                </label>
              </div>

              <Transition name="fade">
                <div v-if="form.inStock">
                  <label class="text-sm font-medium text-slate-700">
                    Available Quantity
                  </label>
                  <input 
                    v-model.number="form.quantity" 
                    type="number" 
                    min="1"
                    @input="form.quantity = Math.max(1, form.quantity)"
                    class="w-full sm:w-1/2 mt-1.5 rounded-lg px-4 py-2.5 text-sm border border-slate-300 focus:border-staff-primary focus:ring-2 focus:ring-staff-primary/20 focus:outline-none transition-shadow bg-white" 
                  />
                </div>
              </Transition>
            </div>

            <div>
              <label class="text-sm font-semibold text-slate-700">Description</label>
              <textarea v-model="form.description" rows="3" placeholder="Write a short description about this item..." 
                class="w-full mt-1.5 rounded-lg bg-white px-4 py-3 text-sm border border-slate-300 focus:border-staff-primary focus:ring-2 focus:ring-staff-primary/20 focus:outline-none transition-shadow resize-y"></textarea>
            </div>

            </template>

          </div>

          <div class="flex justify-end gap-3 border-t px-6 py-4 bg-slate-50 rounded-b-2xl">
            <button @click="closeModal" :disabled="loading" class="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors disabled:opacity-50">
              Cancel
            </button>

            <button @click="saveChanges" :disabled="loading || imageUploading" class="flex items-center justify-center gap-2 bg-staff-primary hover:bg-staff-dark active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed transition-all text-white px-6 py-2.5 rounded-lg font-semibold text-sm shadow-sm hover:shadow">
              <svg v-if="loading" class="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>{{ loading ? 'Saving...' : (imageUploading ? 'Uploading Image...' : 'Create Menu') }}</span>
            </button>
          </div>

        </div>
      </Transition>
    </div>
  </Teleport>
</template>