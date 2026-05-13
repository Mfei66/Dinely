<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '../../api.js'

const router = useRouter()
const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const displayName = ref('')
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)

onMounted(async () => {
  const res = await api.get('/staff/has_admin')
  if (res.data.has_admin) router.push({ name: 'login' })
  // router.push('/staff/login')
})

const handleSetup = async () => {
  if (!username.value || !password.value || !displayName.value) {
    error.value = 'Please fill in all fields'
    return
  }
  if (password.value !== confirmPassword.value) {
    error.value = 'Passwords do not match'
    return
  }
  loading.value = true
  error.value = ''
  try {
    await api.post('/staff/setup', {
      username: username.value,
      password: password.value,
      display_name: displayName.value,
      role: 'admin',
      is_active: true
    })
    router.push({ name: 'login' })
    // router.push('/staff/login')
  } catch (err) {
    error.value = err.response?.data?.detail || 'Failed to create admin'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100">
    <div class="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm">
      <div class="flex flex-col items-center mb-8">
        <span class="material-symbols-outlined text-5xl text-staff-primary mb-2">admin_panel_settings</span>
        <h1 class="text-2xl font-bold text-slate-800">Setup Admin</h1>
        <p class="text-sm text-slate-400 mt-1">Create your first admin account</p>
      </div>

      <div class="space-y-4">
        <div>
          <label class="text-sm font-semibold text-slate-700">Display Name</label>
          <input v-model="displayName" type="text" placeholder="Enter display name"
            class="w-full mt-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary" />
        </div>

        <div>
          <label class="text-sm font-semibold text-slate-700">Username</label>
          <input v-model="username" type="text" placeholder="Enter username"
            class="w-full mt-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary" />
        </div>

        <div>
          <label class="text-sm font-semibold text-slate-700">Password</label>
          <div class="relative mt-1.5">
            <input v-model="password" :type="showPassword ? 'text' : 'password'" placeholder="Enter password"
              class="w-full px-4 py-2.5 pr-10 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary" />
            <button type="button" @click="showPassword = !showPassword"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <span class="material-symbols-outlined text-lg">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
            </button>
          </div>
        </div>

        <div>
          <label class="text-sm font-semibold text-slate-700">Confirm Password</label>
          <input v-model="confirmPassword" :type="showPassword ? 'text' : 'password'" placeholder="Confirm password"
            class="w-full mt-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary" />
        </div>

        <p v-if="error" class="text-xs text-red-500">{{ error }}</p>

        <button @click="handleSetup" :disabled="loading"
          class="w-full bg-staff-primary hover:bg-staff-dark text-white font-semibold py-2.5 rounded-lg transition disabled:opacity-60">
          {{ loading ? 'Creating...' : 'Create Admin' }}
        </button>
      </div>
    </div>
  </div>
</template>