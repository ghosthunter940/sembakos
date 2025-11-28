import { supabase } from './lib/supabaseClient.js';
import { localProductList } from './products.js';

// ===================================================================
// --- KONFIGURASI TOKO ---
// ===================================================================
const TOKO_CONFIG = {
    ownerUserId: '25fdab9c-c347-4d08-a447-0a8eda2d1357',
    namaToko: 'Warung King of Sembako',
    lokasi: 'Jl. Sm. Raja, Tigalingga.',
    nomorWa: '6282175671932',
    deskripsi: 'Kami menyediakan berbagai macam kebutuhan pokok harian dengan kualitas terbaik dan harga yang bersahabat.',
    logoUrl: 'asset/7.png',
    bannerUrl: 'asset/6.png',
    galleryImages: ['asset/3.png', 'asset/4.png', 'asset/2.png', 'asset/1.png']
};

// State
let cart = [];
let allProducts = [];
let filteredProducts = [];

// ===================================================================
// --- HELPER FUNCTIONS ---
// ===================================================================
const formatCurrency = (number) => `Rp ${new Intl.NumberFormat('id-ID').format(number)}`;

// Helper: Cek status kadaluarsa
const checkExpiryStatus = (expiryDate) => {
    if (!expiryDate) return { status: 'ok', days: null };
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const expiry = new Date(expiryDate);
    expiry.setHours(0, 0, 0, 0);
    
    const timeDiff = expiry - today;
    const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
    
    if (daysDiff < 0) {
        return { status: 'expired', days: daysDiff };
    } else if (daysDiff <= 7) {
        return { status: 'warning', days: daysDiff };
    } else {
        return { status: 'ok', days: daysDiff };
    }
};

// ===================================================================
// --- UI ELEMENTS ---
// ===================================================================
const productContainer = document.getElementById('product-list-container');
const cartItemsContainer = document.getElementById('cart-items');
const cartEmptyMessage = document.getElementById('cart-empty-message');
const cartTotalEl = document.getElementById('cart-total');
const orderBtn = document.getElementById('whatsapp-order-btn');
const cartToggleBtn = document.getElementById('cart-toggle-btn');
const cartCloseBtn = document.getElementById('cart-close-btn');
const cartSidebar = document.getElementById('cart-sidebar');
const cartOverlay = document.getElementById('cart-overlay');
const cartBadge = document.getElementById('cart-badge');
const categoryFilter = document.getElementById('category-filter');
const priceFilter = document.getElementById('price-filter');
const priceValue = document.getElementById('price-value');
const sortSelect = document.getElementById('sort-select');
const productCount = document.getElementById('product-count');
const imageModal = document.getElementById('image-modal');
const imageModalImg = document.getElementById('image-modal-img');
const imageModalClose = document.getElementById('image-modal-close');

// ===== STORE INFO ELEMENTS =====
const storeInfoLogo = document.getElementById('store-info-logo');
const storeInfoName = document.getElementById('store-info-name');
const storeInfoLocation = document.getElementById('store-info-location');
const storeInfoDesc = document.getElementById('store-info-desc');
const storeInfoWhatsapp = document.getElementById('store-info-whatsapp');
const storeInfoPhone = document.getElementById('store-info-phone');
const storeMapContainer = document.getElementById('store-map-container');
const mapLoadBtn = document.getElementById('map-load-btn');

// ===================================================================
// --- CART SIDEBAR FUNCTIONS ---
// ===================================================================
const toggleCartSidebar = () => {
    cartSidebar.classList.toggle('translate-x-full');
    cartOverlay.classList.toggle('hidden');
};

cartToggleBtn.addEventListener('click', toggleCartSidebar);
cartCloseBtn.addEventListener('click', toggleCartSidebar);
cartOverlay.addEventListener('click', toggleCartSidebar);

// ===================================================================
// --- FILTER & SORT FUNCTIONS ---
// ===================================================================
const getCategories = () => {
    const categories = new Set();
    categories.add('all');
    allProducts.forEach(p => {
        if (p.kategori) categories.add(p.kategori);
    });
    return Array.from(categories);
};

