import { describe, expect, it } from 'vitest';
import type { GroupOrder, SharedFeeBreakdown } from '../types/splitcart';
import {
  calculateActualSharedFeeSharesPaise,
  calculateGroupFoodTotal,
  calculateMaxSharedFeeAuthPaise,
  calculateParticipantSubtotal,
  calculatePaymentSummary,
  calculateTotalSharedFeesPaise,
  canLockGroupCarts,
  canViewMasterDeliveryOtp,
  evaluatePostFailureValidity,
  formatPaiseINR,
  MIN_GROUP_SIZE,
  RESTAURANT_TIMEOUT_MS,
  splitPaiseExact,
} from './calculations';

const FEES_60: SharedFeeBreakdown = {
  deliveryFee: 35,
  platformFee: 10,
  packagingFee: 10,
  taxes: 5,
};

function makeDemo2Group(): GroupOrder {
  return {
    id: 'grp-demo2',
    inviteCode: 'DEMO-FAIL',
    restaurantId: 'rest-chai-point',
    pickupPointId: 'pickup-hostel-b',
    targetAmount: 150,
    minGroupSize: 3,
    sharedFees: FEES_60,
    createdByStudentId: 'stu-a',
    createdAt: 1_700_000_000_000,
    expiresAt: 1_700_000_900_000,
    status: 'open',
    receiverStudentId: 'stu-a',
    receiverAccepted: true,
    backupStudentId: 'stu-b',
    backupAccepted: true,
    backupTookOver: false,
    participants: [
      {
        studentId: 'stu-a',
        name: 'Student A',
        hostel: 'Block B',
        avatarColor: '#2563EB',
        isHost: true,
        joinedAt: 1_700_000_000_000,
        paymentStatus: 'awaiting_authorisation',
        items: [{ menuItemId: 'm1', name: 'Chai + Samosa', price: 50, quantity: 1, image: '', dietary: 'veg' }],
      },
      {
        studentId: 'stu-b',
        name: 'Student B',
        hostel: 'Block C',
        avatarColor: '#059669',
        isHost: false,
        joinedAt: 1_700_000_010_000,
        paymentStatus: 'awaiting_authorisation',
        items: [{ menuItemId: 'm2', name: 'Punjabi Samosa', price: 40, quantity: 1, image: '', dietary: 'veg' }],
      },
      {
        studentId: 'stu-c',
        name: 'Student C',
        hostel: 'Block A',
        avatarColor: '#7C3AED',
        isHost: false,
        joinedAt: 1_700_000_020_000,
        paymentStatus: 'awaiting_authorisation',
        items: [{ menuItemId: 'm3', name: 'Bun Maska', price: 35, quantity: 1, image: '', dietary: 'veg' }],
      },
      {
        studentId: 'stu-d',
        name: 'Student D',
        hostel: 'Block B',
        avatarColor: '#FC8019',
        isHost: false,
        joinedAt: 1_700_000_030_000,
        paymentStatus: 'awaiting_authorisation',
        items: [{ menuItemId: 'm4', name: 'Iced Tea', price: 45, quantity: 1, image: '', dietary: 'veg' }],
      },
    ],
  };
}

