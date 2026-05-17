import { Redis } from '@upstash/redis';

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: 'admin' | 'member';
  createdAt: number;
  active: boolean;
}

export interface Domain {
  id: string;
  domain: string;
  addedAt: number;
  addedBy: string;
}

export interface LinkData {
  id: string;
  slug: string;
  domain: string;
  originalUrl: string;
  title: string;
  tags: string[];
  createdAt: number;
  createdBy: string;
  expiresAt: number | null;
  maxClicks: number | null;
  clicks: number;
  active: boolean;
  password: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  notes: string;
}

export interface ClickEvent {
  timestamp: number;
  referer: string;
  userAgent: string;
  ip: string;
}

export const K = {
  user: (id: string) => `user:${id}`,
  userByEmail: (email: string) => `user_email:${email}`,
  allUsers: () => `users:all`,
  domain: (id: string) => `domain:${id}`,
  allDomains: () => `domains:all`,
  link: (domain: string, slug: string) => `link:${domain}:${slug}`,
  allLinks: () => `links:all`,
  clicks: (domain: string, slug: string) => `clicks:${domain}:${slug}`,
  session: (token: string) => `session:${token}`,
};
