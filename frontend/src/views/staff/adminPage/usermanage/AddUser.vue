<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { useCacheStore } from '@/stores/cache'

onMounted(() => { document.body.style.overflow = 'hidden' })
onUnmounted(() => { document.body.style.overflow = '' })

const router = useRouter()
const cache = useCacheStore()

const form = ref({
  id: null,
  fullName: '',
  username: '',
  role: '',
  password: '',
})

const errors = ref({})
const loading = ref(false)

const roles = ref(['admin', 'kitchen', 'cashier'])

const closeModal = () => {
  router.back()
}

const validateForm = () => {
  errors.value = {}
  let isValid = true

  if (!form.value.fullName.trim()) {
    errors.value.fullName = 'Full Name is required'
    isValid = false
  }

  if (!form.value.username.trim()) {
    errors.value.username = 'Username is required'
    isValid = false
  }

  if (!form.value.role) {
    errors.value.role = 'Please select a role'
    isValid = false
  }

  if (form.value.password.length < 6) {
    errors.value.password = 'Password must be at least 6 characters'
    isValid = false
  }

  return isValid
}

const saveUser = async () => {
  if (!validateForm()) return

  loading.value = true

  try {
    await new Promise(resolve => setTimeout(resolve, 800))

    const storedUsers = JSON.parse(localStorage.getItem('appUsers')) || []

    const payload = {
      username: form.value.username,      
      display_name: form.value.fullName,
      password: form.value.password,
      role: form.value.role.toLowerCase(), 
      is_active: true     
    }

    await api.post('/staff/create', payload)
    cache.invalidate('users')
    router.push({ name: 'staff-users' })

  } catch (err) {
    console.error(err)
    alert('An error occurred while creating user')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="loading"
      class="fixed inset-0 z-[60] cursor-wait bg-white/20"
    ></div>

    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <div class="relative w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">

        <div class="bg-gradient-to-r from-orange-600 to-orange-400 px-6 py-5 text-white">
          <div class="flex items-start justify-between">
            <div>
              <h3 class="text-2xl font-bold tracking-wide">
                Create New User
              </h3>
              <p class="mt-1 text-sm text-orange-100">
                Add a new member to your organization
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

        <div class="flex-1 overflow-y-auto px-8 py-8">
          <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">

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
                Password *
              </label>

              <input
                v-model="form.password"
                type="password"
                placeholder="Minimum 8 characters"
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
                class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/30 outline-none transition"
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
            class="rounded-xl bg-orange-600 px-6 py-2.5 font-semibold text-white shadow-md transition hover:bg-orange-700 active:scale-95"
          >
            {{ loading ? 'Creating...' : 'Create User' }}
          </button>
        </div>

      </div>
    </div>
  </Teleport>
</template>