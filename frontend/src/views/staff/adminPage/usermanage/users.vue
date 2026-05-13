<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/services/api'
import { useCacheStore } from '@/stores/cache'

const router = useRouter()
const route = useRoute()
const cache = useCacheStore()
const search = ref('')
const selectedRole = ref('All')
const loading = ref(true)
const users = ref([])
const selectedStatus = ref('All')

const fetchUsersFromApi = async () => {
  try {
    const res = await api.get('/staff/all')
    users.value = res.data
    cache.set('users', users.value)
  } catch (error) {
    console.error('Error fetching users:', error)
    if (!users.value.length) alert('Failed to load users data')
  }
}

const fetchUsers = async (force = false) => {
  const cached = cache.get('users')
  if (!force && cached) {
    users.value = cached
    loading.value = false
    if (!cache.isFresh('users')) fetchUsersFromApi()
    return
  }
  loading.value = true
  await fetchUsersFromApi()
  loading.value = false
}

watch(() => route.name, (name) => {
  if (name === 'staff-users') fetchUsers()
}, { immediate: true })

const goToAddUser = () => {
  router.push({ name: 'staff-user-addUser' })
}

const editUser = (user) => {
  router.push({
    name: 'staff-user-edit',
    params: { id: user.id }
  })
}

const uniqueRoles = computed(() => [
  'All',
  ...new Set(users.value.map(u => u.role))
])

const deleteUser = async (user) => {
  if (!confirm(`Are you sure you want to delete ${user.display_name}?`)) return
  
  try {
    await api.delete(`/staff/${user.id}`)
    users.value = users.value.filter(u => u.id !== user.id)
    cache.set('users', users.value)
  } catch (error) {
    alert('Cannot delete user: ' + (error.response?.data?.detail || 'Server Error'))
  }
}

const roleColor = (role) => {
  const r = String(role).toLowerCase()
  if (r === 'admin') return 'bg-red-100 text-red-700 border border-red-200'
  if (r === 'cashier') return 'bg-emerald-100 text-emerald-700 border border-emerald-200'
  if (r === 'kitchen') return 'bg-blue-100 text-blue-700 border border-blue-200'
  return 'bg-slate-100 text-slate-700 border border-slate-200'
}

const getRoleIcon = (role) => {
  const r = String(role).toLowerCase()
  if (r === 'admin') return 'admin_panel_settings' 
  if (r === 'kitchen') return 'chef_hat'            
  if (r === 'cashier') return 'calculate'         
  return 'person'                                  
}

const filteredUsers = computed(() => {
  if (!users.value) return []

  const result = users.value.filter(user => {
    const roleMatch = selectedRole.value === 'All' || user.role === selectedRole.value
    const statusMatch = selectedStatus.value === 'All' || 
                        (selectedStatus.value === 'Active' ? user.is_active : !user.is_active)
    const searchTerm = search.value.toLowerCase()
    const searchMatch = String(user.display_name || '').toLowerCase().includes(searchTerm) || 
                        String(user.username || '').toLowerCase().includes(searchTerm)
    return roleMatch && statusMatch && searchMatch
  })

  return result.sort((a, b) => {
    const nameA = (a.display_name || '').toLowerCase()
    const nameB = (b.display_name || '').toLowerCase()
    return nameA.localeCompare(nameB)
  })
})
</script>

