<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/services/api'
import { useCacheStore } from '@/stores/cache'

onMounted(() => { document.body.style.overflow = 'hidden' })
onUnmounted(() => { document.body.style.overflow = '' })

const router = useRouter()
const cache = useCacheStore()
const route = useRoute()
const userId = route.params.id

const form = ref({
  fullName: '',
  username: '',
  role: '',
  password: '',
  is_active: true,
})

const errors = ref({})
const loading = ref(false)
const saving = ref(false)
const isOwner = ref(false)

const roles = ref(['admin', 'kitchen', 'cashier'])

const fetchUser = async () => {
  loading.value = true
  try {
    const res = await api.get(`/staff/${userId}`)
    const data = res.data
    isOwner.value = data.is_owner || false
    form.value = {
      fullName: data.display_name,
      username: data.username,
      role: data.role ? data.role.toLowerCase().trim() : '',
      password: '',
      is_active: data.is_active,
    }
  } catch (err) {
    console.error('Fetch Error:', err)
    alert('User not found')
    closeModal()
  } finally {
    loading.value = false
  }
}

onMounted(fetchUser)

// Validation
const validateForm = () => {
  errors.value = {}
  let isValid = true

  if (!form.value.fullName.trim()) {
    errors.value.fullName = 'Full Name is required'
    isValid = false
  }

  if (!form.value.username.trim()) {
    errors.value.username = 'Username is Required'
    isValid = false
  }

  if (!form.value.role) {
    errors.value.role = 'Please select a role'
    isValid = false
  }

  if (form.value.password && form.value.password.length < 8) {
    errors.value.password = 'Password must be at least 8 characters'
    isValid = false
  }

  return isValid
}

const saveUser = async () => {
  if (!validateForm()) return

  saving.value = true

  try {
    const payload = {
      username: form.value.username,
      display_name: form.value.fullName,
    }

    if (!isOwner.value) {
      payload.role = form.value.role.toLowerCase()
      payload.is_active = form.value.is_active
    }

    if (form.value.password && form.value.password.length >= 8) {
      payload.password = form.value.password
    }

    await api.patch(`/staff/${userId}`, payload)
    cache.invalidate('users')
    router.push({ name: 'staff-users' })

  } catch (err) {
    console.error('Update Error:', err)
    alert(err.response?.data?.detail || 'Failed to update user')
  } finally {
    saving.value = false
  }
}

const closeModal = () => {
  router.push({ name: 'staff-users' })
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="loading || saving"
      class="fixed inset-0 z-[60] cursor-wait bg-white/20"
    ></div>

    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <div class="relative w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">

        <div class="bg-gradient-to-r from-orange-600 to-orange-400 px-6 py-5 text-white">
          <div class="flex items-start justify-between">
            <div>
              <h3 class="text-2xl font-bold tracking-wide">
                Edit User Profile
              </h3>
              <p class="mt-1 text-sm text-orange-100">
                Update member information
              </p>
            </div>

            <button
              @click="closeModal"
              class="text-white/80 transition hover:text-white"
            >
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        <div class="flex-1 space-y-8 overflow-y-auto px-8 py-8">

          <div v-if="loading && !form.fullName" class="flex items-center justify-center py-20">
            <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
          </div>

          <div v-else class="grid grid-cols-1 gap-6 sm:grid-cols-2">

            <div class="sm:col-span-2">
              <label class="text-sm font-semibold text-slate-700">
                Full Name *
              </label>

              <input
                v-model="form.fullName"
                type="text"
                placeholder="Enter full name..."
                class="mt-2 w-full rounded-xl border bg-white px-4 py-3 placeholder:text-slate-400 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 outline-none transition"
                :class="errors.fullName ? 'border-red-400' : 'border-slate-300'"
              />

              <p
                v-if="errors.fullName"
                class="mt-1 text-xs text-red-500"
              >
                {{ errors.fullName }}
              </p>
            </div>

            <div>
              <label class="text-sm font-semibold text-slate-700">
                Username *
              </label>

              <input
                v-model="form.username"
                type="text"
                placeholder="Enter username..."
                class="mt-2 w-full rounded-xl border bg-white px-4 py-3 placeholder:text-slate-400 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 outline-none transition"
                :class="errors.username ? 'border-red-400' : 'border-slate-300'"
              />

              <p
                v-if="errors.username"
                class="mt-1 text-xs text-red-500"
              >
                {{ errors.username }}
              </p>
            </div>

            <div>
              <label class="text-sm font-semibold text-slate-700">
                New Password (Optional)
              </label>

              <input
                v-model="form.password"
                type="password"
                placeholder="Enter new password..."
                class="mt-2 w-full rounded-xl border bg-white px-4 py-3 placeholder:text-slate-400 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 outline-none transition"
                :class="errors.password ? 'border-red-400' : 'border-slate-300'"
              />

              <p
                v-if="errors.password"
                class="mt-1 text-xs text-red-500"
              >
                {{ errors.password }}
              </p>
            </div>

            <div class="sm:col-span-2">
              <label class="text-sm font-semibold text-slate-700">
                User Role *
              </label>

              <select
                v-model="form.role"
                :disabled="isOwner"
                class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 outline-none transition disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <option value="" disabled>Select Role</option>
                <option
                  v-for="role in roles"
                  :key="role"
                  :value="role"
                >
                  {{ role.charAt(0).toUpperCase() + role.slice(1) }}
                </option>
              </select>
              <p v-if="isOwner" class="mt-1.5 text-xs text-amber-600">Store owner's role cannot be changed</p>
            </div>

            <div class="sm:col-span-2 flex items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <label class="relative inline-flex items-center" :class="isOwner ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'">
                <input type="checkbox" v-model="form.is_active" :disabled="isOwner" class="sr-only peer">
                <div class="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
              </label>
              <span class="text-sm font-medium text-slate-700">
                {{ form.is_active ? 'Account Active' : 'Account Disabled' }}
              </span>
              <span v-if="isOwner" class="text-xs text-amber-600 ml-auto">Owner cannot be deactivated</span>
            </div>

          </div>
        </div>

        <div class="flex justify-end gap-4 border-t bg-slate-50 px-8 py-5">
          <button
            @click="closeModal"
            class="rounded-xl border border-slate-300 px-6 py-2.5 text-slate-600 transition hover:bg-slate-100"
          >
            Cancel
          </button>

          <button
            @click="saveUser"
            :disabled="loading || saving"
            class="flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-6 py-2.5 font-semibold text-white shadow-md transition hover:bg-orange-700 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
          >
            <svg v-if="saving" class="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>{{ saving ? 'Saving...' : loading ? 'Loading...' : 'Save Changes' }}</span>
          </button>
        </div>

      </div>
    </div>
  </Teleport>
</template>