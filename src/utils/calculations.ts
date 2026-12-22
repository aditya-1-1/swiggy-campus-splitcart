import type {
  CartItem,
  GroupOrder,
  GroupParticipant,
  PaymentStatus,
  SharedFeeBreakdown,
} from '../types/splitcart';

/**
 * Pure calculation utilities for Swiggy Campus SplitCart.
 * Enforces:
 * - Minimum group size: 3 members
 * - Food-only minimum order target (excludes delivery, platform, packaging fees & taxes)
 * - Exact paise-level shared fee authorisation & capture splitting
 * - Never capturing more than authorised per member
 */

export const MIN_GROUP_SIZE = 3;
export const RESTAURANT_TIMEOUT_MS = 5 * 60 * 1000; // Exactly 5 minutes (Rule 11)
export const PAYMENT_RETRY_WINDOW_MS = 2 * 60 * 1000; // 2-minute retry window for failed payments

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  awaiting_authorisation: 'Awaiting authorisation',
  authorised: 'Authorised',
  payment_failed: 'Payment failed',
  captured: 'Captured',
  released: 'Released',
};

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function formatPaiseINR(paise: number): string {
  const negative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;
  const formattedRupees = rupees.toLocaleString('en-IN');
  const sign = negative ? '-' : '';
  if (remPaise === 0) {
    return `${sign}₹${formattedRupees}`;
  }
  return `${sign}₹${formattedRupees}.${String(remPaise).padStart(2, '0')}`;
}

export function formatINR(amountRupees: number): string {
  return formatPaiseINR(rupeesToPaise(amountRupees));
}

export function calculateItemsTotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

export function calculateItemsCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

/** Food-only subtotal for one participant in INR */
export function calculateParticipantSubtotal(participant: GroupParticipant): number {
  if (participant.cartRemovedAfterFailure) return 0;
  return calculateItemsTotal(participant.items);
}

/** Food-only subtotal for the entire group in INR (strictly excludes fees & taxes — Rule 7) */
export function calculateGroupFoodTotal(group: GroupOrder): number {
  return group.participants.reduce(
    (sum, participant) => sum + calculateParticipantSubtotal(participant),
    0
  );
}

/** Backward-compatible alias for food-only group total */
export function calculateGroupTotal(group: GroupOrder): number {
  return calculateGroupFoodTotal(group);
}

export function calculateGroupItemCount(group: GroupOrder): number {
  return group.participants.reduce(
    (sum, participant) =>
      participant.cartRemovedAfterFailure
        ? sum
        : sum + calculateItemsCount(participant.items),
    0
  );
}

/** Total shared fees (delivery + platform + packaging + taxes) in INR */
export function calculateTotalSharedFees(fees: SharedFeeBreakdown): number {
  return fees.deliveryFee + fees.platformFee + fees.packagingFee + fees.taxes;
}

export function calculateTotalSharedFeesPaise(fees: SharedFeeBreakdown): number {
  return rupeesToPaise(calculateTotalSharedFees(fees));
}

/**
 * Exact paise split of a total across `memberCount` members.
 * Shares always sum to EXACTLY `totalPaise`, differing by at most 1 paise.
 */
export function splitPaiseExact(totalPaise: number, memberCount: number): number[] {
  if (memberCount <= 0) return [];
  const safeTotal = Math.max(0, Math.round(totalPaise));
  const base = Math.floor(safeTotal / memberCount);
  const remainder = safeTotal % memberCount;
  return Array.from({ length: memberCount }, (_, idx) =>
    idx < remainder ? base + 1 : base
  );
}

/**
 * Rule 2 & Rule 8:
 * Maximum shared fee authorisation per member = total shared fees / minGroupSize (3).
 * Uses ceiling in paise so every member's actual split across >= 3 members NEVER exceeds
 * what they authorised, while exact per-member shares for 3 members sum to totalPaise.
 */
export function calculateMaxSharedFeeAuthPaise(
  fees: SharedFeeBreakdown,
  minGroupSize: number = MIN_GROUP_SIZE
): number {
  const effectiveMin = Math.max(MIN_GROUP_SIZE, minGroupSize);
  const totalPaise = calculateTotalSharedFeesPaise(fees);
  return Math.ceil(totalPaise / effectiveMin);
}

