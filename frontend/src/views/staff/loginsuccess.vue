<script setup>
import { onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useStaffStore } from '../../stores/staff.js'

const router = useRouter()
const route = useRoute()
const staffStore = useStaffStore()
const error = ref('')

onMounted(() => {
  const token = route.query.token
  if (!token) {
    error.value = 'No token received from Google'
    return
  }

  try {
    // Decode JWT payload (base64url)
    const parts = token.split('.')
    if (parts.length !== 3) throw new Error('Invalid token format')
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))

    const isRegistered = payload.is_registered
    const storeId = payload.store_id

    if (!isRegistered) {
      // New user: save token info and redirect to registration
      staffStore.setGoogleAuth(token, storeId)
      router.replace('/staff/register')
    } else {
      // Existing registered user: save store info and redirect to role-select for credential verification
      staffStore.setGoogleAuth(token, storeId)
      router.replace({ name: 'role-select' })
    }
  } catch (err) {
    error.value = 'Failed to process login: ' + err.message
  }
})
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100">
    <div class="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm text-center">
      <div v-if="error" class="space-y-4">
        <span class="material-symbols-outlined text-5xl text-red-400">error</span>
        <p class="text-sm text-red-500">{{ error }}</p>
        <button @click="$router.push('/staff/login')" class="text-sm text-staff-primary hover:underline">
          Back to login
        </button>
      </div>
      <div v-else class="space-y-4">
        <div class="animate-spin inline-block w-8 h-8 border-4 border-staff-primary border-t-transparent rounded-full"></div>
        <p class="text-sm text-slate-500">Signing you in...</p>
      </div>
    </div>
  </div>
</template>
