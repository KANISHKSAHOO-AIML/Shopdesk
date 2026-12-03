import { supabase, isConfigured as isSupabaseConfigured } from './supabase';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

class ApiClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  async resolveToken() {
    if (isSupabaseConfigured) {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session?.access_token) {
          return data.session.access_token;
        }
      } catch {
        // fallback to storage
      }
    }
    return localStorage.getItem('nexus_token') || sessionStorage.getItem('nexus_token');
  }

  async getHeaders(customHeaders = {}) {
    const token = await this.resolveToken();
    const headers = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const headers = await this.getHeaders(options.headers);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const contentType = response.headers.get('content-type');
      let data = null;

      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        const message =
          (data && (data.error || data.message)) ||
          response.statusText ||
          'Request failed';
        const error = new Error(message);
        error.status = response.status;
        error.data = data;
        throw error;
      }

      return data;
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        const networkErr = new Error(`Cannot reach Python backend at ${this.baseUrl}.`);
        networkErr.isNetworkError = true;
        throw networkErr;
      }
      throw err;
    }
  }

  // --- Auth Endpoints ---
  async login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async signup(userData) {
    return this.request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async getCurrentUser() {
    return this.request('/auth/me', { method: 'GET' });
  }

  async getUsers() {
    return this.request('/auth/users', { method: 'GET' });
  }

  async updateUserRole(userId, role) {
    return this.request(`/auth/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
  }

  // --- Catalogue Endpoints ---
  async getProducts(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, val);
      }
    });
    const queryString = query.toString() ? `?${query.toString()}` : '';
    return this.request(`/catalogue/products${queryString}`, { method: 'GET' });
  }

  async getProduct(id) {
    return this.request(`/catalogue/products/${id}`, { method: 'GET' });
  }

  async createProduct(productData) {
    return this.request('/catalogue/products', {
      method: 'POST',
      body: JSON.stringify(productData),
    });
  }

  async updateProduct(id, productData) {
    return this.request(`/catalogue/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(productData),
    });
  }

  async deleteProduct(id) {
    return this.request(`/catalogue/products/${id}`, { method: 'DELETE' });
  }

  async getCategories() {
    return this.request('/catalogue/categories', { method: 'GET' });
  }

  // --- Inventory Endpoints ---
  async getInventory(params = {}) {
    const query = new URLSearchParams(params).toString();
    const queryString = query ? `?${query}` : '';
    return this.request(`/inventory${queryString}`, { method: 'GET' });
  }

  async getAlerts() {
    return this.request('/inventory/alerts', { method: 'GET' });
  }

  async getInventoryStats() {
    return this.request('/inventory/stats', { method: 'GET' });
  }

  async updateStock(productId, quantity, reason = 'Direct Adjustment') {
    return this.request(`/inventory/${productId}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ quantity, reason }),
    });
  }

  // --- Module 4: Transactions (Sales & Purchases) ---
  async getSales(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.request(`/transactions/sales${q ? `?${q}` : ''}`, { method: 'GET' });
  }

  async createSale(salePayload) {
    return this.request('/transactions/sales', {
      method: 'POST',
      body: JSON.stringify(salePayload),
    });
  }

  async getPurchases(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.request(`/transactions/purchases${q ? `?${q}` : ''}`, { method: 'GET' });
  }

  async createPurchase(purchasePayload) {
    return this.request('/transactions/purchases', {
      method: 'POST',
      body: JSON.stringify(purchasePayload),
    });
  }

  // --- Module 5: Customers, Suppliers & Periodic Reports ---
  async getCustomers(search = '') {
    return this.request(`/relationships/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`, {
      method: 'GET',
    });
  }

  async createCustomer(payload) {
    return this.request('/relationships/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateCustomer(id, payload) {
    return this.request(`/relationships/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async deleteCustomer(id) {
    return this.request(`/relationships/customers/${id}`, { method: 'DELETE' });
  }

  async getCustomerHistory(id) {
    return this.request(`/relationships/customers/${id}/history`, { method: 'GET' });
  }

  async getSuppliers(search = '') {
    return this.request(`/relationships/suppliers${search ? `?search=${encodeURIComponent(search)}` : ''}`, {
      method: 'GET',
    });
  }

  async createSupplier(payload) {
    return this.request('/relationships/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateSupplier(id, payload) {
    return this.request(`/relationships/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async deleteSupplier(id) {
    return this.request(`/relationships/suppliers/${id}`, { method: 'DELETE' });
  }

  async getSupplierHistory(id) {
    return this.request(`/relationships/suppliers/${id}/history`, { method: 'GET' });
  }

  async getPeriodicReport({ granularity = 'daily', startDate = '', endDate = '' } = {}) {
    const params = new URLSearchParams({ granularity });
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    return this.request(`/relationships/reports?${params.toString()}`, { method: 'GET' });
  }

  async exportPeriodicReportCsv({ granularity = 'daily', startDate = '', endDate = '' } = {}) {
    const params = new URLSearchParams({ granularity, format: 'csv' });
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    return this.request(`/relationships/reports?${params.toString()}`, { method: 'GET' });
  }

  // --- Module 6: Python ML Analytics & Forecasting ---
  async getMlInsights(horizon = 7) {
    return this.request(`/analytics/insights?horizon=${horizon}`, { method: 'GET' });
  }

  async runCustomForecast({ sales, sale_items, inventory, horizon = 7 }) {
    return this.request('/analytics/forecast', {
      method: 'POST',
      body: JSON.stringify({ sales, sale_items, inventory, horizon }),
    });
  }

  // --- Showcase / Demo Seed & Reset Endpoints ---
  async getShowcaseStatus() {
    return this.request('/showcase/status', { method: 'GET' });
  }

  async seedShowcase() {
    return this.request('/showcase/seed', { method: 'POST' });
  }

  async clearShowcase() {
    return this.request('/showcase/clear', { method: 'POST' });
  }
}

export const api = new ApiClient(API_BASE_URL);
export default api;