const applyFilters = () => {
    const selectedCategory = document.querySelector('input[name="category"]:checked')?.value || 'all';
    const maxPrice = parseInt(priceFilter.value);
    const sortBy = sortSelect.value;

    filteredProducts = allProducts.filter(product => {
        const matchCategory = selectedCategory === 'all' || product.kategori === selectedCategory;
        const matchPrice = (product.harga_eceran || 0) <= maxPrice;
        const hasStock = (product.stock_eceran || 0) > 0 || (product.stock_grosir || 0) > 0;
        return matchCategory && matchPrice && hasStock;
    });

    // Sort
    if (sortBy === 'price-low') {
        filteredProducts.sort((a, b) => (a.harga_eceran || 0) - (b.harga_eceran || 0));
    } else if (sortBy === 'price-high') {
        filteredProducts.sort((a, b) => (b.harga_eceran || 0) - (a.harga_eceran || 0));
    } else if (sortBy === 'name') {
        filteredProducts.sort((a, b) => a.name.localeCompare(b.name));
    } else {
        // newest (default order)
    }

    productCount.textContent = `${filteredProducts.length} produk`;
    renderProducts(filteredProducts);
};

// ===================================================================
// --- RENDER PRODUCTS ---
// ===================================================================
const renderProducts = (products) => {
    if (!productContainer) return;
    productContainer.innerHTML = '';

    if (products.length === 0) {
        productContainer.innerHTML = '<div class="col-span-full text-center py-12"><p class="text-gray-500 text-lg">Tidak ada produk yang sesuai</p></div>';
        return;
    }

    products.forEach((product, idx) => {
        if (!product.harga_eceran || product.harga_eceran <= 0) return;

        const grosirCount = Number(product.stock_grosir) || 0;
        const isiPerGrosir = Number(product.isi_per_grosir) || 0;
        const sisaEceran = Number(product.stock_eceran) || 0;
        const satuGrosirEceran = grosirCount > 0 ? isiPerGrosir : 0;
        const displayedEceran = satuGrosirEceran + sisaEceran;

        // ===== LOGIKA EXPIRY DATE =====
        const expiryStatus = checkExpiryStatus(product.tanggal_kadaluarsa);
        let isExpired = expiryStatus.status === 'expired';
        let isWarningExpiry = expiryStatus.status === 'warning';
        let daysUntilExpiry = expiryStatus.days;

        let stokLabel = '';
        let labelClass = '';
        let isHabis = false;

        if (displayedEceran <= 0) {
            stokLabel = 'HABIS';
            labelClass = 'bg-red-100 text-red-700';
            isHabis = true;
        } else if (grosirCount <= 0 && sisaEceran > 0) {
            stokLabel = 'MAU HABIS';
            labelClass = 'bg-yellow-100 text-yellow-700';
        } else {
            stokLabel = `${displayedEceran} tersedia`;
            labelClass = 'bg-green-100 text-green-700';
        }

        const hargaFormatted = formatCurrency(product.harga_eceran);

        const card = document.createElement('div');
        card.className = 'product-card bg-white rounded-xl shadow-md overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 flex flex-col group animate-fade-in';
        card.style.animationDelay = `${idx * 50}ms`;

        // Banner expiry
        let expiryBannerHTML = '';
        if (isExpired) {
            expiryBannerHTML = `<div class="absolute top-3 left-3 bg-red-600 text-white px-3 py-1 rounded-lg font-semibold text-xs animate-pulse">⚠️ KADALUARSA</div>`;
        } else if (isWarningExpiry) {
            expiryBannerHTML = `<div class="absolute top-3 left-3 bg-orange-500 text-white px-3 py-1 rounded-lg font-semibold text-xs animate-pulse">⏰ HABIS ${daysUntilExpiry} HARI</div>`;
        }

        card.innerHTML = `
            <div class="relative w-full h-48 bg-gray-200 overflow-hidden cursor-pointer" data-product-image="${product.image_url}">
                <img src="${product.image_url}" alt="${product.name}" class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ${isExpired || isHabis ? 'grayscale opacity-60' : ''}">
                ${isExpired ? `<div class="absolute inset-0 bg-black/50 flex items-center justify-center"><span class="text-white font-bold text-sm border-2 border-white px-3 py-1 rounded-lg">KADALUARSA</span></div>` : ''}
                ${isHabis && !isExpired ? `<div class="absolute inset-0 bg-black/40 flex items-center justify-center"><span class="text-white font-bold text-sm border-2 border-white px-3 py-1 rounded-lg">HABIS</span></div>` : ''}
                ${expiryBannerHTML}
                ${displayedEceran > 0 && displayedEceran <= 5 && !isExpired && !isHabis ? `<div class="absolute top-3 right-3 bg-red-500 text-white px-3 py-1 rounded-lg font-semibold text-xs animate-pulse">Terbatas!</div>` : ''}
            </div>

            <div class="p-4 flex flex-col flex-grow">
                <h3 class="font-bold text-gray-900 line-clamp-2 group-hover:text-indigo-600 transition">${product.name}</h3>
                
                <p class="text-xs text-gray-500 mt-2">
                    Stok: <span class="font-semibold px-2 py-1 rounded-full text-xs ${labelClass}">${stokLabel}</span>
                </p>

                ${product.tanggal_kadaluarsa ? `<p class="text-xs text-gray-500 mt-1">📅 Exp: ${new Date(product.tanggal_kadaluarsa).toLocaleDateString('id-ID')}</p>` : ''}

                <div class="mt-auto">
                    <p class="text-2xl font-bold text-indigo-600 mt-3">${hargaFormatted}</p>
                    ${product.harga_grosir ? `<p class="text-xs text-gray-500 line-through">${formatCurrency(product.harga_grosir)}</p>` : ''}
                    
                    <button 
                        data-product-id="${product.id}" 
                        data-product-source="${product.source}" 
                        class="add-to-cart-btn mt-4 w-full bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-bold py-2 px-4 rounded-lg transition-all duration-300 ${(isExpired || isHabis) ? 'opacity-50 cursor-not-allowed' : 'active:scale-95'}" 
                        ${(isExpired || isHabis) ? 'disabled' : ''}>
                        🛒 Tambah ke Keranjang
                    </button>
                    ${isExpired ? `<p class="text-xs text-red-600 font-semibold text-center mt-2">Produk sudah kadaluarsa</p>` : ''}
                </div>
            </div>
        `;

        productContainer.appendChild(card);

        // Image modal
        const imgElement = card.querySelector('[data-product-image]');
        imgElement.addEventListener('click', () => {
            imageModalImg.src = product.image_url;
            imageModal.classList.remove('hidden');
            imageModal.classList.add('flex');
        });
    });
};

