/**
 * FloraFlow Premium - User Management & Stability
 */

// --- LOGGER ---
const Logger = {
    info: (msg, data) => console.log(`%c[FloraFlow] ${msg}`, 'color: #10B981; font-weight: bold', data || ''),
    error: (msg, data) => console.error(`[FloraFlow CRITICAL] ${msg}`, data || ''),
    debug: (msg, data) => console.log(`%c[DEBUG] ${msg}`, 'color: #6366F1', data || ''),
    warn: (msg, data) => console.warn(`[FloraFlow WARN] ${msg}`, data || '')
};

// --- STATE MANAGEMENT ---
let inventory = [], activityLog = [], finances = [], users = [], isDarkMode = false, currentUser = null;

const loadState = () => {
    Logger.debug("Cargando estado inicial...");
    try {
        inventory = JSON.parse(localStorage.getItem('floraFlow_inventory')) || [];
        activityLog = JSON.parse(localStorage.getItem('floraFlow_activity')) || [];
        finances = JSON.parse(localStorage.getItem('floraFlow_finances')) || [];
        users = JSON.parse(localStorage.getItem('floraFlow_users')) || [];
        isDarkMode = localStorage.getItem('floraFlow_darkMode') === 'true';
        
        const rawUser = localStorage.getItem('floraFlow_user');
        if (rawUser && rawUser !== 'undefined' && rawUser !== 'null') {
            currentUser = JSON.parse(rawUser);
        }

        // Default Admin User if empty
        if (users.length === 0) {
            users = [
                { username: 'admin', password: '12345', role: 'admin', name: 'Administrador', avatar: 'AD' },
                { username: 'vendedor', password: '123', role: 'vendedor', name: 'Vendedor Juan', avatar: 'VJ' },
                { username: 'cajero', password: '456', role: 'cajero', name: 'Cajero María', avatar: 'CM' }
            ];
            saveState();
        }

        // Default Inventory if empty
        if (inventory.length === 0) {
            inventory = [
                { id: 1, name: "Ramos de Rosas Rojas", category: "Ramos", stock: 15, minStock: 5, price: 45.99, image: "assets/rosas.png" },
                { id: 2, name: "Orquídea Blanca", category: "Plantas", stock: 3, minStock: 5, price: 85.00, image: "assets/orquidea.png" },
                { id: 3, name: "Peonías Rosas", category: "Ramos", stock: 24, minStock: 10, price: 35.50, image: "assets/peonias.png" },
                { id: 4, name: "Girasoles Vibrantes", category: "Ramos", stock: 0, minStock: 8, price: 29.99, image: "assets/girasoles.png" }
            ];
            saveState();
        }
    } catch (e) {
        Logger.error("Error crítico en loadState.", e);
        localStorage.clear();
        location.reload();
    }
};

const saveState = () => {
    localStorage.setItem('floraFlow_inventory', JSON.stringify(inventory));
    localStorage.setItem('floraFlow_activity', JSON.stringify(activityLog));
    localStorage.setItem('floraFlow_finances', JSON.stringify(finances));
    localStorage.setItem('floraFlow_users', JSON.stringify(users));
    localStorage.setItem('floraFlow_darkMode', isDarkMode);
    if (currentUser) localStorage.setItem('floraFlow_user', JSON.stringify(currentUser));
    updateDashboard();
};

// --- PERMISSIONS ---
const ROLE_PERMISSIONS = {
    'admin': ['dashboard', 'inventory', 'media', 'users', 'finances', 'settings'],
    'vendedor': ['dashboard', 'inventory', 'media'],
    'cajero': ['dashboard', 'finances']
};

// --- CORE APP LOGIC ---

document.addEventListener('DOMContentLoaded', () => {
    loadState();
    initApp();
});

