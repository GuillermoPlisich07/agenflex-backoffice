import type {
  AuthResponse, UserResponse, ProfessionalResponse, ServiceCategoryResponse,
  ProductResponse, BookingResponse, ScheduleResponse, RescheduleResponse,
  CreateUserRequest, UpdateUserRequest, BookingRequest, EditBookingRequest,
  RescheduleRequestDTO, ScheduleRequest, BatchScheduleRequest, ServiceCategoryRequest,
  ProductRequest, AvailableSlotResponse, AppSettingsResponse, AppSettingsRequest,
  MerchItemResponse, MerchItemRequest, BranchResponse, BranchRequest,
  GalleryItemResponse, GalleryItemRequest, DashboardStatsResponse,
  ClientSummaryResponse, ClientDetailResponse,
} from './types';

// ─── FETCH BASE ───────────────────────────────────────────────────────────────
// credentials: 'include' → el navegador envía automáticamente las cookies httpOnly
// No hay manejo manual de tokens — la cookie accessToken se envía sola en cada request.

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> || {}),
    },
  });

  if (res.status === 401) {
    // Intentar renovar la sesión (el refreshToken cookie se envía automáticamente)
    const refreshed = await tryRefresh();
    if (refreshed) {
      // Reintentar el request original
      const retryRes = await fetch(url, {
        ...init,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers as Record<string, string> || {}),
        },
      });
      if (!retryRes.ok) {
        const body = await retryRes.json().catch(() => ({}));
        throw new Error(body.error || `API ${retryRes.status}`);
      }
      if (retryRes.status === 204 || retryRes.headers.get('content-length') === '0') {
        return undefined as T;
      }
      return retryRes.json();
    }
    // Si el refresh también falla, sesión expirada
    window.location.href = '/login';
    throw new Error('Sesión expirada');
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `API ${res.status}`);
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T;
  }
  return res.json();
}