<template>
<div class="bg-staff-bg min-h-screen p-4 md:p-8">

  <div class="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
    <div>
      <h2 class="text-2xl font-bold text-slate-900">
        User Management
      </h2>
      <p class="text-sm text-slate-500 mt-1">
        Manage system users and permissions
      </p>
    </div>

    <div class="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
      <div class="relative sm:w-auto">
        <input
          v-model="search"
          type="text"
          placeholder="Search by name or username..."
          class="w-full px-4 py-2.5 pr-12 bg-slate-100 rounded-lg text-sm focus:ring-2 focus:ring-staff-primary outline-none transition"
        />
        <span class="material-symbols-outlined absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
          search
        </span>
      </div>

      <button
        @click="goToAddUser"
        class="hidden md:inline-flex bg-staff-primary hover:bg-staff-dark text-white px-5 py-2.5 rounded-lg font-semibold transition shadow-sm hover:shadow-md whitespace-nowrap"
      >
        + Create User
      </button>
    </div>
  </div>

  <!-- Filters -->
  <div class="bg-white p-4 rounded-xl shadow border border-slate-200 mb-6 space-y-4">
    <div class="flex items-center gap-3 overflow-x-auto">
      <select
        v-model="selectedRole"
        class="px-4 py-2 text-sm bg-slate-100 rounded-lg w-1/2 md:w-auto"
      >
        <option value="All">All Roles</option>
        <option
          v-for="role in uniqueRoles.filter(r => r !== 'All')"
          :key="role"
          :value="role"
        >
          {{ role === 'All' ? role : role.charAt(0).toUpperCase() + role.slice(1) }}
        </option>
      </select>

      <select v-model="selectedStatus" class="px-4 py-2 text-sm bg-slate-100 rounded-lg min-w-[140px]">
        <option value="All">All Status</option>
        <option value="Active">Active</option>
        <option value="Inactive">Inactive</option>
      </select>

      <div class="text-sm text-slate-500 md:ml-auto flex">
        Showing
        <span class="font-semibold mx-1">
          {{ filteredUsers.length }}
        </span>
        users
      </div>
    </div>
  </div>

  <div v-if="loading" class="flex justify-center items-center py-20">
    <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
  </div>

  <template v-else>
  <!-- Desktop Table -->
  <div class="hidden md:block bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
    <table class="w-full table-fixed text-left">
      <thead class="bg-slate-100 text-black">
        <tr class="text-base font-semibold text-slate-800">
          <th class="w-1/3 px-6 py-4 font-bold">User</th>
          <th class="w-1/3 px-6 py-4 font-bold">Username</th>
          <th class="w-1/6 px-6 py-4 font-bold">Role</th>
          <th class="w-1/6 px-6 py-4 font-bold text-right">Actions</th>
        </tr>
      </thead>

      <tbody class="divide-y">

        <tr
          v-for="user in filteredUsers"
          :key="user.id"
          class="hover:bg-slate-50"
        >
          <td class="px-6 py-4">
            <div class="flex items-center gap-3 min-w-0">
              <div class="relative shrink-0">
                <div :class="[
                    'size-12 rounded-2xl border flex items-center justify-center',
                    user.is_owner ? 'bg-amber-50 border-amber-300 text-amber-600' : 'bg-slate-100 border-slate-200 text-slate-500'
                  ]">
                  <span class="material-symbols-outlined text-2xl">
                    {{ getRoleIcon(user.role) }}
                  </span>
                </div>

                <span
                  :class="[
                    'absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white shadow-sm',
                    user.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                  ]"
                  :title="user.is_active ? 'Active' : 'Inactive'"
                ></span>
              </div>

              <div class="flex flex-col min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-semibold text-sm text-slate-900 truncate">
                    {{ user.display_name }}
                  </span>
                </div>
                <span v-if="!user.is_active" class="text-[10px] text-red-500 font-bold uppercase tracking-wider leading-none mt-0.5">
                  Disabled
                </span>
              </div>
            </div>
          </td>

          <td class="px-6 py-4 text-sm text-slate-500">
            {{ user.username }}
          </td>

          <td class="px-6 py-4">
            <span
              :class="[
                'px-2.5 py-0.5 rounded-full text-xs font-semibold',
                roleColor(user.role)
              ]"
            >
              {{ user.role.charAt(0).toUpperCase() + user.role.slice(1) }}
            </span>
          </td>

          <td class="px-6 py-4 text-right space-x-2">
            <button
              @click="editUser(user)"
              :disabled="!user.can_edit"
              class="text-slate-400 hover:text-primary disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-slate-400"
            >
              <span class="material-symbols-outlined text-lg">
                edit
              </span>
            </button>
            <button
              @click="deleteUser(user)"
              :disabled="user.is_owner || !user.can_edit"
              class="text-slate-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-slate-400"
            >
              <span class="material-symbols-outlined text-lg">
                delete
              </span>
            </button>
          </td>
        </tr>

        <tr v-if="filteredUsers.length === 0">
            <td colspan="6" class="text-center py-8 text-slate-400">
              No users found
            </td>
          </tr>

      </tbody>
    </table>
  </div>

  <!-- Mobile Cards -->
  <div class="md:hidden space-y-4">

    <div
      v-for="user in filteredUsers"
      :key="user.id"
      class="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-sm border border-slate-100"
    >
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3 min-w-0">
          <div :class="[
              'size-12 rounded-2xl border flex items-center justify-center',
              user.is_owner ? 'bg-amber-50 border-amber-300 text-amber-600' : 'bg-slate-100 border-slate-200 text-slate-500'
            ]">
            <span class="material-symbols-outlined text-2xl">{{ getRoleIcon(user.role) }}</span>
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <p class="font-bold text-slate-900 truncate">
                {{ user.display_name }}
              </p>
            </div>
            <p class="text-xs text-slate-500 truncate">
              {{ user.username }}
            </p>
          </div>
        </div>

        <div class="flex flex-col items-end gap-2">
          <span
            :class="[
              'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider',
              roleColor(user.role)
            ]"
          >
            {{ user.role.charAt(0).toUpperCase() + user.role.slice(1) }}
          </span>
        </div>

        <div class="flex gap-3">
          <button
            @click="editUser(user)"
            :disabled="!user.can_edit"
            class="text-slate-400 hover:text-primary disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-slate-400"
          >
            <span class="material-symbols-outlined text-lg">
              edit
            </span>
          </button>
          <button
            @click="deleteUser(user)"
            :disabled="user.is_owner || !user.can_edit"
            class="text-slate-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-slate-400"
          >
            <span class="material-symbols-outlined text-lg">
              delete
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>

  <button
    @click="goToAddUser"
    class="md:hidden fixed bottom-6 right-6 bg-staff-primary/90 backdrop-blur text-white h-14 w-14 rounded-full shadow-xl flex items-center justify-center transition active:scale-95"
  >
    <span class="material-symbols-outlined text-2xl">
      add
    </span>
  </button>
  </template>

  <router-view />
</div>
</template>