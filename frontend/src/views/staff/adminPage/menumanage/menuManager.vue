<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/services/api.js'
import { useCacheStore } from '@/stores/cache'

const router = useRouter()
const route = useRoute()
const cache = useCacheStore()

const search = ref('')
const selectedCategory = ref('All')
const selectedStatus = ref('All')
const menuItems = ref([])
const categoriesList = ref([])
const categoriesRaw = ref([])
const currencySymbol = ref('฿')
const loading = ref(false)

const fetchMenusFromApi = async () => {
  try {
    const [menuRes, catRes] = await Promise.all([
      api.get('/menu_item/all'),
      api.get('/category/all')
    ])

    try {
      const settingsRes = await api.get('/restaurant_setting/all')
      if (settingsRes.data && settingsRes.data.length > 0) {
        currencySymbol.value = settingsRes.data[0].currency_symbol || '฿'
        cache.set('currencySymbol', currencySymbol.value)
      }
    } catch (settingErr) {
      console.warn('Settings not found, using default currency')
    }

    const catMap = {}
    catRes.data.forEach(c => { catMap[c.id] = c.name })

    categoriesRaw.value = catRes.data
    categoriesList.value = catRes.data.map(c => c.name)

    menuItems.value = menuRes.data.map(item => ({
      ...item,
      id: item.id,
      name: item.name,
      category: catMap[item.category_id] || 'Uncategorized',
      category_id: item.category_id,
      price: item.price,
      quantity: item.stock_enabled ? item.stock_quantity : null,
      inStock: item.available ?? true,
      isRecommended: item.is_recommended ?? false,
      image: item.image_url || ''
    }))

    cache.set('menuItems', menuItems.value)
    cache.set('categories', categoriesList.value)
    cache.set('categoriesRaw', categoriesRaw.value)
  } catch (err) {
    console.error('Failed to fetch menu items', err)
  }
}

const fetchMenus = async (force = false) => {
  const cachedMenus = cache.get('menuItems')
  const cachedCats = cache.get('categories')
  const cachedCatsRaw = cache.get('categoriesRaw')

  if (!force && cachedMenus && cachedCats && cachedCatsRaw) {
    menuItems.value = cachedMenus
    categoriesList.value = cachedCats
    categoriesRaw.value = cachedCatsRaw
    if (cache.get('currencySymbol')) currencySymbol.value = cache.get('currencySymbol')
    loading.value = false
    if (!cache.isFresh('menuItems')) fetchMenusFromApi()
    return
  }
  loading.value = true
  await fetchMenusFromApi()
  loading.value = false
}

const uniqueCategories = computed(() => {
  return ['All', ...categoriesList.value]
})

const filteredItems = computed(() => {
  const filtered = menuItems.value.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(search.value.toLowerCase())

    const matchesCategory =
      selectedCategory.value === 'All' ||
      (selectedCategory.value === 'Recommend' 
        ? item.isRecommended 
        : item.category === selectedCategory.value)

    const matchesStatus =
      selectedStatus.value === 'All' ||
      (selectedStatus.value === 'In Stock' && (item.quantity !== null ? item.quantity > 0 : item.inStock)) ||
      (selectedStatus.value === 'Out of Stock' && (item.quantity !== null ? item.quantity === 0 : !item.inStock))

    return matchesSearch && matchesCategory && matchesStatus
  })

  // เรียงตามชื่อ ก-ฮ, A-Z
  return filtered.sort((a, b) => a.name.localeCompare(b.name))
})

// ฟังก์ชันส่งข้อมูลกลับไป Backend (Helper)
const patchMenuItem = async (item) => {
  const myToken = localStorage.getItem('csrf_token')
  const payload = {
    name: item.name,
    price: item.price,
    category_id: item.category_id,
    available: item.inStock,
    is_recommended: item.isRecommended,
    description: item.description || "",
    image_url: item.image_url,
    stock_enabled: item.stock_enabled,
    stock_quantity: item.stock_quantity,
    add_ons: item.add_ons || {}
  }
  return api.patch(`/menu_item/${item.id}`, payload, {
    headers: { 'X-CSRF-Token': myToken }
  })
}

const toggleRecommend = async (item) => {
  const old = item.isRecommended
  item.isRecommended = !old
  try {
    await patchMenuItem(item)
    cache.set('menuItems', menuItems.value)
    cache.invalidate('customerMenus')
  } catch (err) {
    item.isRecommended = old
    console.error('Failed to toggle recommend', err)
  }
}

const updateAvailability = async (item) => {
  const old = item.inStock
  try {
    await patchMenuItem(item)
    cache.set('menuItems', menuItems.value)
    cache.invalidate('customerMenus')
  } catch (err) {
    console.error('Failed to update availability', err)
    item.inStock = old
  }
}

