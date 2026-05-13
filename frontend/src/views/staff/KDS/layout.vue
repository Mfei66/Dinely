<script setup>
import { ref, watch, onMounted, onUnmounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useStaffStore } from '../../../stores/staff.js'
import api from '@/services/api.js'

const router = useRouter()
const route = useRoute()
const staffStore = useStaffStore()

const showProfileMenu = ref(false)
const showSidebar = ref(false)
const profileRef = ref(null)
const currentTimeStr = ref('')
const timerInterval = ref(null)
const orderCountInterval = ref(null)
const isPortrait = ref(window.matchMedia('(orientation: portrait)').matches)

const activeOrdersCount = ref(0)
const user = ref({
  display_name: localStorage.getItem('display_name') || 'Chef Member',
  role: localStorage.getItem('role') || 'KITCHEN',
  name: localStorage.getItem('name') || ''
})

const fetchActiveCount = async () => {
  try {
    const res = await api.get('/order_item/kitchen_order')

    // Backend now only returns PREPARING items, group by table
    const uniqueTables = new Set(res.data.map(item => item.table_id || item.order_id))
    activeOrdersCount.value = uniqueTables.size

  } catch (err) {
    console.error("Layout Fetch Error:", err)
    activeOrdersCount.value = 0
  }
}