/**
 * Returns the exact per-member authorised shared fee in paise when dividing across
 * the minimum group size (3), ensuring shares never exceed maxSharedFeeAuthPaise.
 * When memberIndex is provided and total doesn't divide evenly by 3, every member
 * authorises up to `Math.ceil(totalPaise / 3)` so ANY subset of 3 remaining members
 * can split the exact total in paise without ever exceeding any member's authorisation.
 */
export function calculateActualSharedFeeSharesPaise(
  group: GroupOrder
): Record<string, number> {
  const eligible = getParticipatingPayingMembers(group);
  const count = eligible.length;
  if (count === 0) return {};

  const totalPaise = calculateTotalSharedFeesPaise(group.sharedFees);
  const maxAllowed = calculateMaxSharedFeeAuthPaise(
    group.sharedFees,
    group.minGroupSize
  );
  const rawShares = splitPaiseExact(totalPaise, count);

  const map: Record<string, number> = {};
  eligible.forEach((p, idx) => {
    // Rule 9: Never capture more than the member's authorised shared fee ceiling
    const cap = p.paymentReceipt?.authorisedSharedFeePaise ?? maxAllowed;
    map[p.studentId] = Math.min(rawShares[idx], cap);
  });
  return map;
}

/** Active members who have food items and have not been removed after payment failure */
export function getActiveMembersWithItems(group: GroupOrder): GroupParticipant[] {
  return group.participants.filter(
    (p) => !p.cartRemovedAfterFailure && calculateParticipantSubtotal(p) > 0
  );
}

/** Members participating in the final fee split (active with items, excluding failed/removed/released) */
export function getParticipatingPayingMembers(group: GroupOrder): GroupParticipant[] {
  const active = getActiveMembersWithItems(group);
  if (group.status === 'open') {
    return active;
  }
  const nonFailed = active.filter((p) => p.paymentStatus !== 'payment_failed');
  return nonFailed;
}

export function calculateTargetProgress(
  foodTotal: number,
  targetAmount: number
): {
  percentage: number;
  remaining: number;
  isReached: boolean;
} {
  if (targetAmount <= 0) {
    return { percentage: 100, remaining: 0, isReached: true };
  }
  const remaining = Math.max(0, targetAmount - foodTotal);
  const percentage = Math.min(100, Math.round((foodTotal / targetAmount) * 100));
  return {
    percentage,
    remaining,
    isReached: foodTotal >= targetAmount,
  };
}

/**
 * Rules 1, 5, 7, 13:
 * Validates all preconditions required before locking carts:
 * 1. At least 3 members with food items
 * 2. Food-only total >= minimum order target
 * 3. Receiver selected & accepted AND Backup selected & accepted (distinct students)
 */
export function canLockGroupCarts(group: GroupOrder): {
  canLock: boolean;
  reasons: string[];
  checks: {
    hasMinMembers: boolean;
    hasFoodTarget: boolean;
    hasAcceptedReceiver: boolean;
    hasAcceptedBackup: boolean;
  };
} {
  const activeMembers = getActiveMembersWithItems(group);
  const foodTotal = calculateGroupFoodTotal(group);
  const minSize = Math.max(MIN_GROUP_SIZE, group.minGroupSize || MIN_GROUP_SIZE);

  const hasMinMembers = activeMembers.length >= minSize;
  const hasFoodTarget = foodTotal >= group.targetAmount;
  const hasAcceptedReceiver = Boolean(
    group.receiverStudentId &&
      group.receiverAccepted &&
      group.participants.some((p) => p.studentId === group.receiverStudentId)
  );
  const hasAcceptedBackup = Boolean(
    group.backupStudentId &&
      group.backupAccepted &&
      group.backupStudentId !== group.receiverStudentId &&
      group.participants.some((p) => p.studentId === group.backupStudentId)
  );

  const reasons: string[] = [];
  if (group.status !== 'open') {
    reasons.push('Carts are already locked or closed.');
  }
  if (!hasMinMembers) {
    reasons.push(
      `Need at least ${minSize} members with food items (${activeMembers.length}/${minSize}).`
    );
  }
  if (!hasFoodTarget) {
    reasons.push(
      `Food-only total is ${formatINR(foodTotal)}; add ${formatINR(
        group.targetAmount - foodTotal
      )} more food to reach ${formatINR(group.targetAmount)}.`
    );
  }
  if (!hasAcceptedReceiver) {
    reasons.push('A Receiver must be selected and accept their role before locking.');
  }
  if (!hasAcceptedBackup) {
    reasons.push(
      'A Backup receiver (different from Receiver) must be selected and accept their role before locking.'
    );
  }

  return {
    canLock: group.status === 'open' && reasons.length === 0,
    reasons,
    checks: {
      hasMinMembers,
      hasFoodTarget,
      hasAcceptedReceiver,
      hasAcceptedBackup,
    },
  };
}

