/** Shapes shared by the creator pages, the demo data and CREATOR-BACKEND.md. Change all three together. */

export type Role = 'creator' | 'admin';
export type PlatformId = 'tiktok' | 'instagram' | 'youtube' | 'whatsapp' | 'linkedin' | 'x' | 'reddit' | 'other';
export type ContactMethod = 'email' | 'whatsapp' | 'sms' | 'instagram' | 'tiktok' | 'telegram';
export type Experience = 'new' | 'under1' | '1to3' | 'over3';

/** How one creator earns. Set by the super admin, different for every creator. */
export interface Terms {
  /** fixed: `value` is an amount in `currency`. percent: `value` is a % of net revenue. */
  type: 'fixed' | 'percent';
  value: number;
  /** Only used when type is "fixed". */
  currency: string;
  /** first: a customer's first payment only. every: renewals too. */
  basis: 'first' | 'every';
  /** With basis "every": stop after this many payments per customer. null means no limit. */
  maxPayments: number | null;
}

export interface Channel { platform: PlatformId; handle: string; url: string; followers: number; avgViews: number }

export interface ApplicationInput {
  name: string;
  email: string;
  country: string;
  contactMethod: ContactMethod;
  contactValue: string;
  channels: Channel[];
  experience: Experience;
  /** standard: happy to hear our offer. custom: has an expectation, described in `earningsNote`. */
  earningsPreference: 'standard' | 'custom';
  earningsNote: string;
  questions: string;
  acceptedRules: boolean;
}

export type ApplicationStatus = 'new' | 'accepted' | 'rejected';
export interface Application extends Omit<ApplicationInput, 'acceptedRules'> {
  id: string;
  status: ApplicationStatus;
  emailVerified: boolean;
  createdAt: string;
  followers: number;
  avgViews: number;
  /** 0 to 100. The formula is in CREATOR-BACKEND.md. */
  score: number;
  adminNote: string;
}

export interface ApplicationFilters {
  status: ApplicationStatus | 'all';
  search: string;
  platform: PlatformId | 'all';
  experience: Experience | 'all';
  minFollowers: number;
  minViews: number;
  /** Applied within the last N days. 0 means any time. */
  days: number;
  sort: 'score' | 'newest' | 'oldest' | 'followers' | 'views';
  page: number;
}
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }

export interface Invite { creatorId: string; name: string; email: string; code: string; inviteUrl: string; expiresAt: string; contactMethod: ContactMethod; contactValue: string }

export interface Totals { gross: number; tax: number; storeFee: number; net: number; earned: number; pending: number; payable: number; paid: number; /** Withdrawal asked for, not sent yet. */ requested?: number }
export type SignupStatus = 'Code entered' | 'Not paid yet' | 'Trial' | 'Paying' | 'Cancelled' | 'Refunded';
export type EarningStatus = 'pending' | 'ready' | 'requested' | 'paid' | 'reversed';

/**
 * The first block is what the live backend already returns. Everything optional is new,
 * so the dashboard keeps working before and after the backend is updated.
 */
export interface Dashboard {
  creator: { name: string; email: string; revenueSharePct: number; terms?: Terms };
  holdDays: number;
  codes: { code: string; discountPercent: number; isActive: boolean; signups: number; paying: number }[];
  counts: { signups: number; paying: number; codeEnteredOnly: number; notPaidYet?: number; refunded: number };
  /** Signups per day, oldest first (the last 90 days). */
  daily?: { date: string; signups: number; paying: number }[];
  totals: Record<string, Totals>;
  monthly: { month: string; currency: string; payments: number; gross: number; net: number; earned: number }[];
  signups: {
    code: string; signedUpAt: string; status: SignupStatus; plan: string | null; payments: number;
    lastPaymentAt: string | null; earned: number; currency: string | null;
    earningStatus?: EarningStatus | null; readyAt?: string | null;
  }[];
  clicks?: { platform: PlatformId; clicks: number }[];
  /** Newest first. The Withdraw button only appears once the backend sends this. */
  withdrawals?: Withdrawal[];
}

export interface Withdrawal { id: string; creatorName?: string; amount: number; currency: string; status: 'requested' | 'paid'; requestedAt: string; paidAt: string | null; reference: string }

export type PayoutMethodType = 'paypal' | 'wise' | 'upi';
export interface PayoutMethod { type: PayoutMethodType; account: string }
export interface Profile { name: string; email: string; country: string; contactMethod: ContactMethod; contactValue: string; payoutMethod: PayoutMethod | null }

export interface AdminCreator {
  id: string; name: string; email: string; isActive: boolean; hasSetPassword: boolean; joinedAt: string;
  contactMethod: ContactMethod; contactValue: string;
  code: string; discountPercent: number; terms: Terms;
  signups: number; paying: number; refunded: number; clicks: number;
  balances: { currency: string; pending: number; payable: number; paid: number }[];
}
export interface WithdrawalRequest { id: string; name: string; email: string; currency: string; amount: number; subscriptions: number; requestedAt: string; payoutMethod: PayoutMethod }
export interface WithdrawalList { requests: WithdrawalRequest[]; history: Withdrawal[] }
export interface PublicCode { code: string; creatorName: string; discountPercent: number; isActive: boolean }
