export interface AuthResponse {
  // Los tokens van en cookies httpOnly — no se exponen en el body
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  permissions: string[];
  professionalId: number | null;
}

export interface UserResponse {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  active: boolean;
  roles: string[];
  professional: ProfessionalResponse | null;
}

export interface BranchResponse {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  active: boolean;
}

export interface ProfessionalResponse {
  id: number;
  branchId: number | null;
  branchName: string | null;
  displayName: string;
  bio: string;
  imageUrl: string;
  active: boolean;
  serviceNames: string[];
}

export interface ServiceCategoryResponse {
  id: number;
  branchId: number | null;
  branchName: string | null;
  name: string;
  description: string;
  icon: string;
  active: boolean;
}

export interface ProductResponse {
  id: number;
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
  active: boolean;
}

export interface BookingResponse {
  id: number;
  branchId: number | null;
  branchName: string | null;
  professionalName: string;
  professionalId: number;
  productName: string;
  productId: number;
  serviceCategoryName: string;
  price: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  clientFirstName: string;
  clientLastName: string;
  clientPhone: string;
  clientEmail: string;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

export interface ScheduleResponse {
  id: number;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

export interface AvailableSlotResponse {
  startTime: string;
  endTime: string;
}

export interface RescheduleResponse {
  id: number;
  bookingId: number;
  requestedByName: string;
  originalDate: string;
  originalStartTime: string;
  newDate: string;
  newStartTime: string;
  newEndTime: string;
  reason: string;
  status: string;
  token: string;
  clientName: string;
  professionalName: string;
  productName: string;
  createdAt: string;
  respondedAt: string | null;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  roleNames: string[];
  isProfessional: boolean;
  displayName?: string;
  bio?: string;
  imageUrl?: string;
  serviceCategoryIds?: number[];
  branchId?: number;
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  password?: string;
  roleNames?: string[];
  createProfessional?: boolean;
  displayName?: string;
  bio?: string;
  imageUrl?: string;
  serviceCategoryIds?: number[];
  branchId?: number;
}

export interface BookingRequest {
  professionalId: number;
  productId: number;
  date: string;
  time: string;
  clientFirstName: string;
  clientLastName: string;
  clientPhone: string;
  clientEmail?: string;
}

export interface EditBookingRequest {
  date: string;
  time: string;
  professionalId?: number;
  productId?: number;
  clientFirstName?: string;
  clientLastName?: string;
  clientPhone?: string;
  clientEmail?: string;
}

export interface RescheduleRequestDTO {
  bookingId: number;
  newDate: string;
  newTime: string;
  reason?: string;
}

export interface ScheduleRequest {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

export interface BatchScheduleRequest {
  daysOfWeek: string[];
  startTime: string;
  endTime: string;
}

export interface BranchRequest {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
}

export interface ServiceCategoryRequest {
  branchId: number;
  name: string;
  description: string;
  icon: string;
}

export interface ProductRequest {
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
}

export interface AppSettingsResponse {
  companyName: string;
  slogan: string;
  location: string;
  logoUrl: string | null;
  accentColor: string;
  bgDark: string;
  bgLight: string;
  textDark: string;
  textLight: string;
  heroImageUrl: string;
  aboutTitle: string;
  aboutSubtitle: string;
  aboutText1: string;
  aboutText2: string;
  aboutText3: string;
  aboutImageUrl: string;
  aboutYearsBadge: string;
  aboutYearsLabel: string;
  showAbout: boolean;
  showServices: boolean;
  showStaff: boolean;
  showMerch: boolean;
  merchTitle: string;
  merchSubtitle: string;
  whatsappNumber: string;
  showGallery: boolean;
  galleryTitle: string;
  gallerySubtitle: string;
}

export type AppSettingsRequest = AppSettingsResponse;

export interface MerchItemResponse {
  id: number;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  stock: number | null;
  active: boolean;
  sortOrder: number;
}

export interface MerchItemRequest {
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  stock: number | null;
  active: boolean;
  sortOrder: number;
}

export interface GalleryItemResponse {
  id: number;
  title: string;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
}

export interface GalleryItemRequest {
  title: string;
  imageUrl: string;
  sortOrder: number;
  active: boolean;
}

export interface DashboardStatsResponse {
  bookingsToday: number;
  bookingsThisWeek: number;
  bookingsThisMonth: number;
  incomeToday: number;
  incomeThisWeek: number;
  incomeThisMonth: number;
  bookingsByStatus: Record<string, number>;
  topServices: TopEntry[];
  topProfessionals: TopEntry[];
}

export interface TopEntry {
  name: string;
  count: number;
}

export interface ClientSummaryResponse {
  phone: string;
  firstName: string;
  lastName: string;
  totalBookings: number;
  completedBookings: number;
  firstVisit: string | null;
  lastVisit: string | null;
  totalSpent: number;
  favoriteService: string | null;
}

export interface ClientDetailResponse {
  phone: string;
  firstName: string;
  lastName: string;
  totalBookings: number;
  completedBookings: number;
  totalSpent: number;
  favoriteService: string | null;
  bookings: BookingResponse[];
}
