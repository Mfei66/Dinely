<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffStore } from '../../stores/staff.js'
import api from '../../services/api.js'

const router = useRouter()
const staffStore = useStaffStore()

const displayName = ref('')
const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const error = ref('')
const loading = ref(false)
const showPassword = ref(false)

const handleRegister = async () => {
  error.value = ''

  if (!displayName.value || !username.value || !password.value || !confirmPassword.value) {
    error.value = 'Please fill in all fields'
    return
  }
  if (password.value.length < 8) {
    error.value = 'Password must be at least 8 characters'
    return
  }
  if (password.value !== confirmPassword.value) {
    error.value = 'Passwords do not match'
    return
  }

  loading.value = true
  try {
    // Send Google JWT as Authorization header for the register endpoint
    const googleJwt = localStorage.getItem('google_jwt')
    const res = await api.post('/auth/register', {
      username: username.value,
      password: password.value,
      display_name: displayName.value,
    }, {
      headers: googleJwt ? { Authorization: `Bearer ${googleJwt}` } : {}
    })

    // Registration successful — auto sign in
    staffStore.setRegistered(res.data.username, res.data.role, res.data.csrf_token)

    // Redirect to restaurant settings page
    router.replace('/staff/settings')
  } catch (err) {
    error.value = err.response?.data?.detail || 'Registration failed'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100">
    <div class="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm">
      <div class="flex flex-col items-center mb-8">
        <span class="material-symbols-outlined text-5xl text-staff-primary mb-2">person_add</span>
        <h1 class="text-2xl font-bold text-slate-800">Set Up Your Account</h1>
        <p class="text-sm text-slate-400 mt-1">Create your admin credentials</p>
      </div>

      <div class="space-y-4">
        <div>
          <label class="text-sm font-semibold text-slate-700">Display Name</label>
          <input
            v-model="displayName"
            type="text"
            placeholder="Your display name"
            class="w-full mt-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary"
          />
        </div>

        <div>
          <label class="text-sm font-semibold text-slate-700">Username</label>
          <input
            v-model="username"
            type="text"
            placeholder="Choose a username"
            class="w-full mt-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary"
          />
        </div>

        <div>
          <label class="text-sm font-semibold text-slate-700">Password</label>
          <div class="relative mt-1.5">
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Min 8 characters"
              class="w-full px-4 py-2.5 pr-10 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <span class="material-symbols-outlined text-lg">
                {{ showPassword ? 'visibility_off' : 'visibility' }}
              </span>
            </button>
          </div>
        </div>

        <div>
          <label class="text-sm font-semibold text-slate-700">Confirm Password</label>
          <input
            v-model="confirmPassword"
            type="password"
            placeholder="Re-enter password"
            @keyup.enter="handleRegister"
            class="w-full mt-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary"
          />
        </div>

        <p v-if="error" class="text-xs text-red-500">{{ error }}</p>

        <button
          @click="handleRegister"
          :disabled="loading"
          class="w-full bg-staff-primary hover:bg-staff-dark text-white font-semibold py-2.5 rounded-lg transition disabled:opacity-60"
        >
          {{ loading ? 'Creating account...' : 'Complete Setup' }}
        </button>
      </div>
    </div>
  </div>
</template>
