export type UserRole = 'founder' | 'residente' | 'mentorado' | 'admin';

export type ResourceType = 'sala' | 'mentoria';

export type BookingStatus = 'approved' | 'pending' | 'rejected' | 'cancelled';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  startupOrProject: string;
  role: UserRole;
}

export interface Resource {
  id: string;
  name: string;
  type: ResourceType;
  description: string;
  capacity: number;
  active: boolean;
}

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  userStartup: string;
  bookingDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  bookingType: ResourceType;
  resourceIds: string[];
  title: string;
  justification: string;
  status: BookingStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface CreateBookingInput {
  bookingDate: string;
  startTime: string;
  durationMinutes?: 30 | 60;
  bookingType: ResourceType;
  resourceIds: string[];
  title: string;
  justification?: string;
}