// ===================================================================
// --- CART FUNCTIONS ---
// ===================================================================
const renderCart = () => {
    if (!cartItemsContainer) return;
    cartItemsContainer.innerHTML = '';

    if (cart.length === 0) {
        cartEmptyMessage.classList.remove('hidden');
        orderBtn.disabled = true;
        cartBadge.classList.add('hidden');
    } else {
        cartEmptyMessage.classList.add('hidden');
        orderBtn.disabled = false;
        cartBadge.classList.remove('hidden');
        cartBadge.textContent = cart.length;

        cart.forEach(item => {
            const itemEl = document.createElement('div');
            itemEl.className = 'flex gap-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition animate-slide-in';

            const subtotal = item.price * item.quantity;

            itemEl.innerHTML = `
                <img src="${item.image_url}" alt="${item.name}" class="w-16 h-16 object-cover rounded-lg">
                <div class="flex-1 min-w-0">
                    <p class="font-semibold text-gray-900 text-sm truncate">${item.name}</p>
                    <p class="text-xs text-gray-500">${formatCurrency(item.price)}</p>
                    <p class="text-sm font-bold text-indigo-600 mt-1">${formatCurrency(subtotal)}</p>
                </div>
                <div class="flex items-center space-x-2 bg-white rounded-lg">
                    <button data-cart-item-id="${item.cartId}" class="update-quantity-btn px-2 py-1 text-gray-600 hover:text-indigo-600 transition font-bold">−</button>
                    <span class="w-6 text-center font-semibold">${item.quantity}</span>
                    <button data-cart-item-id="${item.cartId}" class="update-quantity-btn px-2 py-1 text-gray-600 hover:text-indigo-600 transition font-bold">+</button>
                </div>
            `;

            cartItemsContainer.appendChild(itemEl);
        });
    }

    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    if (cartTotalEl) cartTotalEl.textContent = formatCurrency(total);
};

