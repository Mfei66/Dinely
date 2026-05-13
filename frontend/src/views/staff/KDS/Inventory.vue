<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import api from '@/services/api.js';

const emit = defineEmits(['close']);
const router = useRouter();

const items = ref([]);
const originalAvailability = ref({});
const categoriesRaw = ref([]);
const loading = ref(false);
const searchQuery = ref('');
const activeCategory = ref('all');
const editingItem = ref(null);
const saving = ref(false);

const addonStatus = ref({});

const fetchMenuData = async () => {
  loading.value = true;
  try {
    const [menuRes, catRes] = await Promise.all([
      api.get('/menu_item/all'),
      api.get('/category/all')
    ]);

    items.value = menuRes.data.map(item => ({
      ...item,
      add_ons: item.add_ons || {},
      disabled_add_ons: item.disabled_add_ons || {}
    }));

    // Track original availability to detect changes
    items.value.forEach(item => {
      originalAvailability.value[item.id] = item.available;
    });

    categoriesRaw.value = catRes.data;

    // Build addonStatus: enabled add-ons = true, disabled add-ons = false
    items.value.forEach(item => {
      if (item.add_ons) {
        Object.keys(item.add_ons).forEach(name => {
          addonStatus.value[`${item.id}-${name}`] = true;
        });
      }
      if (item.disabled_add_ons) {
        Object.keys(item.disabled_add_ons).forEach(name => {
          addonStatus.value[`${item.id}-${name}`] = false;
        });
      }
    });

  } catch (err) {
    console.error("Fetch Data Error:", err);
  } finally {
    loading.value = false;
  }
};

const visibleCategories = computed(() => {
  return categoriesRaw.value.filter(cat => 
    items.value.some(item => item.category_id === cat.id)
  );
});

const filteredItems = computed(() => {
  return items.value.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.value.toLowerCase());
    const matchesCategory = activeCategory.value === 'all' || item.category_id === activeCategory.value;
    return matchesSearch && matchesCategory;
  });
});

const openAddonEditor = (item) => {
  const copy = JSON.parse(JSON.stringify(item));
  // Merge all add-ons (enabled + disabled) for display
  copy.all_add_ons = { ...(copy.add_ons || {}), ...(copy.disabled_add_ons || {}) };
  editingItem.value = copy;
};

const togglingAddon = ref(null);

const toggleAddon = async (itemId, addonName) => {
  const key = `${itemId}-${addonName}`;
  const newEnabled = !addonStatus.value[key];
  togglingAddon.value = key;

  try {
    const res = await api.patch(`/menu_item/${itemId}/addon_availability`, {
      addon_name: addonName,
      enabled: newEnabled
    });

    addonStatus.value[key] = newEnabled;

    // Update the local items array
    const idx = items.value.findIndex(i => i.id === itemId);
    if (idx !== -1) {
      items.value[idx].add_ons = res.data.add_ons || {};
      items.value[idx].disabled_add_ons = res.data.disabled_add_ons || {};
    }
  } catch (err) {
    console.error('Failed to toggle add-on:', err);
    alert('Failed to update add-on availability');
  } finally {
    togglingAddon.value = null;
  }
};

const confirmAddonChanges = () => {
  editingItem.value = null;
};

const saveAllChangesToDB = async () => {
  saving.value = true;
  try {
    // Only toggle items whose availability changed
    const changedItems = items.value.filter(item =>
      item.available !== originalAvailability.value[item.id]
    );

    if (changedItems.length > 0) {
      const promises = changedItems.map(item =>
        api.patch(`/menu_item/${item.id}/availability`)
      );
      await Promise.all(promises);
    }

    closeInventory();
  } catch (err) {
    console.error("Save Error:", err);
    alert("Failed to save: " + (err.response?.data?.detail || "Connection error"));
  } finally {
    saving.value = false;
  }
};

const closeInventory = () => {
  emit('close'); 
  router.push('/kitchen'); 
};

onMounted(fetchMenuData);
</script>