export function calculatePaymentSummary(group: GroupOrder): {
  activeMembersCount: number;
  authorisedCount: number;
  capturedCount: number;
  failedCount: number;
  releasedCount: number;
  awaitingCount: number;
  totalAuthorisedPaise: number;
  totalCapturedPaise: number;
  authorisedFoodTotal: number;
  allActiveAuthorised: boolean;
  hasAnyFailed: boolean;
} {
  let activeMembersCount = 0;
  let authorisedCount = 0;
  let capturedCount = 0;
  let failedCount = 0;
  let releasedCount = 0;
  let awaitingCount = 0;
  let totalAuthorisedPaise = 0;
  let totalCapturedPaise = 0;
  let authorisedFoodTotal = 0;

  for (const p of group.participants) {
    const foodSub = calculateParticipantSubtotal(p);
    if (!p.cartRemovedAfterFailure && foodSub > 0) {
      activeMembersCount += 1;
    }

    if (p.paymentStatus === 'authorised') {
      authorisedCount += 1;
      authorisedFoodTotal += foodSub;
      totalAuthorisedPaise += p.paymentReceipt?.authorisedTotalPaise ?? 0;
    } else if (p.paymentStatus === 'captured') {
      capturedCount += 1;
      authorisedFoodTotal += foodSub;
      totalAuthorisedPaise += p.paymentReceipt?.authorisedTotalPaise ?? 0;
      totalCapturedPaise += p.paymentReceipt?.capturedTotalPaise ?? 0;
    } else if (p.paymentStatus === 'payment_failed') {
      failedCount += 1;
    } else if (p.paymentStatus === 'released') {
      releasedCount += 1;
    } else if (foodSub > 0) {
      awaitingCount += 1;
    }
  }

  return {
    activeMembersCount,
    authorisedCount,
    capturedCount,
    failedCount,
    releasedCount,
    awaitingCount,
    totalAuthorisedPaise,
    totalCapturedPaise,
    authorisedFoodTotal,
    allActiveAuthorised:
      activeMembersCount >= MIN_GROUP_SIZE &&
      authorisedCount === activeMembersCount &&
      awaitingCount === 0 &&
      failedCount === 0,
    hasAnyFailed: failedCount > 0,
  };
}

/**
 * Rules 4 & 6:
 * After payment failure retry expires and unpaid carts are removed, recheck BOTH:
 * 1. At least 3 authorised/paid members remain.
 * 2. Food-only order total >= minimum food target.
 */
export function evaluatePostFailureValidity(group: GroupOrder): {
  isValid: boolean;
  remainingAuthorisedCount: number;
  remainingFoodTotal: number;
  meetsMinMembers: boolean;
  meetsFoodTarget: boolean;
  cancellationReason: string | null;
} {
  const minSize = Math.max(MIN_GROUP_SIZE, group.minGroupSize || MIN_GROUP_SIZE);
  const remainingAuthorised = group.participants.filter(
    (p) =>
      !p.cartRemovedAfterFailure &&
      p.paymentStatus === 'authorised' &&
      calculateParticipantSubtotal(p) > 0
  );
  const remainingAuthorisedCount = remainingAuthorised.length;
  const remainingFoodTotal = remainingAuthorised.reduce(
    (sum, p) => sum + calculateParticipantSubtotal(p),
    0
  );

  const meetsMinMembers = remainingAuthorisedCount >= minSize;
  const meetsFoodTarget = remainingFoodTotal >= group.targetAmount;

  if (!meetsMinMembers && !meetsFoodTarget) {
    return {
      isValid: false,
      remainingAuthorisedCount,
      remainingFoodTotal,
      meetsMinMembers,
      meetsFoodTarget,
      cancellationReason: `Only ${remainingAuthorisedCount} paid member(s) remained (min ${minSize}) and food-only total dropped to ${formatINR(
        remainingFoodTotal
      )} (min ${formatINR(group.targetAmount)}). All authorisations released.`,
    };
  }
  if (!meetsMinMembers) {
    return {
      isValid: false,
      remainingAuthorisedCount,
      remainingFoodTotal,
      meetsMinMembers,
      meetsFoodTarget,
      cancellationReason: `Only ${remainingAuthorisedCount} paid member(s) remained after payment failure (minimum ${minSize} required). All authorisations released.`,
    };
  }
  if (!meetsFoodTarget) {
    return {
      isValid: false,
      remainingAuthorisedCount,
      remainingFoodTotal,
      meetsMinMembers,
      meetsFoodTarget,
      cancellationReason: `Food-only total dropped to ${formatINR(
        remainingFoodTotal
      )} after unpaid cart removal, below the ${formatINR(
        group.targetAmount
      )} minimum food target. All authorisations released.`,
    };
  }

  return {
    isValid: true,
    remainingAuthorisedCount,
    remainingFoodTotal,
    meetsMinMembers,
    meetsFoodTarget,
    cancellationReason: null,
  };
}

