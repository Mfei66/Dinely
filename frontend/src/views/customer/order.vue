<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useCustomerStore } from '../../stores/customer.js'
import { useCacheStore } from '../../stores/cache.js'
import api from '../../api.js'

import IconBack from '../../assets/back_button.png'
import IconCart from '../../assets/cart_icon.png'
import IconCashier from '../../assets/cashier.png'

const router = useRouter()
const customerStore = useCustomerStore()
const cache = useCacheStore()

const tableNumber = computed(() => customerStore.tableNumber)

const orderItems = ref([])
const isLoading = ref(true)
const orderPaid = ref(false)

const processOrderItems = (data) => {
  return data.map(item => ({
    id: item.id,
    name: item.name || 'Unknown Menu',
    price: Number(item.unit_price || 0),
    image: item.image_url || item.image,
    quantity: item.quantity,
    note: item.notes || '',
    addons: item.add_ons || {}
  }))
}

const fetchOrderFromApi = async () => {
  const currentOrderId = customerStore.currentOrderId
  if (!currentOrderId) return false

  // Check if order is still pending
  try {
    const orderRes = await api.get(`/order/${currentOrderId}`, { withCredentials: true })
    const status = String(orderRes.data.status).toLowerCase()
    if (status === 'paid' || status === 'cancelled') {
      orderPaid.value = true
      customerStore.currentOrderId = null
      localStorage.removeItem('current_order_id')
      cache.invalidate('customerOrderItems')
      return false
    }
  } catch { /* ignore, continue to fetch items */ }

  const response = await api.get(`/order_item/get_order/${currentOrderId}`, {
    withCredentials: true
  })

  const processed = processOrderItems(response.data)
  cache.set('customerOrderItems', processed)
  orderItems.value = processed
  return true
}

const fetchTableOrders = async () => {
  try {
    isLoading.value = true

    const currentOrderId = customerStore.currentOrderId
    if (!currentOrderId) {
      isLoading.value = false
      return
    }

    const cached = cache.get('customerOrderItems')

    // Stale-while-revalidate: show cached data immediately
    if (cached) {
      orderItems.value = cached
      isLoading.value = false

      // If stale, revalidate in background
      if (!cache.isFresh('customerOrderItems')) {
        fetchOrderFromApi().catch(err => console.error('Background revalidation failed:', err))
      }
      return
    }

    await fetchOrderFromApi()
  } catch (error) {
    console.error('Failed to fetch order history:', error)
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchTableOrders()
})

const getAddonPrice = (addons) => {
  if (!addons || typeof addons !== 'object') return 0
  if (Array.isArray(addons)) return addons.reduce((a, b) => a + Number(b.price || 0), 0)
  return Object.values(addons).reduce((sum, p) => sum + Number(p || 0), 0)
}

const totalPrice = computed(() => {
  return orderItems.value.reduce((sum, item) => {
    return sum + ((item.price + getAddonPrice(item.addons)) * item.quantity)
  }, 0)
})

const totalCartItems = computed(() => {
  if (!customerStore.cartItems) return 0
  return customerStore.cartItems.reduce((total, item) => total + item.quantity, 0)
})

const isValidImage = (url) => {
  if (!url || typeof url !== 'string') return false
  const checkUrl = decodeURIComponent(url).trim().toLowerCase()
  if (checkUrl === '' || checkUrl === 'null' || checkUrl === 'undefined') return false
  const invalidKeywords = ['no image', 'no-image', 'no_image', 'default', 'placeholder', 'blank', 'empty']
  if (invalidKeywords.some(keyword => checkUrl.includes(keyword))) return false
  if (checkUrl.startsWith('data:image')) return true
  const hasImageExt = checkUrl.match(/\.(jpeg|jpg|gif|png|webp|svg)/) != null
  return hasImageExt
}
</script>