async function tryRefresh(): Promise<boolean> {
  try {
    // El refreshToken cookie se envía automáticamente (path=/api/auth/refresh)
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ═══════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════
export const authApi = {
  // Login y logout los maneja AuthContext directamente con fetch + credentials:include
  // Este método queda para compatibilidad si se necesita desde otro lugar
  me: () => fetchJson<AuthResponse>('/api/auth/me'),
};

// ═══════════════════════════════════════════════════
// ADMIN API
// ═══════════════════════════════════════════════════
export const adminApi = {
  // Users
  getUsers: () => fetchJson<UserResponse[]>('/api/admin/users'),
  getUser: (id: number) => fetchJson<UserResponse>(`/api/admin/users/${id}`),
  createUser: (data: CreateUserRequest) =>
    fetchJson<UserResponse>('/api/admin/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id: number, data: UpdateUserRequest) =>
    fetchJson<UserResponse>(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleUserActive: (id: number) =>
    fetchJson<void>(`/api/admin/users/${id}/toggle-active`, { method: 'PUT' }),

  // Services
  getServices: (branchId?: number) => fetchJson<ServiceCategoryResponse[]>(
    branchId ? `/api/admin/services?branchId=${branchId}` : '/api/admin/services'
  ),
  createService: (data: ServiceCategoryRequest) =>
    fetchJson<ServiceCategoryResponse>('/api/admin/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id: number, data: ServiceCategoryRequest) =>
    fetchJson<ServiceCategoryResponse>(`/api/admin/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleServiceActive: (id: number) =>
    fetchJson<void>(`/api/admin/services/${id}/toggle-active`, { method: 'PUT' }),

  // Products
  getProducts: (serviceId: number) => fetchJson<ProductResponse[]>(`/api/admin/services/${serviceId}/products`),
  createProduct: (serviceId: number, data: ProductRequest) =>
    fetchJson<ProductResponse>(`/api/admin/services/${serviceId}/products`, { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: number, data: ProductRequest) =>
    fetchJson<ProductResponse>(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleProductActive: (id: number) =>
    fetchJson<void>(`/api/admin/products/${id}/toggle-active`, { method: 'PUT' }),

  // Professionals
  getProfessionals: (branchId?: number) => fetchJson<ProfessionalResponse[]>(
    branchId ? `/api/admin/professionals?branchId=${branchId}` : '/api/admin/professionals'
  ),
  updateProfessionalServices: (id: number, serviceIds: number[]) =>
    fetchJson<void>(`/api/admin/professionals/${id}/services`, { method: 'PUT', body: JSON.stringify(serviceIds) }),
  getProfessionalSchedules: (id: number) => fetchJson<ScheduleResponse[]>(`/api/admin/professionals/${id}/schedules`),
  addSchedule: (professionalId: number, data: ScheduleRequest) =>
    fetchJson<ScheduleResponse>(`/api/admin/professionals/${professionalId}/schedules`, { method: 'POST', body: JSON.stringify(data) }),
  addScheduleBatch: (professionalId: number, data: BatchScheduleRequest) =>
    fetchJson<ScheduleResponse[]>(`/api/admin/professionals/${professionalId}/schedules/batch`, { method: 'POST', body: JSON.stringify(data) }),
  updateSchedule: (scheduleId: number, data: ScheduleRequest) =>
    fetchJson<ScheduleResponse>(`/api/admin/schedules/${scheduleId}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSchedule: (scheduleId: number) =>
    fetchJson<void>(`/api/admin/schedules/${scheduleId}`, { method: 'DELETE' }),

  // Bookings
  getBookings: (branchId?: number) => fetchJson<BookingResponse[]>(
    branchId ? `/api/admin/bookings?branchId=${branchId}` : '/api/admin/bookings'
  ),
  getBooking: (id: number) => fetchJson<BookingResponse>(`/api/admin/bookings/${id}`),
  getBookingsByProfessional: (professionalId: number, startDate?: string, endDate?: string) => {
    let url = `/api/admin/professionals/${professionalId}/bookings`;
    if (startDate && endDate) url += `?startDate=${startDate}&endDate=${endDate}`;
    return fetchJson<BookingResponse[]>(url);
  },
  createBooking: (data: BookingRequest) =>
    fetchJson<BookingResponse>('/api/admin/bookings', { method: 'POST', body: JSON.stringify(data) }),
  editBooking: (id: number, data: EditBookingRequest) =>
    fetchJson<BookingResponse>(`/api/admin/bookings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateBookingStatus: (id: number, status: string) =>
    fetchJson<BookingResponse>(`/api/admin/bookings/${id}/status?status=${status}`, { method: 'PUT' }),
  cancelBooking: (id: number) =>
    fetchJson<BookingResponse>(`/api/admin/bookings/${id}/cancel`, { method: 'PUT' }),
  requestReschedule: (data: RescheduleRequestDTO) =>
    fetchJson<RescheduleResponse>('/api/admin/bookings/reschedule', { method: 'POST', body: JSON.stringify(data) }),
};

// ═══════════════════════════════════════════════════
// RECEPCIONISTA API
// ═══════════════════════════════════════════════════
export const receptionistApi = {
  getProfessionals: () => fetchJson<ProfessionalResponse[]>('/api/recepcionista/professionals'),
  getProfessionalSchedules: (id: number) => fetchJson<ScheduleResponse[]>(`/api/recepcionista/professionals/${id}/schedules`),
  addSchedule: (professionalId: number, data: ScheduleRequest) =>
    fetchJson<ScheduleResponse>(`/api/recepcionista/professionals/${professionalId}/schedules`, { method: 'POST', body: JSON.stringify(data) }),
  addScheduleBatch: (professionalId: number, data: BatchScheduleRequest) =>
    fetchJson<ScheduleResponse[]>(`/api/recepcionista/professionals/${professionalId}/schedules/batch`, { method: 'POST', body: JSON.stringify(data) }),
  updateSchedule: (scheduleId: number, data: ScheduleRequest) =>
    fetchJson<ScheduleResponse>(`/api/recepcionista/schedules/${scheduleId}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSchedule: (scheduleId: number) =>
    fetchJson<void>(`/api/recepcionista/schedules/${scheduleId}`, { method: 'DELETE' }),
  getBookings: () => fetchJson<BookingResponse[]>('/api/recepcionista/bookings'),
  getBooking: (id: number) => fetchJson<BookingResponse>(`/api/recepcionista/bookings/${id}`),
  getBookingsByProfessional: (professionalId: number, startDate?: string, endDate?: string) => {
    let url = `/api/recepcionista/professionals/${professionalId}/bookings`;
    if (startDate && endDate) url += `?startDate=${startDate}&endDate=${endDate}`;
    return fetchJson<BookingResponse[]>(url);
  },
  createBooking: (data: BookingRequest) =>
    fetchJson<BookingResponse>('/api/recepcionista/bookings', { method: 'POST', body: JSON.stringify(data) }),
  editBooking: (id: number, data: EditBookingRequest) =>
    fetchJson<BookingResponse>(`/api/recepcionista/bookings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateBookingStatus: (id: number, status: string) =>
    fetchJson<BookingResponse>(`/api/recepcionista/bookings/${id}/status?status=${status}`, { method: 'PUT' }),
  cancelBooking: (id: number) =>
    fetchJson<BookingResponse>(`/api/recepcionista/bookings/${id}/cancel`, { method: 'PUT' }),
  requestReschedule: (data: RescheduleRequestDTO) =>
    fetchJson<RescheduleResponse>('/api/recepcionista/bookings/reschedule', { method: 'POST', body: JSON.stringify(data) }),
};

// ═══════════════════════════════════════════════════
// PROFESIONAL API
// ═══════════════════════════════════════════════════
export const professionalApi = {
  getMyBookings: () => fetchJson<BookingResponse[]>('/api/profesional/my-bookings'),
  getMyBookingsRange: (startDate: string, endDate: string) =>
    fetchJson<BookingResponse[]>(`/api/profesional/my-bookings/range?startDate=${startDate}&endDate=${endDate}`),
  cancelBooking: (bookingId: number) =>
    fetchJson<BookingResponse>(`/api/profesional/my-bookings/${bookingId}/cancel`, { method: 'PUT' }),
  requestReschedule: (data: RescheduleRequestDTO) =>
    fetchJson<RescheduleResponse>('/api/profesional/my-bookings/reschedule', { method: 'POST', body: JSON.stringify(data) }),
  getMySchedules: () => fetchJson<ScheduleResponse[]>('/api/profesional/my-schedules'),
  addSchedule: (data: ScheduleRequest) =>
    fetchJson<ScheduleResponse>('/api/profesional/my-schedules', { method: 'POST', body: JSON.stringify(data) }),
  addScheduleBatch: (data: BatchScheduleRequest) =>
    fetchJson<ScheduleResponse[]>('/api/profesional/my-schedules/batch', { method: 'POST', body: JSON.stringify(data) }),
  updateSchedule: (scheduleId: number, data: ScheduleRequest) =>
    fetchJson<ScheduleResponse>(`/api/profesional/my-schedules/${scheduleId}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSchedule: (scheduleId: number) =>
    fetchJson<void>(`/api/profesional/my-schedules/${scheduleId}`, { method: 'DELETE' }),
  getMyProfile: () => fetchJson<ProfessionalResponse>('/api/profesional/my-profile'),
  blockSlot: (data: { date: string; startTime: string; endTime: string; reason?: string }) =>
    fetchJson<BookingResponse>('/api/profesional/my-bookings/block', { method: 'POST', body: JSON.stringify(data) }),
};

// ═══════════════════════════════════════════════════
// PUBLIC API
// ═══════════════════════════════════════════════════
export const branchApi = {
  getAll: () => fetchJson<BranchResponse[]>('/api/admin/branches'),
  create: (data: BranchRequest) =>
    fetchJson<BranchResponse>('/api/admin/branches', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: BranchRequest) =>
    fetchJson<BranchResponse>(`/api/admin/branches/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleActive: (id: number) =>
    fetchJson<void>(`/api/admin/branches/${id}/toggle-active`, { method: 'PUT' }),
};

export const settingsApi = {
  getSettings: () => fetchJson<AppSettingsResponse>('/api/public/settings'),
  updateSettings: (data: AppSettingsRequest) =>
    fetchJson<AppSettingsResponse>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(data) }),
};

export const merchApi = {
  getAll: () => fetchJson<MerchItemResponse[]>('/api/admin/merch'),
  create: (data: MerchItemRequest) =>
    fetchJson<MerchItemResponse>('/api/admin/merch', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: MerchItemRequest) =>
    fetchJson<MerchItemResponse>(`/api/admin/merch/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleActive: (id: number) =>
    fetchJson<void>(`/api/admin/merch/${id}/toggle-active`, { method: 'PUT' }),
  delete: (id: number) =>
    fetchJson<void>(`/api/admin/merch/${id}`, { method: 'DELETE' }),
};

export const galleryApi = {
  getAll: () => fetchJson<GalleryItemResponse[]>('/api/admin/gallery'),
  create: (data: GalleryItemRequest) =>
    fetchJson<GalleryItemResponse>('/api/admin/gallery', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: GalleryItemRequest) =>
    fetchJson<GalleryItemResponse>(`/api/admin/gallery/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleActive: (id: number) =>
    fetchJson<void>(`/api/admin/gallery/${id}/toggle-active`, { method: 'PUT' }),
  delete: (id: number) =>
    fetchJson<void>(`/api/admin/gallery/${id}`, { method: 'DELETE' }),
};

export const dashboardApi = {
  getStats: (branchId?: number) => fetchJson<DashboardStatsResponse>(
    branchId ? `/api/admin/dashboard?branchId=${branchId}` : '/api/admin/dashboard'
  ),
};

export const clientsApi = {
  getAll: () => fetchJson<ClientSummaryResponse[]>('/api/admin/clients'),
  getDetail: (phone: string) => fetchJson<ClientDetailResponse>(`/api/admin/clients/${encodeURIComponent(phone)}`),
};

export const publicApi = {
  getServices: () => fetchJson<ServiceCategoryResponse[]>('/api/public/services'),
  getProducts: (serviceId: number) => fetchJson<ProductResponse[]>(`/api/public/services/${serviceId}/products`),
  getProfessionals: () => fetchJson<ProfessionalResponse[]>('/api/public/professionals'),
  getProfessionalsByService: (serviceId: number) => fetchJson<ProfessionalResponse[]>(`/api/public/services/${serviceId}/professionals`),
  getAvailableSlots: (professionalId: number, date: string, productId: number) =>
    fetchJson<AvailableSlotResponse[]>(`/api/public/professionals/${professionalId}/available-slots?date=${date}&productId=${productId}`),
};
