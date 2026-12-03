export type SocialPlatform = 'Instagram' | 'YouTube' | 'Facebook' | 'Threads' | 'X';

export type OrderStatus =
  | 'awaiting_payment'
  | 'pending_verification'
  | 'confirmed'
  | 'rejected';

export interface FollowerPackage {
  id: string;
  followers: number;
  price: number;
  label: string;
  deliveryWindow: string;
  summary: string;
  popular?: boolean;
}

export interface BoosterOrder {
  orderId: string;
  packageId: string;
  packageLabel: string;
  followers: number;
  amount: number;
  platform: SocialPlatform;
  targetHandle: string;
  upiNumber: string;
  status: OrderStatus;
  transactionId?: string;
  payerApp?: string;
  verifierNote?: string;
  createdAt: string;
  utrSubmittedAt?: string;
  verifiedAt?: string;
}

export interface AppConfigResponse {
  upiNumber: string;
  upiVpa: string;
  merchantName: string;
  packages: FollowerPackage[];
}