const deleteCategory = async (cat) => {
  if (!confirm(`Delete category "${cat.name}"? Items in this category will become uncategorized.`)) return
  try {
    await api.delete(`/category/${cat.id}`)
    categoriesRaw.value = categoriesRaw.value.filter(c => c.id !== cat.id)
    categoriesList.value = categoriesList.value.filter(n => n !== cat.name)
    menuItems.value.forEach(item => {
      if (item.category_id === cat.id) {
        item.category = 'Uncategorized'
        item.category_id = null
      }
    })
    if (selectedCategory.value === cat.name) selectedCategory.value = 'All'
    cache.set('menuItems', menuItems.value)
    cache.set('categories', categoriesList.value)
    cache.set('categoriesRaw', categoriesRaw.value)
    cache.invalidate('customerMenus', 'customerCategories')
  } catch (err) {
    alert(err.response?.data?.detail || 'Failed to delete category')
  }
}

const deleteItem = async (item) => {
  if (!confirm(`Delete ${item.name}?`)) return
  try {
    await api.delete(`/menu_item/${item.id}`)
    menuItems.value = menuItems.value.filter(i => i.id !== item.id)
    cache.set('menuItems', menuItems.value)
    cache.invalidate('customerMenus')
  } catch (err) {
    console.error('Failed to delete item', err)
    alert('Failed to delete item')
  }
}

const goToAddMenu = () => router.push({ name: 'staff-menu-addMenu' })
const editItem = (item) => router.push({ name: 'staff-menu-edit', params: { id: item.id } })

watch(() => route.name, (name) => {
  if (name === 'staff-menu') fetchMenus()
}, { immediate: true })

watch(
  menuItems,
  (items) => {
    items.forEach(item => {
      if (item.quantity !== null) {
        item.inStock = item.quantity > 0
      }
    })
  },
  { deep: true }
)
</script>