/**
 * Checks whether a locked group can be sent to the restaurant for acceptance.
 */
export function canSubmitToRestaurant(group: GroupOrder): {
  canSubmit: boolean;
  reason: string | null;
} {
  if (group.status !== 'locked') {
    return { canSubmit: false, reason: 'Group must be in locked authorisation stage.' };
  }
  const summary = calculatePaymentSummary(group);
  const foodTotal = calculateGroupFoodTotal(group);
  const minSize = Math.max(MIN_GROUP_SIZE, group.minGroupSize || MIN_GROUP_SIZE);

  if (summary.hasAnyFailed && !group.retryWindowProcessed) {
    return {
      canSubmit: false,
      reason: 'Resolve failed payment (retry or expire retry window) before sending to restaurant.',
    };
  }
  if (summary.awaitingCount > 0) {
    return {
      canSubmit: false,
      reason: `Waiting for ${summary.awaitingCount} member${
        summary.awaitingCount > 1 ? 's' : ''
      } to authorise payment.`,
    };
  }
  if (summary.authorisedCount < minSize) {
    return {
      canSubmit: false,
      reason: `At least ${minSize} authorised members are required (${summary.authorisedCount}/${minSize}).`,
    };
  }
  if (foodTotal < group.targetAmount) {
    return {
      canSubmit: false,
      reason: `Food-only total ${formatINR(foodTotal)} is below minimum target ${formatINR(
        group.targetAmount
      )}.`,
    };
  }
  return { canSubmit: true, reason: null };
}

/**
 * Rule 14: Determines whether `viewerStudentId` is allowed to see the Master Delivery OTP.
 * - Receiver sees it unless Backup has taken over.
 * - Backup sees it ONLY after explicitly taking over (`backupTookOver === true`).
 * - Other students never see the Master Delivery OTP (they use their own individual pickup code).
 */
export function canViewMasterDeliveryOtp(
  group: GroupOrder,
  viewerStudentId: string
): boolean {
  if (!group.masterDeliveryOtp) return false;
  if (group.backupTookOver) {
    return viewerStudentId === group.backupStudentId;
  }
  return viewerStudentId === group.receiverStudentId;
}

export function calculateSoloSavings(
  soloDeliveryFee: number,
  participantsCount: number,
  sharedDeliveryFee: number = 0
): number {
  if (participantsCount <= 0) return 0;
  return Math.max(0, soloDeliveryFee * participantsCount - sharedDeliveryFee);
}

export function formatCountdown(
  expiresAt: number,
  now: number = Date.now()
): {
  formatted: string;
  remainingMs: number;
  isExpired: boolean;
  isUrgent: boolean;
} {
  const remainingMs = Math.max(0, expiresAt - now);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return {
    formatted,
    remainingMs,
    isExpired: remainingMs <= 0,
    isUrgent: remainingMs > 0 && remainingMs <= 2 * 60 * 1000,
  };
}

export function generateInviteCode(prefix: string = 'SWG'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const cleanPrefix = prefix
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  return `${cleanPrefix}-${suffix}`;
}

export function generateIndividualPickupCode(name: string, index: number): string {
  const initial = (name.trim()[0] || 'S').toUpperCase();
  const num = String(100 + ((index * 37 + Math.floor(Math.random() * 800)) % 900));
  return `PK-${initial}${num}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
