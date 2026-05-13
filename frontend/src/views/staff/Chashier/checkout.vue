<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '@/services/api'

const route = useRoute()
const router = useRouter()
const tableId = ref(route.params.table_id || '')

const orderData = ref(null)
const tableNumber = ref(null)
const loading = ref(true)
const paymentMethod = ref('cash')
const taxRate = ref(0)
const serviceChargeRate = ref(0)
const restaurantName = ref('')
const staffName = computed(() => user.value.display_name || 'Staff Member')
const currencySymbol = ref('฿')

const showReceipt = ref(false)
const orderNumber = ref(null)
const checkingOut = ref(false)

const user = ref({
  display_name: localStorage.getItem('display_name') || 'Staff',
  role: localStorage.getItem('role') || 'CASHIER',
})

const updateQtyInBackend = async (item) => {
  try {
    await api.patch(`/order_item/${item.id}`, { quantity: item.quantity })
  } catch (err) {
    console.error('Update quantity error:', err)
  }
}

const deleteItemInBackend = async (itemId) => {
  try {
    await api.delete(`/order_item/${itemId}`)
  } catch (err) {
    console.error('Delete item error:', err)
  }
}

const increaseQty = (item) => {
  item.quantity++
  updateQtyInBackend(item)
}

const decreaseQty = (item) => {
  item.quantity--
  if (item.quantity <= 0) {
    const idx = orderData.value.order_items.indexOf(item)
    if (idx !== -1) orderData.value.order_items.splice(idx, 1)
    deleteItemInBackend(item.id)
  } else {
    updateQtyInBackend(item)
  }
}

const removeItem = (index) => {
  const item = orderData.value.order_items[index]
  orderData.value.order_items.splice(index, 1)
  deleteItemInBackend(item.id)
}

const subtotal = computed(() => {
  if (!orderData.value || !orderData.value.order_items) return 0
  return orderData.value.order_items.reduce((sum, item) => {
    const basePrice = Number(item.unit_price)
    let addonTotal = 0
    if (item.add_ons && typeof item.add_ons === 'object') {
      addonTotal = Object.values(item.add_ons).reduce((acc, price) => acc + (Number(price) || 0), 0)
    }
    return sum + ((basePrice + addonTotal) * item.quantity)
  }, 0)
})

const serviceCharge = computed(() => subtotal.value * (serviceChargeRate.value / 100))
const tax = computed(() => (subtotal.value + serviceCharge.value) * (taxRate.value / 100))
const totalAmount = computed(() => subtotal.value + serviceCharge.value + tax.value)

const fetchOrderSummary = async () => {
  try {

    const [ordersRes, settingsRes, menuRes] = await Promise.all([
      api.get(`/order/get_table/${tableId.value}`),
      api.get('/restaurant_setting/all'),
      api.get('/menu_item/all')
    ])

    const orders = ordersRes.data || []
    if (orders.length === 0) {
      alert('No pending orders found for this table.')
      router.push({ name: 'staff-table' })
      return
    }

    // Build menu item image map
    const menuImageMap = {}
    for (const m of (menuRes.data || [])) {
      menuImageMap[m.id] = m.image_url || null
    }

    // Merge all order items from all pending orders into one view
    const allItems = orders.flatMap(o => o.order_items || [])
    allItems.forEach(item => {
      item.image_url = menuImageMap[item.menu_item_id] || null
    })
    orderData.value = {
      id: orders[0].id,
      table_id: Number(tableId.value),
      order_items: allItems
    }

    // Get table number
    try {
      const tableRes = await api.get(`/table/${tableId.value}`)
      tableNumber.value = tableRes.data.number
    } catch { /* ignore */ }

    // Apply restaurant settings
    if (settingsRes.data && settingsRes.data.length > 0) {
      const s = settingsRes.data[0]
      serviceChargeRate.value = Number(s.service_charge_pct) || 0
      taxRate.value = Number(s.tax_pct) || 0
      currencySymbol.value = s.currency_symbol || '฿'
      restaurantName.value = s.name || ''
    }

  } catch (err) {
    console.error("Fetch Error:", err)
    if (err.response && err.response.status === 404) {
      alert('No pending orders found for this table.')
    } else {
      alert('Failed to load order data')
    }
    router.push({ name: 'staff-table' })
  } finally {
    loading.value = false
  }
}

