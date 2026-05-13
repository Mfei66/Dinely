<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useCustomerStore } from '../../stores/customer.js'
import { useCacheStore } from '../../stores/cache.js'
import api from '../../api.js'

import IconCart from '../../assets/cart_icon.png'
import IconBill from '../../assets/bill_icon.png'
import AddWhite from '../../assets/p_w.png'
import AddGreen from '../../assets/p_g.png'
import IconDelete from '../../assets/n_b.png'
import NoImage from '../../assets/default_img.png'

const router = useRouter()
const customerStore = useCustomerStore()
const cache = useCacheStore()

const categories = ref(['All'])
const activeCategory = ref('All')

// Scroll to top
const selectCategory = (cat) => {
  activeCategory.value = cat
  
  const menuSection = document.getElementById('menu-section')
  if (menuSection) {

    window.scrollTo({
      top: menuSection.offsetTop, 
      behavior: 'smooth'
    })
  } 
  else {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const menus = ref([])
const isLoading = ref(true)
const bgLoading = ref(true)
const bgFailed = ref(false)

let preloadedUrl = ''
const preloadBgImage = (settingsFetched = false) => {
  const url = customerStore.bgImageUrl
  if (!url) {
    if (settingsFetched) bgLoading.value = false
    return
  }
  if (url === preloadedUrl) return
  preloadedUrl = url
  bgLoading.value = true
  bgFailed.value = false
  const img = new Image()
  img.onload = () => {
    bgLoading.value = false
  }
  img.onerror = () => {
    bgFailed.value = true
    bgLoading.value = false
  }
  img.src = url
}

const animatingPlus = ref({})
const animatingMinus = ref({})
const showControls = ref({}) 
const controlTimeouts = ref({}) 

// Temp in cart
const totalCartItems = computed(() => {
  const items = customerStore.cartItems || []
  if (!Array.isArray(items)) return 0
  return items.reduce((total, item) => total + item.quantity, 0)
})

// Get menu id
const getCartQuantity = (menuId) => {
  const items = customerStore.cartItems || []
  if (!Array.isArray(items)) return 0

  return items
    .filter(i => i.menu_item_id === menuId || i.id === menuId)
    .reduce((total, item) => total + item.quantity, 0)
}

const fetchCartItems = async () => {
  try {
    const currentCustomerId = customerStore.customerId
    if (!currentCustomerId) return

    const res = await api.get(`/cart_item/get_customer/${currentCustomerId}`, {
      withCredentials: true
    })
    customerStore.cartItems = res.data
    cache.set('customerCartItems', res.data)
  } catch (error) {
    console.error("Failed to fetch cart:", error)
  }
}

const doAddToCart = async (menu) => {
  await api.post('/cart_item/qadd', {
    customer_id: customerStore.customerId,
    menu_item_id: menu.id
  }, { withCredentials: true })
  await fetchCartItems()
  showControls.value[menu.id] = true
  if (controlTimeouts.value[menu.id]) clearTimeout(controlTimeouts.value[menu.id])
  controlTimeouts.value[menu.id] = setTimeout(() => {
    showControls.value[menu.id] = false
  }, 3000)
}

const quickAddToCart = async (menu, event) => {
  if (event) event.currentTarget.blur()
  if (animatingPlus.value[menu.id]) return
  animatingPlus.value[menu.id] = true
  try {
    if (!customerStore.customerId) {
      const guestName = 'Guest' + Math.floor(1000 + Math.random() * 9000)
      await customerStore.loginViaQR(guestName)
    }
    await doAddToCart(menu)
  } catch (error) {
    console.error("Failed to quick add:", error)
    alert("เกิดข้อผิดพลาด ไม่สามารถเพิ่มลงตะกร้าได้")
  } finally {
    animatingPlus.value[menu.id] = false
  }
}

const doMinusCartItem = async (menu) => {
  await api.post('/cart_item/qminus', {
    customer_id: customerStore.customerId,
    menu_item_id: menu.id
  }, { withCredentials: true })
  await fetchCartItems()
  showControls.value[menu.id] = true
  if (controlTimeouts.value[menu.id]) clearTimeout(controlTimeouts.value[menu.id])
  controlTimeouts.value[menu.id] = setTimeout(() => {
    showControls.value[menu.id] = false
  }, 3000)
}

// Updated function to handle the minus button click
const updateCartQuantity = async (menu, delta, event) => {
  if (event) event.currentTarget.blur()

  if (delta === -1) {
    if (animatingMinus.value[menu.id]) return
    animatingMinus.value[menu.id] = true
    try {
      await doMinusCartItem(menu)

      if (getCartQuantity(menu.id) === 0) {
        showControls.value[menu.id] = false
      } else {
        showControls.value[menu.id] = true
        if (controlTimeouts.value[menu.id]) clearTimeout(controlTimeouts.value[menu.id])
        controlTimeouts.value[menu.id] = setTimeout(() => {
          showControls.value[menu.id] = false
        }, 3000)
      }
    } catch (error) {
      console.error("Failed to reduce quantity:", error)
      alert("เกิดข้อผิดพลาด ไม่สามารถลบสินค้าได้")
    } finally {
      animatingMinus.value[menu.id] = false
    }
  }
}

// ฟังก์ชันสำหรับลบ รอเชื่อม API ฝั่งลบทีหลัง
// const updateCartQuantity = (menu, delta, event) => {
//   if (event) event.currentTarget.blur()

//   if (!showControls.value[menu.id]) {
//     animatingMenus.value[menu.id] = true
//     setTimeout(() => {
//       applyCartUpdate(menu, delta)
//       animatingMenus.value[menu.id] = false 
//     }, 150) 
//   } 
//   else {
//     applyCartUpdate(menu, delta)
//   }
// }

// const applyCartUpdate = (menu, delta) => {
//   let items = customerStore.cartItems || []
//   if (!Array.isArray(items)) items = []

//   const existingItem = items.find(i => 
//     i.id === menu.id && 
//     (!i.note || i.note === '') &&
//     (!i.addons || i.addons.length === 0)
//   )

//   if (existingItem) {
//     existingItem.quantity += delta
//     if (existingItem.quantity <= 0) {
//       items = items.filter(i => 
//         !(i.id === menu.id && (!i.note || i.note === '') && (!i.addons || i.addons.length === 0))
//       )
//       customerStore.cartItems = [...items] 
//       customerStore.cartItems = [...items] 

//       if (getCartQuantity(menu.id) === 0) {
//         showControls.value[menu.id] = false 
//       }
//       return 
//     }
//   } 
//   else if (delta > 0) {
//     items.push({
//       ...menu,
//       quantity: 1,
//       note: '',
//       addons: []
//     })
//   }

//   customerStore.cartItems = [...items] 

//   showControls.value[menu.id] = true

//   if (controlTimeouts.value[menu.id]) clearTimeout(controlTimeouts.value[menu.id])
//   controlTimeouts.value[menu.id] = setTimeout(() => {
//     showControls.value[menu.id] = false
//   }, 3000)
// }

const goToMenu = (menuItem) => {
  router.push({
    name: 'customer-menu', 
    state: { menuData: JSON.stringify(menuItem) }
  })
}

const filteredMenus = computed(() => {
  if (activeCategory.value === 'All') return menus.value
  if (activeCategory.value === 'Recommend') return menus.value.filter(menu => menu.isRecommended)
  return menus.value.filter(menu => menu.category === activeCategory.value)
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

const menusWithImages = computed(() => {
  return filteredMenus.value.filter(menu => isValidImage(menu.image))
})

const menusWithoutImages = computed(() => {
  return filteredMenus.value.filter(menu => !isValidImage(menu.image))
})

const applySettings = (settingsData) => {
  if (settingsData?.name) {
    customerStore.restaurantName = settingsData.name
    localStorage.setItem('restaurant_name', settingsData.name)
  }
  if (settingsData?.background_image_url) {
    customerStore.bgImageUrl = settingsData.background_image_url
  }
  preloadBgImage(true)
}

const fetchFromApi = async () => {
  const [menuRes, catRes, settingsRes] = await Promise.all([
    api.get('/menu_item/all', { withCredentials: true }),
    api.get('/category/all', { withCredentials: true }),
    api.get('/restaurant_setting/all', { withCredentials: true })
  ])

  const catMap = {}
  catRes.data.forEach(c => { catMap[c.id] = c.name })

  const catNames = catRes.data.map(c => c.name)
  const others = catNames.filter(n => n !== 'Recommend')
  const hasRecommend = catNames.includes('Recommend')
  const processedCategories = ['All', ...(hasRecommend ? ['Recommend'] : []), ...others]

  const processedMenus = menuRes.data
    .filter(item => item.available !== false)
    .map(item => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      category: catMap[item.category_id] || 'Other',
      isRecommended: item.is_recommended ?? false,
      image: item.image_url || ''
    }))

  let settingsData = null
  if (settingsRes.data && settingsRes.data.length > 0) {
    settingsData = settingsRes.data[0]
  }

  cache.set('customerMenus', processedMenus)
  cache.set('customerCategories', processedCategories)
  cache.set('customerSettings', settingsData)

  menus.value = processedMenus
  categories.value = processedCategories
  applySettings(settingsData)
}

const fetchRestaurantData = async (forceRefresh = false) => {
  const cachedMenus = cache.get('customerMenus')
  const cachedCategories = cache.get('customerCategories')
  const cachedSettings = cache.get('customerSettings')

  // Stale-while-revalidate: show cached data immediately
  if (!forceRefresh && cachedMenus && cachedCategories) {
    menus.value = cachedMenus
    categories.value = cachedCategories
    applySettings(cachedSettings)
    isLoading.value = false

    // If stale, revalidate in background
    if (!cache.isFresh('customerMenus') || !cache.isFresh('customerCategories') || !cache.isFresh('customerSettings')) {
      fetchFromApi().catch(err => console.error('Background revalidation failed:', err))
    }
    return
  }

  try {
    await fetchFromApi()
  } catch (err) {
    console.error('Failed to fetch menu data', err)
    categories.value = ['All']
    menus.value = []
  } finally {
    isLoading.value = false
  }
}

onMounted(async() => {
  // Start preloading bg image immediately from localStorage/store
  preloadBgImage()

  const token = new URLSearchParams(window.location.search).get('token')
  if (token) {
    try {
      customerStore.qrToken = token
      localStorage.setItem('qr_token', token)
      const guestName = 'Guest' + Math.floor(1000 + Math.random() * 9000)
      await customerStore.loginViaQR(guestName)
    } catch (err) {
      console.error('QR login failed', err)
    }
  }
  else if (!customerStore.customerId) {
    // Restore session from JWT cookie (e.g. after using /setcookie_customer_token)
    try {
      const res = await api.get('/customer/me', { withCredentials: true })
      customerStore.customerId = res.data.customer_id
      customerStore.tableId = res.data.table_id
      customerStore.tableNumber = res.data.table_number
    } catch (err) {
      console.error('Could not restore customer session', err)
    }
  }

  // load data
  fetchRestaurantData()
  fetchCartItems()
})
</script>

<template>
  <div class="min-h-screen bg-customer-bg font-sans pb-10">
    <div
      class="relative h-64 bg-cover bg-center"
      :class="bgLoading ? 'bg-gray-300' : (!customerStore.bgImageUrl || bgFailed) ? 'bg-default' : ''"
      :style="(!bgLoading && customerStore.bgImageUrl && !bgFailed) ? { backgroundImage: `url('${customerStore.bgImageUrl}')` } : {}"
    >
      <div v-if="bgLoading" class="absolute inset-0 flex items-center justify-center z-10">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-customer-primary"></div>
      </div>
      <div class="absolute inset-0 bg-black/30"></div>

      <div class="absolute top-4 right-4 flex gap-3 z-20">
        <button @click="router.push({ name: 'customer-cart' })" class="w-10 h-10 bg-white rounded-full flex items-center justify-center text-customer-primary shadow-lg active:scale-90 transition-transform relative cursor-pointer">
          <img :src="IconCart" alt="Cart" class="w-7 h-7 object-contain" />
          <span v-if="totalCartItems > 0" class="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white shadow-sm">
            {{ totalCartItems }}
          </span>
        </button>

        <button @click="router.push({ name: 'customer-order' })" class="w-10 h-10 bg-white rounded-full flex items-center justify-center text-customer-primary shadow-lg active:scale-90 transition-transform cursor-pointer">
          <img :src="IconBill" alt="Bill" class="w-7 h-7 object-contain" />
        </button>
      </div>

      <div v-if="!bgLoading" class="absolute inset-0 flex flex-col items-center justify-center text-white mt-6 pointer-events-none">
        <h1 class="text-[34px] font-bold mb-1 drop-shadow-md">{{ customerStore.restaurantName }}</h1>
        <p class="text-xl font-medium drop-shadow-md">Table No.{{ customerStore.tableNumber || '-' }}</p>
      </div>
    </div>

    <div class="relative bg-customer-bg rounded-t-[1.5rem] -mt-5 px-4 z-10 min-h-screen">
      
      <div class="sticky top-0 z-30 bg-customer-bg pt-6 pb-3 -mx-4 px-4 rounded-t-[1.5rem] shadow-[0_4px_10px_-4px_rgba(0,0,0,0.05)]">
        <div class="flex gap-4 overflow-x-auto no-scrollbar">
          <button 
            v-for="cat in categories" :key="cat"
            @click="activeCategory = cat"
            :class="[
              'px-5 py-1.5 rounded-full whitespace-nowrap text-sm font-medium transition-all duration-200 border border-transparent active:scale-90',
              activeCategory === cat ? 'bg-customer-primary text-white' : 'text-gray-600 bg-transparent active:bg-gray-100'
            ]"
          >
            {{ cat }}
          </button>
        </div>
      </div>

      <h2 class="text-2xl font-medium mt-3 mb-4 text-black">Menu</h2>

      <div v-if="isLoading" class="flex justify-center items-center py-10">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-customer-primary"></div>
      </div>

      <div v-else-if="menusWithImages.length > 0" class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 sm:gap-6 mb-6">
        <div v-for="menu in menusWithImages" :key="menu.id" @click="goToMenu(menu)" class="flex flex-col bg-white p-3 rounded-2xl shadow-sm active:scale-[0.98] transition-all duration-300 cursor-pointer border border-gray-100">
          <div class="menu-card !mb-2 !shadow-none"> 
            <div 
              class="menu-image rounded-xl !transform-none"
              :style="{ backgroundImage: `url('${menu.image}')` }">
            </div>
            
            <div class="absolute bottom-2 right-2 flex items-center bg-white/95 backdrop-blur-md rounded-full shadow-sm border border-gray-100 px-1 py-1 gap-1 transition-all duration-300 origin-right"
                 :class="(getCartQuantity(menu.id) > 0 && showControls[menu.id]) ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-50 pointer-events-none z-0'">

              <button @click.stop="updateCartQuantity(menu, -1, $event)" :disabled="animatingMinus[menu.id]" class="w-6 h-6 flex items-center justify-center bg-gray-50 rounded-full active:bg-gray-200 transition-colors active:scale-90 disabled:opacity-50">
                <div v-if="animatingMinus[menu.id]" class="animate-spin rounded-full h-3 w-3 border-2 border-gray-400 border-t-transparent"></div>
                <img v-else :src="IconDelete" alt="minus" class="w-3 h-3 object-contain" />
              </button>

              <span class="text-sm font-bold w-4 text-center text-gray-800">{{ getCartQuantity(menu.id) }}</span>

              <button @click.stop="quickAddToCart(menu, $event)" :disabled="animatingPlus[menu.id]" class="w-6 h-6 flex items-center justify-center bg-customer-primary rounded-full transition-transform active:scale-90 disabled:opacity-50">
                <div v-if="animatingPlus[menu.id]" class="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent"></div>
                <img v-else :src="AddWhite" alt="plus" class="w-3 h-3 object-contain" />
              </button>
            </div>
            
            <button @click.stop="quickAddToCart(menu, $event)"
                    class="absolute bottom-2 right-2 w-8 h-8 bg-white/95 backdrop-blur-sm rounded-full flex items-center justify-center text-customer-primary shadow-sm transition-all duration-300 origin-center"
                    :class="(getCartQuantity(menu.id) > 0 && showControls[menu.id]) ? 'opacity-0 scale-50 pointer-events-none z-0' : 'opacity-100 scale-100 active:scale-90 z-10'">
              <div v-if="animatingPlus[menu.id]" class="animate-spin rounded-full h-4 w-4 border-2 border-customer-primary border-t-transparent"></div>
              <img v-else :src="AddGreen" alt="add" class="w-4 h-4 object-contain" />
            </button>
          </div>

          <div class="px-1">
            <h3 class="text-with-shadow text-[15px] leading-tight mt-1 font-medium text-gray-900">{{ menu.name }}</h3>
            <p class="text-with-shadow text-[15px] mt-0.5 font-bold text-gray-900">฿{{ menu.price }}</p>
          </div>
        </div>
      </div>

      <div v-if="!isLoading && menusWithoutImages.length > 0" class="flex flex-col gap-3">
        <div v-for="menu in menusWithoutImages" :key="menu.id" @click="goToMenu(menu)" class="flex items-center justify-between bg-white p-4 rounded-2xl shadow-sm border border-gray-100 active:scale-[0.98] transition-all duration-300 cursor-pointer">
          <div class="flex flex-col">
            <h3 class="text-lg font-medium text-black">{{ menu.name }}</h3>
            <p class="font-bold text-black">฿{{ menu.price }}</p>
          </div>
          
          <div class="relative flex items-center justify-end w-28 h-10">
            <div class="absolute right-0 flex items-center bg-gray-50 rounded-full p-1 border border-gray-100 gap-2 transition-all duration-300 origin-right"
                 :class="(getCartQuantity(menu.id) > 0 && showControls[menu.id]) ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-50 pointer-events-none z-0'">

              <button @click.stop="updateCartQuantity(menu, -1, $event)" :disabled="animatingMinus[menu.id]" class="w-8 h-8 flex items-center justify-center text-gray-400 active:bg-gray-200 transition-colors bg-white rounded-full shadow-sm active:scale-90 disabled:opacity-50">
                <div v-if="animatingMinus[menu.id]" class="animate-spin rounded-full h-4 w-4 border-2 border-gray-400 border-t-transparent"></div>
                <img v-else :src="IconDelete" alt="minus" class="w-4 h-4 object-contain" />
              </button>

              <span class="w-4 text-center font-bold text-lg text-gray-800">{{ getCartQuantity(menu.id) }}</span>

              <button @click.stop="quickAddToCart(menu, $event)" :disabled="animatingPlus[menu.id]" class="w-8 h-8 bg-customer-primary text-white rounded-full flex items-center justify-center shadow-md active:scale-90 transition-transform disabled:opacity-50">
                <div v-if="animatingPlus[menu.id]" class="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                <img v-else :src="AddWhite" alt="plus" class="w-4 h-4 object-contain" />
              </button>
            </div>

            <button @click.stop="quickAddToCart(menu, $event)"
                    class="absolute right-0 w-10 h-10 bg-customer-primary text-white rounded-full flex items-center justify-center shadow-lg transition-all duration-300 origin-center"
                    :class="(getCartQuantity(menu.id) > 0 && showControls[menu.id]) ? 'opacity-0 scale-50 pointer-events-none z-0' : 'opacity-100 scale-100 active:scale-90 z-10'">
              <div v-if="animatingPlus[menu.id]" class="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
              <img v-else :src="AddWhite" alt="add" class="w-5 h-5 object-contain" />
            </button>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>