const addToCart = (productId, productSource, masterProductList) => {
    const product = masterProductList.find(p => p.id == productId && p.source === productSource);
    if (!product) return;

    const cartId = `${productSource}-${productId}`;
    const cartItem = cart.find(item => item.cartId === cartId);

    if (cartItem) {
        cartItem.quantity++;
    } else {
        cart.push({
            cartId,
            id: product.id,
            source: product.source,
            name: product.name,
            price: product.harga_eceran,
            image_url: product.image_url,
            quantity: 1
        });
    }
    renderCart();
};

const updateQuantity = (cartId, operation) => {
    const cartItem = cart.find(item => item.cartId === cartId);
    if (!cartItem) return;

    if (operation === '+') {
        cartItem.quantity++;
    } else if (operation === '−') {
        cartItem.quantity--;
        if (cartItem.quantity <= 0) {
            cart = cart.filter(item => item.cartId !== cartId);
        }
    }
    renderCart();
};

const generateWhatsAppMessage = () => {
    let message = `Halo, ${TOKO_CONFIG.namaToko}. Saya ingin memesan:\n\n`;
    cart.forEach(item => {
        message += `• ${item.name}\n  Qty: ${item.quantity} x ${formatCurrency(item.price)}\n  Subtotal: ${formatCurrency(item.price * item.quantity)}\n\n`;
    });
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    message += `━━━━━━━━━━━━━━━━\n*Total: ${formatCurrency(total)}*\n\nTerima kasih.`;
    return encodeURIComponent(message);
};

// ===================================================================
// --- FETCH & INITIALIZE ---
// ===================================================================
const fetchData = async () => {
    try {
        const { data: dbProducts, error: pErr } = await supabase.from('products').select('*').eq('user_id', TOKO_CONFIG.ownerUserId);
        if (pErr) throw pErr;

        const localProductsWithSource = localProductList.map(p => ({ ...p, source: 'local' }));
        const dbProductsWithSource = (dbProducts || []).map(p => ({ ...p, source: 'db' }));
        const masterProductList = [...localProductsWithSource, ...dbProductsWithSource];

        const { data: inventory, error: iErr } = await supabase.from('items').select('*').eq('user_id', TOKO_CONFIG.ownerUserId);
        if (iErr) throw iErr;

        allProducts = masterProductList.map(product => {
            const stockInfo = inventory?.find(item => item.product_id == product.id && item.product_source === product.source) || {};
            return { ...product, ...stockInfo };
        }).filter(p => p.id);

        // Setup categories
        const categories = getCategories();
        categoryFilter.innerHTML = '';
        categories.forEach(cat => {
            const label = document.createElement('label');
            label.className = 'flex items-center cursor-pointer group';
            label.innerHTML = `
                <input type="radio" name="category" value="${cat}" ${cat === 'all' ? 'checked' : ''} class="mr-3 category-radio">
                <span class="text-sm text-gray-700 group-hover:text-indigo-600">${cat === 'all' ? 'Semua Produk' : cat}</span>
            `;
            categoryFilter.appendChild(label);
        });

        applyFilters();

        // Event listeners
        document.querySelectorAll('.category-radio').forEach(radio => {
            radio.addEventListener('change', applyFilters);
        });
        priceFilter.addEventListener('change', (e) => {
            priceValue.textContent = formatCurrency(parseInt(e.target.value));
            applyFilters();
        });
        sortSelect.addEventListener('change', applyFilters);

        productContainer.addEventListener('click', (e) => {
            if (e.target.closest('.add-to-cart-btn')) {
                const btn = e.target.closest('.add-to-cart-btn');
                const productId = btn.dataset.productId;
                const productSource = btn.dataset.productSource;
                addToCart(productId, productSource, allProducts);
                // Animate
                btn.innerHTML = '✓ Ditambahkan';
                setTimeout(() => {
                    btn.innerHTML = '🛒 Tambah ke Keranjang';
                }, 1500);
            }
        });

    } catch (error) {
        console.error('Gagal memuat data:', error);
        productContainer.innerHTML = '<p class="col-span-full text-center text-red-500">Gagal memuat produk</p>';
    }
};