<template>
  <div class="min-h-screen bg-customer-bg font-sans pb-40">
    
    <header class="relative flex items-center justify-between p-5 sticky top-0 bg-customer-bg/80 backdrop-blur-md z-20">
      <button @click="router.push({ name: 'customer-home' })" class="w-11 h-11 bg-white/95 backdrop-blur-md rounded-full flex items-center justify-center text-customer-primary shadow-lg shadow-customer-shadow/30 active:scale-95 transition-transform duration-150 touch-manipulation cursor-pointer z-10">
        <img :src="IconBack" alt="Back" class="w-8 h-8 object-contain" />
      </button>
      
      <h1 class="absolute left-1/2 -translate-x-1/2 text-2xl font-bold text-gray-800 whitespace-nowrap pointer-events-none">
        Table No.{{ tableNumber || '-' }}
      </h1>
      
      <button @click="router.push({ name: 'customer-cart' })" class="relative z-10 w-11 h-11 bg-customer-primary rounded-full flex items-center justify-center text-white shadow-lg shadow-customer-primary/30 active:scale-95 transition-transform duration-150 touch-manipulation cursor-pointer">
        <img :src="IconCart" alt="Cart" class="w-8 h-7 object-contain" style="filter: brightness(0) invert(1);" />
        <span v-if="totalCartItems > 0" class="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-white">
          {{ totalCartItems }}
        </span>
      </button>
    </header>

    <main class="px-5">
      <h2 class="text-2xl font-bold mb-5 text-gray-900 mt-2">Total Order</h2>

      <div v-if="isLoading" class="flex justify-center items-center py-10">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-customer-primary"></div>
      </div>

      <div v-else-if="orderPaid" class="text-center py-16 text-gray-500">
        <span class="material-symbols-outlined text-6xl text-green-400 mb-3 block">check_circle</span>
        <p class="text-xl font-bold text-gray-700 mb-1">Payment Complete</p>
        <p class="text-sm text-gray-400">Thank you for dining with us!</p>
      </div>

      <div v-else-if="orderItems.length === 0" class="text-center py-10 text-gray-400 font-medium">
        No orders placed yet
      </div>

      <div v-else class="space-y-4">
        <div v-for="(item, index) in orderItems" :key="index" class="bg-white rounded-[2rem] p-3 sm:p-4 flex gap-4 shadow-sm border border-white items-center">
          <div v-if="isValidImage(item.image)" class="w-20 h-20 sm:w-24 sm:h-24 rounded-[1.2rem] sm:rounded-[1.5rem] overflow-hidden flex-shrink-0">
            <img :src="item.image" :alt="item.name" class="w-full h-full object-cover" />
          </div>

          <div class="flex-1 flex flex-col justify-center min-w-0">
            <h3 class="text-lg sm:text-xl font-bold text-gray-900 leading-tight truncate">{{ item.name }}</h3>
            
            <p class="text-[15px] sm:text-lg text-gray-500 font-medium mt-0.5">
              ฿{{ item.price + getAddonPrice(item.addons) }}
            </p>

            <div v-if="item.addons && typeof item.addons === 'object' && !Array.isArray(item.addons) && Object.keys(item.addons).length > 0" class="mt-1 flex flex-wrap gap-1.5">
              <span v-for="(price, name) in item.addons" :key="name" class="text-[10px] sm:text-[11px] font-bold text-customer-primary bg-customer-light/40 px-2 py-0.5 rounded-md whitespace-nowrap">
                {{ name }}
              </span>
            </div>

            <p v-if="item.note" class="text-gray-400 text-[13px] leading-tight break-words mt-1">{{ item.note }}</p>
          </div>

          <div class="flex-shrink-0 pl-2">
            <div class="w-10 h-10 sm:w-12 sm:h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-900 font-bold text-lg sm:text-xl">
              {{ item.quantity }}
            </div>
          </div>

        </div>
      </div>

      <div class="mt-8 mb-2">
        <h2 class="text-[18px] font-bold mb-3 text-gray-900">Payment Method</h2>

        <div class="bg-[#FFF4E5] text-[#D97706] p-4 rounded-2xl flex items-start gap-3 mb-3 border border-[#FDE68A] shadow-sm">
          <svg class="mt-0.5 flex-shrink-0" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
          <span class="text-[14px] font-medium leading-tight">Please pay for your meal only after you have finished dining</span>
        </div>

        <div class="bg-white border-2 border-customer-primary p-4 rounded-2xl flex items-center justify-between shadow-sm cursor-default">
          <div class="flex items-center gap-5">
            <div class="text-2xl">
              <img :src="IconCashier" alt="Cashier" class="w-10 h-10 object-contain" />
            </div>
            <span class="font-bold text-gray-800 text-[16px]">Pay at the counter</span>
          </div>
          
          <div class="w-6 h-6 rounded-full border-2 border-customer-primary flex items-center justify-center bg-white">
            <div class="w-3 h-3 bg-customer-primary rounded-full"></div>
          </div>
        </div>
      </div>

    </main>

    <div class="fixed bottom-0 left-0 right-0 bg-white p-6 rounded-t-[3rem] shadow-[0_-10px_40px_rgba(0,0,0,0.08)] z-30">
      <div class="max-w-2xl mx-auto">
        <div class="w-full border-2 border-customer-primary text-customer-primary py-4 rounded-full flex items-center justify-center gap-2 font-bold text-xl tracking-wide bg-white">
          <span>Total Price</span>
          <span>฿{{ totalPrice.toFixed(2) }}</span> 
        </div>
      </div>
    </div>

  </div>
</template>