const confirmPayment = async () => {
  checkingOut.value = true
  try {
    const res = await api.post(`/order/checkout/${tableId.value}?num_of_customer=1`)
    orderNumber.value = res.data.order_number || null
    showReceipt.value = true
  } catch (err) {
    console.error('Checkout error:', err)
    alert('Checkout failed: ' + (err.response?.data?.detail || 'Server error'))
  } finally {
    checkingOut.value = false
  }
}

const confirmAndExit = () => {
  showReceipt.value = false
  router.push({ name: 'staff-table' })
}

const printReceipt = () => {
  window.print()
}

let refreshInterval

onMounted(() => {
  fetchOrderSummary()
  refreshInterval = setInterval(() => {
    if (!showReceipt.value && !checkingOut.value) fetchOrderSummary()
  }, 5000)
})

onUnmounted(() => {
  clearInterval(refreshInterval)
})
</script>

<template>
  <div class="h-screen bg-[#f8f9fa] font-barlow text-slate-800 flex flex-col overflow-hidden">
    
    <header class="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 shrink-0 shadow-sm z-10">
      <div class="flex items-center gap-2 sm:gap-4">
        <button @click="router.back()" class="text-slate-400 hover:text-primary transition-colors flex items-center">
          <span class="material-symbols-outlined text-xl">arrow_back</span>
        </button>
        <div class="h-5 w-px bg-slate-200"></div>
        <h2 class="text-sm sm:text-lg font-bold text-slate-700 flex items-center gap-2">
          Table {{ tableNumber || '...' }}
          <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-700 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider">Waiting for Payment</span>
        </h2>
      </div>
      <div class="flex items-center gap-3">
        <div class="text-right">
          <p class="text-[8px] sm:text-[9px] text-slate-400 font-bold uppercase tracking-widest leading-none">Order ID</p>
          <p class="text-[10px] sm:text-xs font-bold text-slate-700">#{{ orderData?.id }}</p>
        </div>
      </div>
    </header>

    <div v-if="loading" class="flex-1 flex items-center justify-center bg-white">
        <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
    </div>

    <div v-else class="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
      
      <section class="flex-1 flex flex-col p-3 sm:p-5 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-200 min-h-0">
        <div class="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-full overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-staff-primary shrink-0">
            <h3 class="font-bold text-sm sm:text-base text-white">Order Details</h3>
            <span class="text-[10px] sm:text-xs text-white font-medium">{{ orderData?.order_items?.length || 0 }} Items</span>
          </div>
          
          <div class="flex-1 overflow-y-auto custom-scrollbar p-2 sm:p-3">
            <div class="space-y-2">
              <div v-for="(item, index) in orderData?.order_items" :key="item.id"
                class="flex gap-2 sm:gap-3 p-2 sm:p-3 rounded-lg border border-transparent hover:border-slate-100 hover:bg-slate-50 transition-all">
                <div class="h-10 w-10 sm:h-12 sm:w-12 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200 overflow-hidden">
                  <img v-if="item.image_url" :src="item.image_url" class="h-full w-full object-cover" />
                  <span v-else class="material-symbols-outlined text-slate-300 text-lg sm:text-xl">restaurant</span>
                </div>
                <div class="flex-1 flex flex-col justify-center min-w-0">
                  <h4 class="font-bold text-slate-700 text-xs sm:text-sm leading-tight truncate">{{ item.name }}</h4>
                  <div v-if="item.add_ons && Object.keys(item.add_ons).length" class="flex flex-wrap gap-1 mt-1">
                    <span v-for="(price, name) in item.add_ons" :key="name" class="text-[8px] sm:text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase font-bold">
                      + {{ name }}
                    </span>
                  </div>
                  <p class="text-slate-400 text-[9px] sm:text-[10px] mt-0.5 truncate">{{ item.notes || 'No notes' }}</p>
                  <div class="flex items-center justify-between mt-1">
                    <div class="flex items-center gap-1.5">
                      <button @click="decreaseQty(item)" class="size-6 sm:size-7 rounded-lg bg-slate-100 flex items-center justify-center hover:bg-slate-200 active:scale-90 transition-all">
                        <span class="material-symbols-outlined text-sm sm:text-base text-slate-600">remove</span>
                      </button>
                      <span class="font-bold text-slate-700 text-sm sm:text-base w-6 text-center">{{ item.quantity }}</span>
                      <button @click="increaseQty(item)" class="size-6 sm:size-7 rounded-lg bg-slate-100 flex items-center justify-center hover:bg-slate-200 active:scale-90 transition-all">
                        <span class="material-symbols-outlined text-sm sm:text-base text-slate-600">add</span>
                      </button>
                      <button @click="removeItem(index)" class="size-6 sm:size-7 rounded-lg bg-red-50 flex items-center justify-center hover:bg-red-100 active:scale-90 transition-all ml-1">
                        <span class="material-symbols-outlined text-sm sm:text-base text-red-400">delete</span>
                      </button>
                    </div>
                    <p class="font-bold text-slate-800 text-xs sm:text-sm">
                        {{ currencySymbol }}{{ ((Number(item.unit_price) + (item.add_ons ? Object.values(item.add_ons).reduce((a, b) => a + Number(b), 0) : 0)) * item.quantity).toFixed(2) }}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="w-full lg:w-[380px] bg-white flex flex-col shadow-lg z-10 shrink-0 h-auto lg:h-full overflow-hidden">
        <div class="flex-1 p-4 sm:p-6 flex flex-col overflow-y-auto lg:overflow-y-auto custom-scrollbar">
          <h3 class="text-sm sm:text-base font-bold text-slate-800 mb-4 sm:mb-6 uppercase tracking-tight border-b border-slate-100 pb-3">Payment Summary</h3>
          
          <div class="space-y-2 sm:space-y-3 mb-6 sm:mb-8 text-xs sm:text-sm">
            <div class="flex justify-between items-center text-slate-500">
              <span>Subtotal</span>
              <span class="font-semibold text-slate-700">{{ currencySymbol }}{{ subtotal.toFixed(2) }}</span>
            </div>
            <div class="flex justify-between items-center text-slate-500">
              <span>Service Charge ({{ serviceChargeRate }}%)</span>
              <span class="font-semibold text-slate-700">{{ currencySymbol }}{{ serviceCharge.toFixed(2) }}</span>
            </div>
            <div class="flex justify-between items-center text-slate-500">
              <span>Tax ({{ taxRate }}%)</span>
              <span class="font-semibold text-slate-700">{{ currencySymbol }}{{ tax.toFixed(2) }}</span>
            </div>
            <div class="h-px bg-slate-100 my-2 sm:my-4"></div>
            <div class="flex justify-between items-end">
              <span class="text-xs sm:text-sm font-bold text-slate-800 uppercase">Total Amount</span>
              <span class="text-xl sm:text-2xl font-black text-primary leading-none">{{ currencySymbol }}{{ totalAmount.toFixed(2) }}</span>
            </div>
          </div>

          <div class="mb-4">
            <h4 class="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-[0.15em] mb-3">Payment Method</h4>
            <div class="grid grid-cols-2 gap-2">
              <button v-for="m in ['cash', 'card', 'qr']" :key="m" @click="paymentMethod = m" 
                :class="paymentMethod === m ? 'border-staff-primary bg-staff-bg text-staff-primary' : 'border-slate-100 bg-slate-50 text-slate-400'"
                class="relative flex flex-col items-center justify-center gap-1 p-2 sm:p-3.5 rounded-xl border-2 transition-all first:col-span-1 last:col-span-2 lg:last:col-span-2 h-14 sm:h-16 shadow-sm active:scale-95">
                <span v-if="paymentMethod === m" class="absolute top-1 right-1 size-3 sm:size-4 bg-primary rounded-full flex items-center justify-center text-white">
                  <span class="material-symbols-outlined text-[8px] sm:text-[10px] font-bold">check</span>
                </span>
                <span class="material-symbols-outlined text-xl sm:text-2xl">
                    {{ m === 'cash' ? 'payments' : m === 'card' ? 'credit_card' : 'qr_code_scanner' }}
                </span>
                <span class="font-bold text-[9px] sm:text-[11px] uppercase">{{ m }}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="p-4 sm:p-5 bg-staff-bg border-t border-slate-200 shrink-0">
          <button @click="confirmPayment" :disabled="checkingOut"
            class="w-full bg-staff-primary hover:bg-staff-dark text-white font-bold text-sm sm:text-base py-3 sm:py-3.5 px-6 rounded-xl shadow-lg transition-all flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-50">
            <span v-if="checkingOut" class="animate-spin size-5 border-2 border-white/30 border-t-white rounded-full"></span>
            <span>{{ checkingOut ? 'Processing...' : 'COMPLETE' }}</span>
            <div class="bg-white/20 px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold tracking-tight">
              {{ currencySymbol }}{{ totalAmount.toFixed(2) }}
            </div>
            <span class="material-symbols-outlined text-lg">arrow_forward</span>
          </button>
        </div>
      </section>
    </div>

    <div v-if="showReceipt" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 print:p-0 overflow-y-auto">
      <div class="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 print:shadow-none print:rounded-none">
        
        <div id="receipt-content" class="p-8 font-mono text-slate-800">
          <div class="text-center mb-6">
            <h2 class="font-barlow font-black text-2xl uppercase tracking-tighter mb-1">{{ restaurantName }}</h2>
            <p class="text-[9px] text-slate-500 font-black uppercase tracking-[0.2em]">Staff: {{ staffName }}</p>
          </div>

          <div class="border-b border-dashed border-slate-200 pb-4 mb-4 text-[11px]">
            <div class="flex justify-between font-bold"><span>Order Ref:</span><span>#{{ orderNumber }}</span></div>
            <div class="flex justify-between font-bold"><span>Table:</span><span>{{ tableNumber }}</span></div>
            <div class="flex justify-between"><span>Date:</span><span>{{ new Date().toLocaleString() }}</span></div>
            <div class="flex justify-between"><span>Method:</span><span>{{ paymentMethod }}</span></div>
          </div>

          <div class="space-y-3 mb-6">
            <div v-for="item in orderData?.order_items" :key="item.id">
              <div class="flex justify-between text-xs font-bold">
                <span class="flex-1">{{ item.quantity }}x {{ item.name }}</span>
                <span>{{ currencySymbol }}{{ (Number(item.unit_price) * item.quantity).toFixed(2) }}</span>
              </div>
              <div v-for="(p, n) in item.add_ons" :key="n" class="flex justify-between text-[10px] text-slate-500 pl-4 italic">
                <span>+ {{ n }}</span>
                <span>{{ currencySymbol }}{{ (Number(p) * item.quantity).toFixed(2) }}</span>
              </div>
            </div>
          </div>

          <div class="border-t border-dashed border-slate-200 pt-4 space-y-2 text-xs">
            <div class="flex justify-between"><span>Subtotal:</span><span>{{ currencySymbol }}{{ subtotal.toFixed(2) }}</span></div>
            <div class="flex justify-between text-slate-500"><span>Svc Chg ({{ serviceChargeRate }}%):</span><span>{{ currencySymbol }}{{ serviceCharge.toFixed(2) }}</span></div>
            <div class="flex justify-between text-slate-500"><span>Vat ({{ taxRate }}%):</span><span>{{ currencySymbol }}{{ tax.toFixed(2) }}</span></div>
            <div class="flex justify-between font-black text-lg border-t border-double border-slate-300 pt-2 mt-2">
              <span>TOTAL:</span>
              <span>{{ currencySymbol }}{{ totalAmount.toFixed(2) }}</span>
            </div>
          </div>

          <div class="text-center mt-8 pt-4 border-t border-slate-100">
            <p class="text-[9px] font-bold text-slate-400 uppercase tracking-widest italic font-barlow">Thank you for your visit</p>
          </div>
        </div>

        <div class="p-6 bg-slate-50 flex gap-3 print:hidden">
          <button @click="printReceipt" class="flex-1 py-3 bg-slate-800 text-white rounded-xl font-bold uppercase text-[10px] tracking-widest flex items-center justify-center gap-2">
            <span class="material-symbols-outlined text-sm">print</span> Print
          </button>
          <button @click="confirmAndExit" class="flex-1 py-3 bg-staff-primary text-white rounded-xl font-bold uppercase text-[10px] tracking-widest shadow-lg shadow-orange-200">Done</button>
        </div>

      </div>
    </div>

  </div>
</template>