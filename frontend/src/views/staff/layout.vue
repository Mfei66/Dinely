<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStaffStore } from '../../stores/staff.js'

const route = useRoute()
const router = useRouter()
const staffStore = useStaffStore()

const isOpen = ref(false)

const navigationBars = [
  { route: 'staff-menu', icon: 'menu_book', label: 'Menu', roles: ['admin'] },
  { route: 'staff-tables', icon: 'table_restaurant', label: 'Tables', roles: ['admin'] },
  { route: 'staff-users', icon: 'group', label: 'Users', roles: ['admin'] },
  { route: 'staff-statistics', icon: 'analytics', label: 'Statistics', roles: ['admin'] },
  { route: 'staff-settings', icon: 'settings', label: 'Settings', roles: ['admin'] },
]

const visibleTabs = computed(() => {
  return navigationBars.filter(tab =>
    tab.roles.includes(staffStore.role)
  )
})

const isActive = (routeName) => {
  return route.name === routeName
}

const goTo = (name) => {
  router.push({ name })
  isOpen.value = false
}

const logout = () => {
  staffStore.switchRole()
  router.push({ name: 'role-select' })
}

watch(isOpen, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})
</script>

<template>
  <div class="flex min-h-screen bg-gray-100">

    <!-- (Mobile) -->
    <div
      v-if="isOpen"
      @click="isOpen = false"
      class="fixed inset-0 bg-black/40 z-40 md:hidden"
    ></div>

    <aside
      :class="[
        'fixed md:sticky md:top-0 z-50 bg-white border-r border-gray-200 w-64 h-[100dvh] transition-transform duration-300 flex flex-col',
        isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      ]"
    >
      <!-- Header -->
      <div class="p-4 border-b flex items-center justify-between">
        <h1 class="text-lg font-bold text-gray-700">
          Admin Panel
        </h1>

        <button class="md:hidden" @click="isOpen = false">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <!-- Nav Menu -->
      <nav class="flex-1 p-3 space-y-1">
        <button
          v-for="item in visibleTabs"
          :key="item.route"
          @click="goTo(item.route)"
          :class="[
            'flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all text-left',
            isActive(item.route)
              ? 'bg-orange-50 text-[#ff7b00]'
              : 'text-slate-600 hover:bg-slate-100'
          ]"
        >
          <span class="material-symbols-outlined text-xl w-6">
            {{ item.icon }}
          </span>

          <span class="font-medium">
            {{ item.label }}
          </span>
        </button>
      </nav>

      <!-- footer -->
      <div class="p-4 border-t">
        <button
          @click="logout"
          class="flex items-center gap-3 w-full px-4 py-2 rounded-lg text-red-500 hover:bg-red-50 transition"
        >
          <span class="material-symbols-outlined">
            logout
          </span>
          <span>Logout</span>
        </button>
      </div>

    </aside>

 
    <div class="flex-1 flex flex-col">

      <!-- (Mobile) -->
      <header class="md:hidden bg-white border-b p-4 flex items-center gap-3">
        <button @click="isOpen = true">
          <span class="material-symbols-outlined">menu</span>
        </button>
      </header>
      <main class="flex-1">
        <router-view />
      </main>

    </div>

  </div>
</template>