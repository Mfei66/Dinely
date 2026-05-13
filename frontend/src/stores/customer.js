import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../api.js'

export const useCustomerStore = defineStore('customer', () => {
    const token = ref(localStorage.getItem('customer_token') || '')
    const name = ref(localStorage.getItem('customer_name') || '')
    const tableNumber = ref(parseInt(localStorage.getItem('table_number')) || 0)
    const tableId = ref(parseInt(localStorage.getItem('table_id')) || 0)
    const customerId = ref(parseInt(localStorage.getItem('customer_id')) || 0)
    const currentOrderId = ref(parseInt(localStorage.getItem('current_order_id')) || 0)
    const restaurantName = ref(localStorage.getItem('restaurant_name') || '')
    const currency = ref(localStorage.getItem('currency') || '$')
    const bgImageUrl = ref(localStorage.getItem('bg_image_url') || '')
    const qrToken = ref(localStorage.getItem('qr_token') || '')

    const cart = ref([])
    const cartItems = ref([])
    const orders = ref([])

    const isLoggedIn = computed(() => !!token.value)
    const cartTotal = computed(() => cart.value.reduce((sum, item) => sum + item.total, 0))
    const cartCount = computed(() => cart.value.reduce((sum, item) => sum + item.quantity, 0))

    function setSession(data, qr) {
        token.value = data.customer_token
        name.value = data.customer_name
        tableNumber.value = data.table_number
        tableId.value = data.table_id
        if (data.customer_id) customerId.value = data.customer_id
        if (data.current_order_id) currentOrderId.value = data.current_order_id
        restaurantName.value = data.restaurant_name
        currency.value = data.currency_symbol
        bgImageUrl.value = data.bg_image_url || ''
        if (qr) {
            qrToken.value = qr
        }
        localStorage.setItem('customer_token', data.customer_token)
        localStorage.setItem('customer_name', data.customer_name)
        localStorage.setItem('table_number', data.table_number)
        localStorage.setItem('table_id', data.table_id)
        if (data.customer_id) localStorage.setItem('customer_id', data.customer_id)
        if (data.current_order_id) localStorage.setItem('current_order_id', data.current_order_id)
        localStorage.setItem('restaurant_name', data.restaurant_name)
        localStorage.setItem('currency', data.currency_symbol)
        localStorage.setItem('bg_image_url', data.bg_image_url || '')
        if (qr) {
            localStorage.setItem('qr_token', qr)
        }
    }

    function headers() {
        return { 'X-Customer-Token': token.value }
    }

    async function fetchCart() {
        try {
            const { data } = await api.get('/customer/cart', { headers: headers() })
            cart.value = data
        } catch (e) {
            if (e.response?.status == 403) {
                handleExpired()
            }
            throw e
        }
    }

    async function addToCart(payload) {
        await api.post('/customer/cart', payload, { headers: headers() })
        await fetchCart()
    }

    async function updateCartItem(cartId, payload) {
        await api.put(`/customer/cart/${cartId}`, payload, { headers: headers() })
        await fetchCart()
    }

    async function removeCartItem(cartId) {
        await api.delete(`/customer/cart/${cartId}`, { headers: headers() })
        await fetchCart()
    }

    async function placeOrder() {
        const { data } = await api.post('/customer/place-order', {}, { headers: headers() })
        await fetchCart()
        await fetchOrders()
        return data
    }

    async function fetchOrders() {
        try {
            const { data } = await api.get('/customer/orders', { headers: headers() })
            orders.value = data
        } catch (e) {
            if (e.response?.status == 403) handleExpired()
            throw e
        }
    }

    async function tryRestore() {
        if (!token.value) {
            return false
        }
        try {
            const { data } = await api.post('/customer/restore', {}, { headers: headers() })
            if (data.valid) {
                setSession(data, qrToken.value)
                return true
            }
        } catch (e) { /* ignore */ }
        clear()
        return false
    }

    function handleExpired() {
        clear()
        window.location.href = '/customer/expired'
    }

    async function loginViaQR(name) {
        if (!qrToken.value) throw new Error('No QR token available')
        const res = await api.post(`/qr/${qrToken.value}`, { name }, { withCredentials: true })
        customerId.value = res.data.customer_id
        tableId.value = res.data.table_id
        tableNumber.value = res.data.table_number
        localStorage.setItem('customer_id', res.data.customer_id)
        localStorage.setItem('table_id', res.data.table_id)
        localStorage.setItem('table_number', res.data.table_number)
        if (res.data.csrf_token) {
            localStorage.setItem('csrf_token', res.data.csrf_token)
        }
        return res.data
    }

    function clear() {
        localStorage.removeItem('customer_token')
        localStorage.removeItem('customer_name')
        localStorage.removeItem('table_number')
        localStorage.removeItem('table_id')
        localStorage.removeItem('customer_id')
        localStorage.removeItem('current_order_id')
        localStorage.removeItem('restaurant_name')
        localStorage.removeItem('currency')
        localStorage.removeItem('bg_image_url')
        localStorage.removeItem('qr_token')
        token.value = ''
        name.value = ''
        tableNumber.value = 0
        customerId.value = 0
        currentOrderId.value = 0
        cart.value = []
        cartItems.value = []
        orders.value = []
    }

    return {
        token, name, tableNumber, tableId, customerId, currentOrderId,
        restaurantName, currency, bgImageUrl, qrToken,
        cart, cartItems, orders, isLoggedIn, cartTotal, cartCount,
        setSession, fetchCart, addToCart, updateCartItem, removeCartItem,
        placeOrder, fetchOrders, tryRestore, clear, headers, loginViaQR,
    }
})