function initApp() {
    applyTheme();
    
    // Auth Check
    setTimeout(() => {
        checkAuth();
        const loader = document.getElementById('session-loader');
        if (loader) loader.classList.add('hidden');
    }, 1200);

    attachListeners();
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function checkAuth() {
    const loginScreen = document.getElementById('login-screen');
    const mainApp = document.getElementById('main-app');
    
    if (currentUser && ROLE_PERMISSIONS[currentUser.role]) {
        loginScreen.classList.add('hidden');
        mainApp.classList.remove('hidden');
        updateUserProfileUI();
        applyRBAC();
        updateDashboard();
        
        const allowed = ROLE_PERMISSIONS[currentUser.role];
        switchSection(allowed[0]);
    } else {
        loginScreen.classList.remove('hidden');
        mainApp.classList.add('hidden');
    }
}

function applyRBAC() {
    const navItems = document.querySelectorAll('.nav-item');
    const allowed = ROLE_PERMISSIONS[currentUser.role];
    navItems.forEach(item => {
        const section = item.dataset.section;
        if (allowed.includes(section)) {
            item.classList.remove('hidden');
        } else {
            item.classList.add('hidden');
        }
    });

    // Hide "Add Product" button for non-admins
    const addProductBtn = document.getElementById('open-add-modal');
    if (addProductBtn) {
        if (currentUser.role === 'admin') {
            addProductBtn.classList.remove('hidden');
        } else {
            addProductBtn.classList.add('hidden');
        }
    }
}

function switchSection(targetId) {
    if (!currentUser) return;
    const allowed = ROLE_PERMISSIONS[currentUser.role];
    if (!allowed.includes(targetId)) return;

    document.querySelectorAll('.app-section').forEach(s => s.classList.add('hidden'));
    const targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.classList.remove('hidden');
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.section === targetId);
    });

    if (targetId === 'inventory') renderInventory();
    if (targetId === 'media') renderGallery();
    if (targetId === 'finances') renderFinances();
    if (targetId === 'users') renderUsers();
}

// --- LISTENERS ---

function attachListeners() {
    // Login
    document.getElementById('login-form')?.addEventListener('submit', function(e) {
        e.preventDefault();
        const user = document.getElementById('login-username').value.trim();
        const pass = document.getElementById('login-password').value;
        const errorEl = document.getElementById('login-error');

        const found = users.find(u => u.username === user && u.password === pass);
        if (found) {
            currentUser = found;
            saveState();
            checkAuth();
        } else {
            errorEl.classList.remove('hidden');
        }
    });

    // Theme & Logout
    document.getElementById('theme-toggle')?.addEventListener('click', () => {
        isDarkMode = !isDarkMode;
        saveState();
        applyTheme();
    });

    document.getElementById('logout-btn')?.addEventListener('click', () => {
        currentUser = null;
        localStorage.removeItem('floraFlow_user');
        checkAuth();
    });

    // Modals
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        });
    });

    document.getElementById('open-user-modal')?.addEventListener('click', () => {
        document.getElementById('user-modal').classList.remove('hidden');
    });

    // Forms
    document.getElementById('user-form')?.addEventListener('submit', handleAddUser);
    document.getElementById('product-form')?.addEventListener('submit', handleAddProduct);
    document.getElementById('finance-form')?.addEventListener('submit', handleAddFinance);
    
    document.getElementById('confirm-ingreso')?.addEventListener('click', () => adjustStock('ingreso'));
    document.getElementById('confirm-egreso')?.addEventListener('click', () => adjustStock('egreso'));

    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => switchSection(item.dataset.section));
    });

    // Toggles
    document.getElementById('toggle-password')?.addEventListener('click', function() {
        const passInput = document.getElementById('login-password');
        const type = passInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passInput.setAttribute('type', type);
        lucide.createIcons();
    });
    
    // External modal triggers
    document.getElementById('open-income-modal')?.addEventListener('click', () => openFinanceModal('ingreso'));
    document.getElementById('open-expense-modal')?.addEventListener('click', () => openFinanceModal('gasto'));
    document.getElementById('open-add-modal')?.addEventListener('click', () => document.getElementById('product-modal').classList.remove('hidden'));
}

// --- HANDLERS ---

function handleAddUser(e) {
    e.preventDefault();
    const newUser = {
        name: document.getElementById('u-name').value,
        username: document.getElementById('u-username').value.trim(),
        password: document.getElementById('u-password').value,
        role: document.getElementById('u-role').value,
        avatar: document.getElementById('u-name').value.substring(0, 2).toUpperCase()
    };
    
    if (users.find(u => u.username === newUser.username)) return alert("El usuario ya existe");
    
    users.push(newUser);
    saveState();
    document.getElementById('user-modal').classList.add('hidden');
    renderUsers();
}