// ===================================================================
// --- INITIALIZE STORE INFO ---
// ===================================================================
const initializeStoreInfo = () => {
    // Logo
    if (storeInfoLogo) {
        storeInfoLogo.style.backgroundImage = `url('${TOKO_CONFIG.logoUrl}')`;
    }
    
    // Nama & Lokasi
    if (storeInfoName) storeInfoName.textContent = TOKO_CONFIG.namaToko;
    if (storeInfoLocation) storeInfoLocation.textContent = `📍 ${TOKO_CONFIG.lokasi}`;
    
    // Deskripsi
    if (storeInfoDesc) storeInfoDesc.textContent = TOKO_CONFIG.deskripsi;
    
    // WhatsApp
    if (storeInfoWhatsapp) {
        storeInfoWhatsapp.href = `https://wa.me/${TOKO_CONFIG.nomorWa}`;
    }
    if (storeInfoPhone) {
        storeInfoPhone.textContent = `+${TOKO_CONFIG.nomorWa}`;
    }
    
    // Map
    if (mapLoadBtn) {
        mapLoadBtn.addEventListener('click', () => {
            loadGoogleMap(storeMapContainer, 3.6118122, 98.5806647);
            mapLoadBtn.innerHTML = '✓ Peta Dimuat';
            mapLoadBtn.disabled = true;
            mapLoadBtn.classList.add('bg-green-500');
        });
    }
};

// ===================================================================
// --- MAP HELPER FUNCTION ---
// ===================================================================
const loadGoogleMap = (container, lat, lng) => {
    if (!container) return;
    
    // Koordinat toko
    const latitude = lat || 3.6118122;
    const longitude = lng || 98.5806647;
    
    // URL embed Google Maps (format embed API)
    const embedUrl = `https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3961.526!2d${longitude}!3d${latitude}!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1sJl%20Sm%20Raja%20Tigalingga!2sid!5e0!3m2!1sid!2sid!4v1234567890`;
    
    container.innerHTML = `
        <iframe 
            width="100%" 
            height="100%" 
            style="border: 0; border-radius: 16px;" 
            allowfullscreen="" 
            loading="lazy" 
            referrerpolicy="no-referrer-when-downgrade"
            title="Lokasi Toko"
            src="${embedUrl}">
        </iframe>
    `;
};

// ===================================================================
// --- EVENT LISTENERS ---
// ===================================================================
cartItemsContainer.addEventListener('click', (e) => {
    if (e.target.classList.contains('update-quantity-btn')) {
        const cartId = e.target.dataset.cartItemId;
        const operation = e.target.textContent.trim();
        updateQuantity(cartId, operation);
    }
});

orderBtn.addEventListener('click', () => {
    if (cart.length > 0) {
        const message = generateWhatsAppMessage();
        window.open(`https://wa.me/${TOKO_CONFIG.nomorWa}?text=${message}`, '_blank');
    }
});

imageModalClose.addEventListener('click', () => {
    imageModal.classList.add('hidden');
    imageModal.classList.remove('flex');
});

imageModal.addEventListener('click', (e) => {
    if (e.target === imageModal) {
        imageModal.classList.add('hidden');
        imageModal.classList.remove('flex');
    }
});

// Setup navbar
document.getElementById('nav-store-name').textContent = TOKO_CONFIG.namaToko;
document.getElementById('nav-logo').style.backgroundImage = `url('${TOKO_CONFIG.logoUrl}')`;
document.getElementById('nav-whatsapp').href = `https://wa.me/${TOKO_CONFIG.nomorWa}`;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeStoreInfo();
    fetchData();
});