describe('SplitCart Final Business Rules Engine', () => {
  it('enforces minimum group size of 3 and exact 5-minute restaurant timeout', () => {
    expect(MIN_GROUP_SIZE).toBe(3);
    expect(RESTAURANT_TIMEOUT_MS).toBe(300_000);
  });

  it('computes ₹60 shared fee authorisation (₹20 max) and captures ₹15 for 4 members or ₹20 for 3 members (Rule 3)', () => {
    expect(calculateTotalSharedFeesPaise(FEES_60)).toBe(6000);
    expect(calculateMaxSharedFeeAuthPaise(FEES_60, 3)).toBe(2000); // ₹20.00 max

    const group4 = makeDemo2Group();
    const shares4 = calculateActualSharedFeeSharesPaise(group4);
    expect(Object.values(shares4)).toEqual([1500, 1500, 1500, 1500]); // ₹15 each

    // Drop to 3 participating members
    const group3: GroupOrder = {
      ...group4,
      status: 'locked',
      participants: group4.participants.map((p) =>
        p.studentId === 'stu-d'
          ? { ...p, paymentStatus: 'payment_failed', cartRemovedAfterFailure: true }
          : { ...p, paymentStatus: 'authorised' }
      ),
    };
    const shares3 = calculateActualSharedFeeSharesPaise(group3);
    expect(Object.values(shares3)).toEqual([2000, 2000, 2000]); // ₹20 each
  });

  it('splits uneven shared fees in exact paise without ever exceeding authorised max (Rules 8 & 9)', () => {
    const fees50: SharedFeeBreakdown = {
      deliveryFee: 30,
      platformFee: 8,
      packagingFee: 7,
      taxes: 5,
    }; // ₹50 = 5000 paise
    const maxAuth = calculateMaxSharedFeeAuthPaise(fees50, 3);
    expect(maxAuth).toBe(1667); // ₹16.67

    const split3 = splitPaiseExact(5000, 3);
    expect(split3).toEqual([1667, 1667, 1666]);
    expect(split3.reduce((a, b) => a + b, 0)).toBe(5000);
    expect(split3.every((s) => s <= maxAuth)).toBe(true);

    const split4 = splitPaiseExact(5000, 4);
    expect(split4).toEqual([1250, 1250, 1250, 1250]);
    expect(split4.reduce((a, b) => a + b, 0)).toBe(5000);
    expect(split4.every((s) => s <= maxAuth)).toBe(true);
    expect(formatPaiseINR(1667)).toBe('₹16.67');
    expect(formatPaiseINR(1500)).toBe('₹15');
  });

  it('excludes shared fees & taxes from minimum order target check (Rule 7) and requires Receiver & Backup acceptance before lock (Rule 13)', () => {
    const group = makeDemo2Group();
    expect(calculateGroupFoodTotal(group)).toBe(170);
    expect(canLockGroupCarts(group).canLock).toBe(true);

    // If backup hasn't accepted, locking is blocked
    const unacceptedBackup = { ...group, backupAccepted: false };
    expect(canLockGroupCarts(unacceptedBackup).canLock).toBe(false);

    // If only 2 members with items, locking is blocked even if food total >= 150
    const twoMembersOnly: GroupOrder = {
      ...group,
      participants: [
        { ...group.participants[0], items: [{ menuItemId: 'x', name: 'Big Meal', price: 100, quantity: 1, image: '', dietary: 'veg' }] },
        { ...group.participants[1], items: [{ menuItemId: 'y', name: 'Meal', price: 80, quantity: 1, image: '', dietary: 'veg' }] },
      ],
    };
    expect(calculateGroupFoodTotal(twoMembersOnly)).toBe(180);
    expect(canLockGroupCarts(twoMembersOnly).canLock).toBe(false);

    // Food total ₹125 + ₹60 fees = ₹185 gross, but food-only is < ₹150 so lock MUST fail
    const underFoodTarget: GroupOrder = {
      ...group,
      participants: group.participants.slice(0, 3), // 50 + 40 + 35 = 125
    };
    expect(calculateGroupFoodTotal(underFoodTarget)).toBe(125);
    expect(canLockGroupCarts(underFoodTarget).canLock).toBe(false);
  });

  it('verifies DEMO 2 exact sequence: A(50)+B(40)+C(35)+D(45)=170 -> D fails & removed -> 3 remain, food=125 < 150 -> cancel & release A,B,C, keep D failed, ₹0 captured', () => {
    const group = makeDemo2Group();
    expect(calculateGroupFoodTotal(group)).toBe(170);

    // Lock, A/B/C authorise, D fails and retry expires removing D's unpaid cart
    const afterExpiry: GroupOrder = {
      ...group,
      status: 'locked',
      participants: group.participants.map((p) =>
        p.studentId === 'stu-d'
          ? {
              ...p,
              paymentStatus: 'payment_failed',
              cartRemovedAfterFailure: true,
              removedCartFoodValue: 45,
            }
          : {
              ...p,
              paymentStatus: 'authorised',
              paymentReceipt: {
                transactionId: `AUTH-${p.studentId}`,
                method: 'upi',
                methodDetail: 'test@upi',
                foodAmountPaise: calculateParticipantSubtotal(p) * 100,
                authorisedSharedFeePaise: 2000,
                authorisedTotalPaise: calculateParticipantSubtotal(p) * 100 + 2000,
                authorisedAt: 1_700_000_050_000,
              },
            }
      ),
    };

    const evalResult = evaluatePostFailureValidity(afterExpiry);
    expect(evalResult.remainingAuthorisedCount).toBe(3);
    expect(evalResult.meetsMinMembers).toBe(true); // 3 members remain -> passes
    expect(evalResult.remainingFoodTotal).toBe(125); // 50 + 40 + 35 = 125
    expect(evalResult.meetsFoodTarget).toBe(false); // 125 < 150 -> fails
    expect(evalResult.isValid).toBe(false);

    // Final cancelled state after releasing A, B, C and preserving D as payment_failed
    const cancelled: GroupOrder = {
      ...afterExpiry,
      status: 'cancelled',
      cancellationReason: evalResult.cancellationReason ?? undefined,
      participants: afterExpiry.participants.map((p) =>
        p.paymentStatus === 'authorised' ? { ...p, paymentStatus: 'released' } : p
      ),
    };
    const summary = calculatePaymentSummary(cancelled);
    expect(cancelled.status).toBe('cancelled');
    expect(summary.releasedCount).toBe(3);
    expect(summary.failedCount).toBe(1);
    expect(summary.totalCapturedPaise).toBe(0);
  });

  it('restricts Master Delivery OTP to Receiver and exposes it to Backup ONLY after takeover (Rule 14)', () => {
    const confirmed: GroupOrder = {
      ...makeDemo2Group(),
      status: 'confirmed',
      masterDeliveryOtp: '4829',
      backupTookOver: false,
    };

    expect(canViewMasterDeliveryOtp(confirmed, 'stu-a')).toBe(true); // Receiver
    expect(canViewMasterDeliveryOtp(confirmed, 'stu-b')).toBe(false); // Backup before takeover
    expect(canViewMasterDeliveryOtp(confirmed, 'stu-c')).toBe(false); // Regular student

    const afterTakeover: GroupOrder = { ...confirmed, backupTookOver: true };
    expect(canViewMasterDeliveryOtp(afterTakeover, 'stu-b')).toBe(true); // Backup after takeover
    expect(canViewMasterDeliveryOtp(afterTakeover, 'stu-a')).toBe(false); // Original receiver handed off
    expect(canViewMasterDeliveryOtp(afterTakeover, 'stu-c')).toBe(false);
  });
});