<template>
  <div class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
    <div class="bg-white w-full max-w-6xl rounded-[2.5rem] shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] antialiased">
      
      <div class="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
        <div class="flex items-center gap-4">
          <div class="p-3 bg-orange-50 rounded-2xl text-[#ff7b00]">
            <span class="material-symbols-outlined text-3xl font-bold">inventory_2</span>
          </div>
          <div>
            <h3 class="text-xl font-semibold text-slate-900 leading-none uppercase">Menu Availability</h3>
            <p class="text-sm text-slate-400 font-bold tracking-widest mt-1">Kitchen Control Panel</p>
          </div>
        </div>
        <button 
            @click="closeInventory"
            :disabled="!!editingItem || saving"
            :class="!!editingItem || saving ? 'opacity-20 cursor-not-allowed' : 'hover:bg-slate-100'"
            class="p-2 rounded-full transition-colors text-slate-400"
        >
          <span class="material-symbols-outlined text-xl">close</span>
        </button>
      </div>

      <div :class="!!editingItem ? 'pointer-events-none opacity-50' : ''" class="p-6 bg-slate-50/50 border-b border-slate-100 transition-opacity">
        <div class="relative max-w-2xl mx-auto group">
          <span class="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#ff7b00] transition-colors">search</span>
          <input 
            v-model="searchQuery"
            class="w-full bg-white border-slate-200 rounded-2xl pl-12 pr-4 py-4 text-sm focus:ring-4 focus:ring-orange-500/10 focus:border-[#ff7b00] shadow-sm font-bold placeholder:text-slate-300 outline-none transition-all" 
            placeholder="Search dish name..." 
            type="text"
          />
        </div>
      </div>

      <div class="flex-1 overflow-hidden flex relative">
        <aside class="w-64 bg-slate-50/50 border-r border-slate-100 overflow-y-auto hidden md:block">
          <nav :class="!!editingItem ? 'pointer-events-none opacity-50' : ''" class="p-6 space-y-3 transition-opacity">
            <button @click="activeCategory = 'all'" :class="activeCategory === 'all' ? 'bg-[#ff7b00] text-white shadow-lg' : 'text-slate-500 hover:bg-white'" class="w-full text-left px-5 py-4 rounded-2xl font-black text-xs uppercase transition-all tracking-widest">All Items</button>
            <button 
                v-for="cat in visibleCategories" 
                :key="cat.id" 
                @click="activeCategory = cat.id" 
                :class="activeCategory === cat.id ? 'bg-[#ff7b00] text-white shadow-lg shadow-orange-500/30' : 'text-slate-500 hover:bg-white'" 
                class="w-full text-left px-5 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all"
            >
              <span>{{ cat.name }}</span>
            </button>
          </nav>
        </aside>

        <div class="flex-1 overflow-y-auto p-8 bg-white custom-scrollbar">
          <div v-if="loading" class="flex justify-center items-center h-full">
            <div class="animate-spin size-8 border-4 border-[#ff7b00]/20 border-t-[#ff7b00] rounded-full"></div>
          </div>
          
          <div v-else :class="!!editingItem ? 'pointer-events-none opacity-20 transition-opacity' : ''" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div 
              v-for="item in filteredItems" :key="item.id"
              @click="openAddonEditor(item)"
              :class="!item.available ? 'border-red-100 bg-red-50/20' : 'border-slate-100 bg-slate-50/50 hover:border-orange-200 hover:bg-white hover:shadow-md'"
              class="flex items-center justify-between p-5 rounded-[1.5rem] border transition-all group cursor-pointer"
            >
              <div class="flex items-center gap-4 min-w-0">
                <div :class="!item.available ? 'bg-white text-slate-300' : 'bg-orange-100 text-[#ff7b00]'" class="size-16 rounded-2xl flex items-center justify-center relative overflow-hidden shrink-0">
                  <img v-if="item.image_url" :src="item.image_url" class="size-full object-cover" />
                  <span v-else class="material-symbols-outlined text-2xl">restaurant</span>
                  <div v-if="!item.available" class="absolute inset-0 bg-red-500/5 backdrop-blur-[1px] flex items-center justify-center">
                    <span class="material-symbols-outlined text-red-600 text-2xl font-bold">block</span>
                  </div>
                </div>
                <div class="truncate">
                  <h4 :class="!item.available ? 'text-slate-400 line-through' : 'text-slate-900'" class="text-base font-black tracking-tight truncate leading-tight">{{ item.name }}</h4>
                  <p class="text-[10px] font-bold text-slate-400 mt-1">{{ item.price }}฿ • {{ Object.keys(item.add_ons || {}).length + Object.keys(item.disabled_add_ons || {}).length }} Add-ons</p>
                </div>
              </div>

              <div class="flex flex-col items-end gap-2" @click.stop>
                <label class="relative inline-flex items-center cursor-pointer scale-110">
                  <input type="checkbox" v-model="item.available" class="sr-only peer">
                  <div class="w-12 h-6 bg-slate-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-green-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all shadow-inner"></div>
                </label>
                <span :class="item.available ? 'text-green-500' : 'text-slate-400'" class="text-[9px] font-black uppercase tracking-tighter">
                  {{ item.available ? 'Available' : 'Disabled' }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <transition name="fade">
            <div v-if="editingItem" class="absolute inset-0 z-20 bg-white p-8 flex flex-col shadow-inner">
                <div class="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
                    <div>
                        <h3 class="text-2xl font-bold text-slate-900 leading-none uppercase">Manage Add-ons</h3>
                        <p class="text-sm font-medium text-orange-500 mt-1 uppercase tracking-widest">{{ editingItem.name }}</p>
                    </div>
                    <button @click="editingItem = null" class="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400">
                        <span class="material-symbols-outlined text-xl">close</span>
                    </button>
                </div>
                
                <div class="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                  <div v-if="Object.keys(editingItem.all_add_ons).length === 0" class="flex flex-col items-center justify-center h-full text-slate-300 gap-4">
                    <span class="material-symbols-outlined text-6xl">info</span>
                    <p class="font-bold uppercase tracking-widest">No add-ons available</p>
                  </div>

                  <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4 content-start">
                    <div v-for="(price, name) in editingItem.all_add_ons" :key="name"
                        class="flex items-center justify-between p-4 rounded-xl border transition-all duration-300"
                        :class="addonStatus[`${editingItem.id}-${name}`] ? 'border-slate-200 bg-slate-50/50' : 'border-red-100 bg-red-50/50'"
                    >
                        <div class="flex flex-col">
                            <span class="font-bold transition-colors uppercase text-sm" :class="addonStatus[`${editingItem.id}-${name}`] ? 'text-slate-900' : 'text-slate-400 line-through'">{{ name }}</span>
                            <span class="text-xs font-bold" :class="addonStatus[`${editingItem.id}-${name}`] ? 'text-orange-500' : 'text-slate-300'">{{ price }}฿</span>
                        </div>
                        <label class="relative inline-flex items-center cursor-pointer" :class="togglingAddon === `${editingItem.id}-${name}` ? 'opacity-50 pointer-events-none' : ''">
                            <input type="checkbox" :checked="addonStatus[`${editingItem.id}-${name}`]" class="sr-only peer" @change="toggleAddon(editingItem.id, name)">
                            <div class="w-12 h-6 bg-slate-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-green-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all shadow-inner"></div>
                        </label>
                    </div>
                  </div>
                </div>

                <div class="pt-6 border-t border-slate-100 mt-4 flex justify-end gap-3 shrink-0">
                    <button @click="confirmAddonChanges" class="px-8 py-3 rounded-lg bg-slate-900 text-white font-bold text-sm uppercase tracking-wider shadow-lg hover:bg-orange-500 transition-all flex items-center gap-2">
                        Done
                    </button>
                </div>
            </div>
        </transition>
      </div>

      <div class="p-8 bg-slate-50/50 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0">
        <p class="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] font-mono">{{ saving ? 'Syncing to Database...' : 'Final changes pending' }}</p>
        <div 
            :class="!!editingItem || saving ? 'pointer-events-none opacity-20' : ''" 
            class="flex gap-3 w-full sm:w-auto transition-opacity"
        >
          <button @click="closeInventory" class="flex-1 sm:flex-none px-8 py-4 rounded-2xl border border-slate-200 text-slate-600 font-black text-xs uppercase tracking-widest hover:bg-slate-100 transition-all">Cancel</button>
          <button @click="saveAllChangesToDB" :disabled="saving" class="flex-1 sm:flex-none px-10 py-4 rounded-2xl bg-staff-dark text-white font-semibold text-xs uppercase tracking-widest shadow-xl hover:bg-[#ff7b00] transition-all flex items-center justify-center gap-2">
            <span v-if="saving" class="animate-spin size-3 border-2 border-white/20 border-t-white rounded-full"></span>
            Done
          </button>
        </div>
      </div>
    </div>
  </div>
</template>