<template>
  <div class="bg-staff-bg min-h-screen p-4 md:p-8">
    <div class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        <h2 class="text-2xl font-bold text-slate-900">Menu Management</h2>
        <p class="text-sm text-slate-500 mt-1">Manage your menu items and availability</p>
      </div>

      <div class="flex flex-col sm:flex-row gap-3 w-full md:w-auto sm:items-stretch">
        <div class="relative w-full sm:w-64"> <input
            v-model="search"
            type="text"
            placeholder="Search menu items..."
            class="w-full h-full px-4 py-2.5 pr-12 bg-slate-100 rounded-lg text-sm focus:ring-2 focus:ring-staff-primary outline-none transition"
          />
          <span class="material-symbols-outlined absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
            search
          </span>
        </div>

        <button
          @click="goToAddMenu"
          class="hidden md:inline-flex items-center justify-center bg-staff-primary hover:bg-staff-dark text-white px-5 py-2.5 rounded-lg font-semibold transition shadow-sm hover:shadow-md whitespace-nowrap"
        >
          <span class="leading-none">+ Add Menu</span>
        </button>
      </div>
    </div>

    <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
      <div class="flex items-center gap-3 overflow-x-auto">
        <select v-model="selectedCategory" class="px-4 py-2 text-sm bg-slate-100 rounded-lg w-full md:w-auto">
          <option v-for="cat in uniqueCategories" :key="cat" :value="cat">
            {{ cat === 'All' ? 'All Categories' : cat }}
          </option>
        </select>

        <select v-model="selectedStatus" class="px-4 py-2 text-sm bg-slate-100 rounded-lg w-full md:w-auto">
          <option value="All">All Items</option>
          <option value="In Stock">In Stock</option>
          <option value="Out of Stock">Out of Stock</option>
        </select>

        <div class="text-sm text-slate-500 md:ml-auto flex items-center">
          Showing <span class="font-semibold mx-1">{{ filteredItems.length }}</span> items
        </div>
      </div>
    </div>

    <div class="bg-white px-4 py-3 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-wrap items-center gap-2">
      <span class="text-xs font-semibold text-slate-500 mr-1">Categories:</span>
      <template v-for="cat in categoriesRaw" :key="cat.id">
        <span
          v-if="cat.name !== 'Recommend'"
          class="inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-xs font-medium px-3 py-1 rounded-full"
        >
          {{ cat.name }}
          <button @click="deleteCategory(cat)" class="ml-0.5 text-slate-400 hover:text-red-500 transition-colors" title="Delete category">
            &times;
          </button>
        </span>
      </template>
    </div>

    <div v-if="loading" class="flex justify-center items-center py-20">
      <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
    </div>

    <template v-else>
    <div class="hidden min-[1100px]:block bg-white rounded-xl shadow overflow-hidden">
      <table class="w-full table-fixed text-sm">
        <thead class="bg-slate-100 text-black">
          <tr class="text-base font-semibold text-slate-800">
            <th class="w-20 px-6 py-4 text-left">Image</th>
            <th class="w-1/4 px-6 py-4 text-left">Item Name</th>
            <th class="w-1/6 px-6 py-4 text-left">Category</th>
            <th class="w-24 px-6 py-4 text-left">Price</th>
            <th class="w-24 px-6 py-4 text-left">Quantity</th>
            <th class="w-32 px-6 py-4 text-left">Status</th>
            <th class="w-24 px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <tr v-for="item in filteredItems" :key="item.id" class="hover:bg-staff-card transition">
            <td class="px-6 py-4">
              <img :src="item.image" class="h-12 w-12 rounded-lg object-cover" />
            </td>
            <td class="px-6 py-4 font-medium truncate">{{ item.name }}</td>
            <td class="px-6 py-4">
              <span class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                {{ item.category }}
              </span>
            </td>
            <td class="px-6 py-4">{{ currencySymbol }}{{ Number(item.price).toFixed(2) }}</td>
            <td class="px-6 py-4">
              <span v-if="item.quantity !== null" class="inline-flex items-center justify-center min-w-[40px] px-2 py-1 text-sm font-medium text-slate-700">
                {{ item.quantity }}
              </span>
              <span v-else class="py-1 text-xs font-semibold text-slate-400">Not Tracked</span>
            </td>
            <td class="px-6 py-4">
              <div class="flex items-center gap-3">
                <label class="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    class="sr-only peer"
                    v-model="item.inStock"
                    :disabled="item.quantity !== null"
                    @change="updateAvailability(item)"
                  />
                  <div class="w-11 h-6 bg-slate-300 rounded-full peer-checked:bg-green-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full"></div>
                </label>
                <span class="text-xs font-semibold w-20" :class="item.inStock ? 'text-green-600' : 'text-red-500'">
                  {{ item.inStock ? 'In Stock' : 'Out of Stock' }}
                </span>
              </div>
            </td>
            <td class="px-6 py-4 text-right space-x-2">
              <button @click="toggleRecommend(item)" :class="item.isRecommended ? 'text-yellow-400 hover:text-yellow-500' : 'text-slate-400 hover:text-yellow-400'">
                <span class="material-symbols-outlined text-lg">{{ item.isRecommended ? 'star' : 'star_border' }}</span>
              </button>
              <button @click="editItem(item)" class="text-slate-400 hover:text-primary">
                <span class="material-symbols-outlined text-lg">edit</span>
              </button>
              <button @click="deleteItem(item)" class="text-slate-400 hover:text-red-500">
                <span class="material-symbols-outlined text-lg">delete</span>
              </button>
            </td>
          </tr>
          <tr v-if="filteredItems.length === 0">
            <td colspan="7" class="text-center py-8 text-slate-400">No menu items found</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="grid gap-4 min-[1100px]:hidden sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="item in filteredItems" :key="item.id" class="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        
        <div class="flex items-center gap-3 mb-3">
          <img :src="item.image" class="h-14 w-14 rounded-lg object-cover" />
          <div class="flex-1">
            <p class="font-semibold text-slate-800">{{ item.name }}</p>
            <span class="text-xs text-slate-500">{{ item.category }}</span>
          </div>
          <button 
            @click="toggleRecommend(item)"
            :class="item.isRecommended ? 'text-yellow-400' : 'text-slate-300'"
          >
            <span class="material-symbols-outlined text-xl">
              {{ item.isRecommended ? 'star' : 'star_border' }}
            </span>
          </button>
        </div>

        <div class="flex justify-between text-sm mb-4">
          <span class="font-bold text-slate-900">{{ currencySymbol }}{{ Number(item.price).toFixed(2) }}</span>
          <span v-if="item.quantity !== null" class="text-slate-600">
            Qty: {{ item.quantity }}
          </span>
        </div>

        <div class="flex justify-between items-center pt-3 border-t border-slate-50">
          <div class="flex items-center gap-2">
            <label class="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                class="sr-only peer"
                v-model="item.inStock"
                :disabled="item.quantity !== null"
                @change="updateAvailability(item)"
              />
              <div class="w-9 h-5 bg-slate-200 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-green-500"></div>
            </label>
            <span class="text-[10px] font-bold uppercase tracking-wider" :class="item.inStock ? 'text-green-600' : 'text-red-500'">
              {{ item.inStock ? 'In Stock' : 'Out' }}
            </span>
          </div>

          <div class="flex gap-3">
            <button @click="editItem(item)" class="text-slate-400 hover:text-primary">
              <span class="material-symbols-outlined text-lg">edit</span>
            </button>
            <button @click="deleteItem(item)" class="text-slate-400 hover:text-red-500">
              <span class="material-symbols-outlined text-lg">delete</span>
            </button>
          </div>
        </div>
      </div>

      <button
        @click="goToAddMenu"
        class="fixed bottom-[40px] right-5 z-40 min-[1100px]:hidden w-14 h-14 rounded-full bg-staff-primary text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition"
      >
        <span class="material-symbols-outlined text-2xl">add</span>
      </button>
    </div>

    </template>

    <router-view />
  </div>
</template>