const updateTime = () => {
  const now = new Date()
  currentTimeStr.value = now.toLocaleTimeString('th-TH', {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

const toggleProfile = () => { showProfileMenu.value = !showProfileMenu.value }

const logout = () => {
  staffStore.switchRole()
  showProfileMenu.value = false
  router.push({ name: 'role-select' })
}

const handleClickOutside = (e) => {
  if (profileRef.value && !profileRef.value.contains(e.target)) {
    showProfileMenu.value = false
  }
}

const navItems = [
  { route: 'staff-kitchen', path: '/kitchen', icon: 'receipt_long', label: 'Active Orders' },
  { route: 'staff-kitchen-history', path: '/kitchen/history', icon: 'history', label: 'History' },
  { route: 'staff-kitchen-inventory', path: '/kitchen/inventory', icon: 'inventory_2', label: 'Inventory' },
]

const isActive = (routeName) => route.name === routeName

watch(showSidebar, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})

const orientationQuery = window.matchMedia('(orientation: portrait)')
const handleOrientation = (e) => { isPortrait.value = e.matches }

onMounted(() => {
  updateTime()
  fetchActiveCount()

  timerInterval.value = setInterval(updateTime, 1000)
  orderCountInterval.value = setInterval(fetchActiveCount, 30000)

  orientationQuery.addEventListener('change', handleOrientation)
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  clearInterval(timerInterval.value)
  clearInterval(orderCountInterval.value)
  orientationQuery.removeEventListener('change', handleOrientation)
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <!-- Fixed top-right: Kitchen Time + Profile -->
  <div class="fixed top-3 right-4 z-[60] flex items-center gap-3">
    <div class="text-right">
      <p class="text-[8px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Kitchen Time</p>
      <p class="text-sm sm:text-lg font-black text-slate-900 leading-none">{{ currentTimeStr }}</p>
    </div>
    <div class="relative" ref="profileRef">
      <div
        @click.stop="toggleProfile"
        class="size-8 sm:size-10 rounded-full border-2 border-[#ff7b00] bg-slate-800 flex items-center justify-center cursor-pointer hover:scale-105 transition active:scale-95"
      >
        <span class="material-symbols-outlined text-white text-lg sm:text-xl">person</span>
      </div>

      <transition name="fade">
        <div
          v-if="showProfileMenu"
          class="absolute right-0 mt-3 w-44 sm:w-52 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-[100]"
        >
          <div class="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
            <p class="text-sm font-bold text-slate-800 truncate">
              {{ user.display_name || user.name || 'Staff' }}
            </p>
            <div class="flex mt-1">
              <p class="text-[9px] font-black bg-orange-100 text-[#ff7b00] px-2 py-0.5 rounded-full uppercase tracking-tighter">
                {{ user.role || 'Kitchen' }}
              </p>
            </div>
          </div>
          <button
            @click="logout"
            class="w-full text-left px-5 py-4 text-sm font-bold text-red-500 hover:bg-red-50 transition-colors flex items-center gap-3"
          >
            <span class="material-symbols-outlined text-lg">logout</span>
            Logout
          </button>
        </div>
      </transition>
    </div>
  </div>

  <!-- LANDSCAPE: Top navbar -->
  <div v-if="!isPortrait" class="flex flex-col">
    <header class="flex items-center justify-between border-b border-orange-500/10 bg-white px-4 sm:px-6 py-3 sticky top-0 z-50 shadow-sm">
      <div class="flex items-center gap-3 sm:gap-6 overflow-hidden">
        <div class="flex items-center gap-2 text-[#ff7b00] shrink-0 cursor-pointer" @click="router.push('/kitchen')">
          <span class="material-symbols-outlined text-2xl sm:text-3xl font-bold">restaurant</span>
          <h2 class="text-slate-900 text-base sm:text-xl font-bold tracking-tight uppercase truncate">Kitchen Display</h2>
        </div>

        <nav class="flex items-center gap-3 sm:gap-6 overflow-hidden">
          <router-link
            v-for="item in navItems" :key="item.route"
            :to="item.path"
            class="pb-1 text-[10px] sm:text-sm font-bold whitespace-nowrap transition-all"
            :class="isActive(item.route) ? 'text-[#ff7b00] border-b-2 border-[#ff7b00]' : 'text-slate-500 hover:text-slate-700'"
          >
            {{ item.label }} <template v-if="item.route === 'staff-kitchen'">({{ activeOrdersCount }})</template>
          </router-link>
        </nav>
      </div>

    </header>

    <RouterView />
  </div>

  <!-- PORTRAIT: Top header + bottom overlay nav -->
  <div v-else class="flex flex-col min-h-screen bg-slate-50">
    <header class="flex items-center justify-between border-b border-orange-500/10 bg-white px-4 py-3 sticky top-0 z-[55] shadow-sm">
      <div class="flex items-center gap-3 overflow-hidden">
        <button @click="showSidebar = !showSidebar" class="shrink-0">
          <span
            class="material-symbols-outlined text-2xl transition-all duration-300"
            :class="showSidebar ? 'rotate-[360deg] text-[#ff7b00]' : 'rotate-0 text-slate-600'"
          >menu</span>
        </button>
        <div class="flex items-center gap-2 text-[#ff7b00] shrink-0 cursor-pointer" @click="router.push('/kitchen')">
          <span class="material-symbols-outlined text-2xl font-bold">restaurant</span>
          <h2 class="text-slate-900 text-base font-bold tracking-tight uppercase truncate">Kitchen Display</h2>
        </div>
      </div>
    </header>

    <main class="flex-1 overflow-auto">
      <RouterView />
    </main>

    <!-- Left overlay sidebar (full height below header) -->
    <transition name="slide-left">
      <aside v-if="showSidebar" class="fixed top-0 left-0 bottom-0 z-50 bg-white border-r border-slate-200 w-56 shadow-lg p-3 pt-20 space-y-1">
        <button
          v-for="item in navItems" :key="item.route"
          @click="router.push(item.path); showSidebar = false"
          :class="[
            'flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all text-left',
            isActive(item.route)
              ? 'bg-orange-50 text-[#ff7b00]'
              : 'text-slate-600 hover:bg-slate-100'
          ]"
        >
          <span class="material-symbols-outlined text-xl w-6">{{ item.icon }}</span>
          <span class="font-medium text-sm">
            {{ item.label }}
            <template v-if="item.route === 'staff-kitchen'">({{ activeOrdersCount }})</template>
          </span>
        </button>
      </aside>
    </transition>

    <!-- Backdrop to close nav -->
    <transition name="fade">
      <div v-if="showSidebar" class="fixed inset-0 z-40 bg-black/20" @click="showSidebar = false"></div>
    </transition>
  </div>
</template>

<style scoped>
.slide-left-enter-active,
.slide-left-leave-active {
  transition: transform 0.25s ease;
}
.slide-left-enter-from,
.slide-left-leave-to {
  transform: translateX(-100%);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
