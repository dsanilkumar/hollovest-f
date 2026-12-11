export const LEAD_STATUSES = ['New','Contact Pending','AI Contacted','Qualified','Property Matching','Admin Assistance Required','Follow-up Scheduled','Meeting Scheduled','Negotiation','Converted','Lost'] as const;
export const SERVICES = ['Construction','Interior Design','Architecture','Land Purchase','Residential Property','Commercial Property'] as const;
export const SOURCES = ['Website','Referral','Walk-in','Social Media','Property Portal','Phone Enquiry'] as const;
export const CATEGORIES = ['Residential land','Commercial land','Independent house','Apartment','Villa','Commercial property'] as const;
export const AVAILABILITY = ['Available','Reserved','Sold'] as const;
export const APPROVAL = ['Approved','Pending Review','Rejected'] as const;
export const ROLES = ['ADMIN','MANAGER','EMPLOYEE','CUSTOMER'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type Service = (typeof SERVICES)[number];
export type Role = (typeof ROLES)[number];

export interface TimelineEvent { at: string; type: string; text: string; by: string }
export interface Note { id: string; at: string; by: string; text: string }
export interface Lead {
  id: string; name: string; phone: string; email: string; service: Service; location: string; budget: number;
  requirements: string; source: (typeof SOURCES)[number]; status: LeadStatus; employeeId: string | null;
  createdAt: string; lastInteraction: string; plotSize?: number; timeline: TimelineEvent[]; notes: Note[];
}
export interface Property {
  id: string; title: string; category: (typeof CATEGORIES)[number]; location: string; locality: string; size: number;
  price: number; description: string; seller?: { name: string; contact: string }; availability: (typeof AVAILABILITY)[number];
  images: string[]; amenities: string[]; approval: (typeof APPROVAL)[number]; demo: true;
}
export interface Employee {
  id: string; name: string; department: string; specialization: string; expertise: string[]; capacity: number;
  availability: 'Available' | 'Busy' | 'On Leave';
}
export type EmployeeView = Employee & { workload: number; assignedLeads: { id: string; name: string; status: LeadStatus }[] };
export interface Activity { id: string; at: string; agentId: string; text: string; leadId: string | null; simulated: true }
export interface Agent { id: string; name: string; responsibility: string; status: 'Simulating' | 'Idle' | 'Not configured' }
export type AgentView = Agent & { tasksProcessed: number; lastActive: string | null; recent: string | null };
export interface Appointment { id: string; leadId: string; employeeId: string; title: string; type: 'Meeting' | 'Site Visit' | 'Consultation'; at: string; status: 'Scheduled' | 'Completed' | 'Cancelled' }
export interface FollowUp { id: string; leadId: string; employeeId: string | null; task: string; due: string; done: boolean }
export interface Communication { id: string; channel: 'voice' | 'whatsapp'; leadId: string; at: string; summary: string; outcome: string; simulated: true }
export interface Notification { id: string; at: string; text: string; read: boolean }
export interface AdminAction { id: string; at: string; text: string; leadId: string | null; done: boolean }
export interface User { id: string; email: string; name: string; role: Role; employeeId: string | null; passwordHash: string; firstName?: string; lastName?: string; phone?: string }
export type PublicUser = Omit<User, 'passwordHash'> & { permissions: string[] };
export interface Database {
  version: 1; users: User[]; leads: Lead[]; properties: Property[]; employees: Employee[]; agents: Agent[];
  activities: Activity[]; appointments: Appointment[]; followUps: FollowUp[]; communications: Communication[];
  notifications: Notification[]; actions: AdminAction[];
}
export interface Dashboard {
  kpis: { totalLeads: number; newToday: number; aiCalls: number; whatsapp: number; qualified: number; meetings: number; propertiesAvailable: number; conversionRate: number };
  trend: { date: string; count: number }[]; acquisition: { source: string; total: number; converted: number }[];
  pipeline: { status: LeadStatus; count: number }[]; recentLeads: Lead[]; activities: Activity[]; agents: AgentView[];
  appointments: Appointment[]; actions: AdminAction[]; notifications: Notification[];
  names: { leads: Record<string, string>; employees: Record<string, string> };
}
