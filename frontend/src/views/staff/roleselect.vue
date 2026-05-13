<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffStore } from '../../stores/staff.js'

const router = useRouter()
const staffStore = useStaffStore()
const selected = ref(null)
const loading = ref(false)
const error = ref('')
const username = ref('')
const password = ref('')
const showPassword = ref(false)

// Detect if we arrived via Google SSO
const isSSOMode = computed(() => !!localStorage.getItem('google_jwt'))
const ssoStoreId = computed(() => localStorage.getItem('store_id'))

const roles = [
  {
    key: 'admin',
    label: 'Admin',
    desc: 'Full system management',
    icon: 'manage_accounts',
    requiresLogin: true,
  },
  {
    key: 'cashier',
    label: 'Cashier',
    desc: 'Manage tables and payments',
    icon: 'point_of_sale',
    requiresLogin: true,
  },
  {
    key: 'kitchen',
    label: 'Kitchen',
    desc: 'View and manage orders',
    icon: 'restaurant',
    requiresLogin: true,
  },
]

async function handleConfirm() {
  if (!selected.value) return

  if (!username.value || !password.value) {
    error.value = 'Please enter username and password'
    return
  }
  loading.value = true
  error.value = ''
  try {
    await staffStore.login(username.value, password.value, ssoStoreId.value, selected.value)
    const roleRedirect = { admin: '/staff/menu', cashier: '/table', kitchen: '/kitchen' }
    router.push(roleRedirect[staffStore.role] || '/staff/menu')
  } catch (err) {
    error.value = err.response?.data?.detail || 'Invalid username or password'
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100">
    <div class="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm">

      <div class="flex flex-col items-center mb-8">
        <span class="material-symbols-outlined text-5xl text-staff-primary mb-2">{{ isSSOMode ? 'verified_user' : 'badge' }}</span>
        <h1 class="text-2xl font-bold text-slate-800">Select Role</h1>
        <p class="text-sm text-slate-400 mt-1">Sign in with your staff credentials</p>
      </div>

      <div class="space-y-3 mb-6">
        <button
          v-for="r in roles"
          :key="r.key"
          @click="selected = r.key"
          :disabled="loading"
          class="w-full flex items-center gap-4 px-4 py-3 rounded-xl border text-left transition"
          :class="selected === r.key
            ? 'border-staff-primary bg-staff-primary/5 ring-2 ring-staff-primary'
            : 'border-slate-200 hover:border-slate-300'"
        >
          <span class="material-symbols-outlined text-3xl"
            :class="selected === r.key ? 'text-staff-primary' : 'text-slate-400'">
            {{ r.icon }}
          </span>
          <div class="flex-1">
            <p class="text-sm font-semibold text-slate-800">{{ r.label }}</p>
            <p class="text-xs text-slate-400">{{ r.desc }}</p>
          </div>
          <span class="material-symbols-outlined text-base" :class="selected === r.key ? 'text-staff-primary' : 'text-slate-300'">
            {{ selected === r.key ? 'check_circle' : 'lock' }}
          </span>
        </button>
      </div>

      <!-- Credentials (shown when a role is selected) -->
      <div v-if="selected" class="space-y-3 mb-4">
        <div>
          <label class="text-sm font-semibold text-slate-700">Username</label>
          <input
            v-model="username"
            type="text"
            placeholder="Enter username"
            class="w-full mt-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-staff-primary"
          />
        </div>
        <div>
          <label class="text-sm font-semibold text-slate-700">Password</label>
          <div class="relative mt-1.5">
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Enter password"
              @keyup.enter="handleConfirm"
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
      </div>

      <p v-if="error" class="text-xs text-red-500 mb-3">{{ error }}</p>

      <button
        @click="handleConfirm"
        :disabled="!selected || loading"
        class="w-full bg-staff-primary hover:bg-staff-dark text-white font-semibold py-2.5 rounded-lg transition disabled:opacity-40"
      >
        {{ loading ? 'Signing in...' : 'Continue' }}
      </button>

      <button
        @click="staffStore.signOut()"
        :disabled="loading"
        class="w-full mt-3 text-sm text-red-400 hover:text-red-600 font-medium py-2 transition"
      >
        Sign Out
      </button>

    </div>
  </div>
</template>