function handleAddProduct(e) {
    e.preventDefault();
    const p = {
        id: Date.now(),
        name: document.getElementById('p-name').value,
        category: document.getElementById('p-category').value,
        stock: parseInt(document.getElementById('p-stock').value) || 0,
        minStock: parseInt(document.getElementById('p-min-stock').value) || 5,
        price: parseFloat(document.getElementById('p-price').value) || 0,
        image: document.getElementById('p-image').value
    };
    inventory.push(p);
    saveState();
    document.getElementById('product-modal').classList.add('hidden');
    renderInventory();
}

function handleAddFinance(e) {
    e.preventDefault();
    const f = {
        id: Date.now(),
        type: document.getElementById('f-type').value,
        concept: document.getElementById('f-concept').value,
        amount: parseFloat(document.getElementById('f-amount').value) || 0,
        date: new Date().toLocaleDateString(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    finances.push(f);
    saveState();
    document.getElementById('finance-modal').classList.add('hidden');
    renderFinances();
}

function adjustStock(type) {
    if (!window.currentStockPId) return;
    const p = inventory.find(i => i.id === window.currentStockPId);
    if (!p) return;
    const amt = parseInt(document.getElementById('stock-change-value').value) || 1;
    if (type === 'ingreso') p.stock += amt;
    else {
        if (p.stock < amt) return alert('Stock insuficiente');
        p.stock -= amt;
    }
    saveState();
    document.getElementById('stock-modal').classList.add('hidden');
    renderInventory();
}

function openFinanceModal(type) {
    document.getElementById('finance-modal-title').textContent = type === 'ingreso' ? "Nuevo Ingreso" : "Nuevo Gasto";
    document.getElementById('f-type').value = type;
    document.getElementById('finance-modal').classList.remove('hidden');
}

// --- UI RENDERING ---

function applyTheme() {
    document.body.classList.toggle('dark-mode', isDarkMode);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.setAttribute('data-lucide', isDarkMode ? 'sun' : 'moon');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function updateUserProfileUI() {
    if (!currentUser) return;
    document.getElementById('user-name').textContent = currentUser.name;
    document.getElementById('user-role').textContent = currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1);
    document.getElementById('user-avatar').textContent = currentUser.avatar;
}

function renderUsers() {
    const body = document.getElementById('users-body');
    if (!body) return;
    body.innerHTML = users.map(u => `
        <tr>
            <td><strong>@${u.username}</strong></td>
            <td>${u.name}</td>
            <td><span class="stock-badge badge-available" style="background:#EEF2FF; color:#6366F1">${u.role.toUpperCase()}</span></td>
            <td>
                ${u.username !== 'admin' ? `<button class="action-btn" onclick="deleteUser('${u.username}')"><i data-lucide="trash-2"></i></button>` : '-'}
            </td>
        </tr>
    `).join('');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

window.deleteUser = (username) => {
    if (username === 'admin') return;
    users = users.filter(u => u.username !== username);
    saveState();
    renderUsers();
};

function updateDashboard() {
    if (!currentUser) return;
    
    document.getElementById('dash-products').textContent = inventory.length;
    document.getElementById('dash-low-stock').textContent = inventory.filter(p => p.stock <= p.minStock).length;
    
    const today = new Date().toLocaleDateString();
    const income = finances.filter(f => f.date === today && f.type === 'ingreso').reduce((s, f) => s + f.amount, 0);
    document.getElementById('dash-sales').textContent = `$${income.toLocaleString()}`;
    
    const tInc = finances.filter(f => f.type === 'ingreso').reduce((s, f) => s + f.amount, 0);
    const tExp = finances.filter(f => f.type === 'gasto').reduce((s, f) => s + f.amount, 0);
    
    const incEl = document.getElementById('fin-income');
    if (incEl) {
        incEl.textContent = `$${tInc.toLocaleString()}`;
        document.getElementById('fin-expenses').textContent = `$${tExp.toLocaleString()}`;
        document.getElementById('fin-balance').textContent = `$${(tInc - tExp).toLocaleString()}`;
    }

    renderActivity();
    initCharts();
}

function renderInventory(filter = "") {
    const grid = document.getElementById('inventory-grid');
    if (!grid) return;
    
    const filtered = inventory.filter(p => p.name.toLowerCase().includes(filter.toLowerCase()));
    grid.innerHTML = filtered.map(p => `
        <div class="product-card">
            <div class="product-image-container">
                <img src="${p.image || 'assets/rosas.png'}" class="product-image">
                <span class="stock-badge ${p.stock <= p.minStock ? 'badge-low' : 'badge-available'}">
                    ${p.stock === 0 ? 'Agotado' : (p.stock <= p.minStock ? 'Bajo Stock' : 'Disponible')}
                </span>
            </div>
            <div class="product-details">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
                    <span class="product-category">${p.category}</span>
                    <span class="product-price" style="font-weight:700; color:var(--primary);">$${(p.price || 0).toLocaleString()}</span>
                </div>
                <h3 class="product-name" style="margin-bottom:1rem;">${p.name}</h3>
                <div class="product-footer">
                    <span class="product-stock-count">${p.stock} unidades</span>
                    <div style="display:flex; gap:0.5rem;">
                        <button class="btn btn-secondary btn-icon" onclick="openStockModal(${p.id})">
                            <i data-lucide="plus"></i>
                        </button>
                        ${currentUser.role === 'admin' ? `
                        <button class="btn btn-secondary btn-icon" style="color:var(--danger);" onclick="deleteProduct(${p.id})">
                            <i data-lucide="trash-2"></i>
                        </button>
                        ` : ''}
                    </div>
                </div>
            </div>
        </div>
    `).join('');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function renderGallery() {
    const grid = document.getElementById('pinterest-grid');
    if (!grid) return;
    grid.innerHTML = inventory.map(p => `<div class="pinterest-item"><img src="${p.image || 'assets/rosas.png'}"></div>`).join('');
}

function renderFinances() {
    const body = document.getElementById('finance-body');
    if (!body) return;
    body.innerHTML = finances.slice().reverse().map(f => `
        <tr>
            <td>${f.date}</td>
            <td>${f.concept}</td>
            <td>${f.type === 'ingreso' ? 'Venta' : 'Operativo'}</td>
            <td><strong class="${f.type === 'ingreso' ? 'up' : 'down'}">$${f.amount.toLocaleString()}</strong></td>
            <td><button class="action-btn" onclick="deleteFinance(${f.id})"><i data-lucide="trash-2"></i></button></td>
        </tr>
    `).join('');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function renderActivity() {
    const list = document.getElementById('activity-list');
    if (!list) return;
    list.innerHTML = activityLog.slice(-4).reverse().map(act => `
        <div class="activity-item"><div class="activity-marker"></div><div class="activity-body"><h5>${act.product}: ${act.description}</h5><span>${act.time}</span></div></div>
    `).join('') || '<p style="padding:1rem; color:var(--text-muted);">Sin actividad reciente.</p>';
}

// --- CHARTS ---
let salesChart;
function initCharts() {
    const canvas = document.getElementById('salesChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (salesChart) salesChart.destroy();
    salesChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab', 'Dom'],
            datasets: [{
                label: 'Ventas',
                data: [12000, 19000, 15000, 25000, 22000, 30000, 28000],
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.4,
                borderWidth: 4
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { display: false }, x: { grid: { display: false } } } }
    });
}

// --- GLOBAL HELPERS ---
window.openStockModal = (id) => {
    const p = inventory.find(i => i.id === id);
    if (!p) return;
    document.getElementById('stock-product-name').textContent = p.name;
    document.getElementById('stock-modal').classList.remove('hidden');
    window.currentStockPId = id;
};

window.deleteProduct = (id) => {
    if (currentUser.role !== 'admin') return;
    if (!confirm('¿Estás seguro de que deseas eliminar este producto?')) return;
    inventory = inventory.filter(p => p.id !== id);
    saveState();
    renderInventory();
    Logger.info("Producto eliminado permanentemente.");
};

window.deleteFinance = (id) => {
    finances = finances.filter(f => f.id !== id);
    saveState();
    renderFinances();
};
