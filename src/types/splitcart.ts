export type DietaryType = 'veg' | 'non-veg';

export interface SharedFeeBreakdown {
  deliveryFee: number; // in INR
  platformFee: number;
  packagingFee: number;
  taxes: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  price: number; // in INR (₹)
  image: string;
  category: string;
  dietary: DietaryType;
  isBestseller?: boolean;
  prepMins?: number;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  ratingCount: string;
  etaMinutes: string;
  minOrderValue: number; // Food-only minimum order threshold (excludes fees & taxes)
  soloDeliveryFee: number; // What a single student would pay alone
  sharedFees: SharedFeeBreakdown; // Combined group fees split across participating members
  coverImage: string;
  distanceLabel: string;
  campusTag: string;
  menu: MenuItem[];
}

export interface CampusPickupPoint {
  id: string;
  name: string;
  landmark: string;
  walkingNote: string;
  zone: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  hostel: string;
  upiHandle: string;
  avatarColor: string;
}

export interface CartItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  dietary: DietaryType;
}

/**
 * Final SplitCart payment lifecycle states (Rule 10):
 * - awaiting_authorisation: "Awaiting authorisation"
 * - authorised: "Authorised"
 * - payment_failed: "Payment failed"
 * - captured: "Captured"
 * - released: "Released"
 */
export type PaymentStatus =
  | 'awaiting_authorisation'
  | 'authorised'
  | 'payment_failed'
  | 'captured'
  | 'released';

export type PaymentMethod = 'upi' | 'card';

export interface PaymentReceipt {
  transactionId: string;
  method: PaymentMethod;
  methodDetail: string; // e.g. "aarav@okaxis" or "Demo Card •••• 4242"
  foodAmountPaise: number;
  authorisedSharedFeePaise: number;
  authorisedTotalPaise: number;
  capturedSharedFeePaise?: number;
  capturedTotalPaise?: number;
  authorisedAt: number;
  capturedAt?: number;
  releasedAt?: number;
  failureReason?: string;
}

export interface GroupParticipant {
  studentId: string;
  name: string;
  hostel: string;
  avatarColor: string;
  isHost: boolean;
  joinedAt: number;
  items: CartItem[];
  paymentStatus: PaymentStatus;
  paymentReceipt?: PaymentReceipt;
  /** True once a failed participant's retry window expired and their unpaid cart was removed */
  cartRemovedAfterFailure?: boolean;
  /** Original food value before unpaid cart removal (for transparent audit display) */
  removedCartFoodValue?: number;
  /** Unique per-student pickup code generated once order is accepted/captured (Rule 15) */
  individualPickupCode?: string;
  /** Whether the student has collected their individual bag using their pickup code */
  collectedAt?: number;
}

export type GroupStatus =
  | 'open'
  | 'locked'
  | 'awaiting_restaurant'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface DeliveryPartner {
  name: string;
  phoneMasked: string;
  vehicleNumber: string;
  rating: number;
}

export interface GroupOrder {
  id: string;
  inviteCode: string;
  restaurantId: string;
  pickupPointId: string;
  /** Food-only minimum order target (strictly excludes delivery, platform, packaging fees & taxes) */
  targetAmount: number;
  /** Minimum members required for this group (always 3 per Rule 1) */
  minGroupSize: number;
  /** Shared fees (delivery + platform + packaging + taxes) split among final members */
  sharedFees: SharedFeeBreakdown;
  createdByStudentId: string;
  createdAt: number;
  expiresAt: number; // Unix timestamp ms for open-group countdown
  status: GroupStatus;
  participants: GroupParticipant[];

  // Role assignment & acceptance before locking (Rules 13 & 14)
  receiverStudentId?: string;
  receiverAccepted: boolean;
  backupStudentId?: string;
  backupAccepted: boolean;
  /** True only once Backup explicitly takes over receiving duties (Rule 14) */
  backupTookOver: boolean;

  // Cart lock & payment failure retry window (Rules 5 & 6)
  lockedAt?: number;
  retryWindowExpiresAt?: number;
  retryWindowProcessed?: boolean;

  // Restaurant 5-minute acceptance window (Rules 11 & 12)
  restaurantSubmittedAt?: number;
  restaurantResponseDeadlineAt?: number;
  restaurantResponse?: 'accepted' | 'rejected' | 'timeout';

  // Cancellation metadata (Rules 4, 6, 11)
  cancelledAt?: number;
  cancellationReason?: string;

  // Confirmed consolidated order & delivery tracking (Rule 15)
  confirmedAt?: number;
  /** Master delivery OTP for the Receiver (or Backup ONLY after takeover) */
  masterDeliveryOtp?: string;
  deliveryPartner?: DeliveryPartner;
  note?: string;
}

export type AppScreen =
  | 'landing'
  | 'dashboard'
  | 'create'
  | 'join'
  | 'room'
  | 'checkout'
  | 'confirmation';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

/**
 * Future Swiggy MCP Integration Contract.
 * Mirrors the tool schema a Swiggy MCP Server would expose for restaurant discovery,
 * group cart coordination, payment hold/capture orchestration, and delivery tracking.
 */
export interface ISwiggyCommerceProvider {
  readonly mode: 'mock-local' | 'swiggy-mcp';
  getRestaurants(): Promise<Restaurant[]>;
  getPickupPoints(): Promise<CampusPickupPoint[]>;
  loadGroups(): GroupOrder[];
  saveGroups(groups: GroupOrder[]): void;
  submitConsolidatedGroupOrder(group: GroupOrder): Promise<{
    confirmedAt: number;
    masterDeliveryOtp: string;
    deliveryPartner: DeliveryPartner;
  }>;
  simulateIndividualAuthorisation(params: {
    groupId: string;
    studentId: string;
    foodAmountPaise: number;
    authorisedSharedFeePaise: number;
    method: PaymentMethod;
    methodDetail: string;
  }): Promise<PaymentReceipt>;
}
