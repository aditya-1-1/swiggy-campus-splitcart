import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  EyeOff,
  FastForward,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  PackageCheck,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useSplitCart } from '../../context/SplitCartContext';
import type { GroupStatus } from '../../types/splitcart';
import {
  calculateActualSharedFeeSharesPaise,
  calculateGroupFoodTotal,
  calculateGroupItemCount,
  calculateMaxSharedFeeAuthPaise,
  calculateParticipantSubtotal,
  calculatePaymentSummary,
  calculateTotalSharedFees,
  canSubmitToRestaurant,
  canViewMasterDeliveryOtp,
  formatCountdown,
  formatINR,
  formatPaiseINR,
  getActiveMembersWithItems,
  getInitials,
  MIN_GROUP_SIZE,
  rupeesToPaise,
} from '../../utils/calculations';
import { FoodImage } from '../FoodImage';
import { PaymentStatusBadge } from '../PaymentStatusBadge';
import { ProgressMeter } from '../ProgressMeter';

const DELIVERY_STAGES: {
  status: GroupStatus;
  title: string;
  subtitle: string;
  etaLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    status: 'confirmed',
    title: 'Consolidated Order Confirmed & Captured',
    subtitle: 'Restaurant accepted & actual payable amounts captured per member.',
    etaLabel: '22 mins',
    icon: CheckCircle2,
  },
  {
    status: 'preparing',
    title: 'Kitchen Preparing Labeled Student Packs',
    subtitle: 'Each student’s meal is bagged separately with their pickup code.',
    etaLabel: '15 mins',
    icon: ChefHat,
  },
  {
    status: 'out_for_delivery',
    title: 'Out for Consolidated Campus Delivery',
    subtitle: 'Swiggy partner heading straight to your common campus pickup point.',
    etaLabel: '6 mins',
    icon: Bike,
  },
  {
    status: 'delivered',
    title: 'Arrived at Common Campus Pickup Point',
    subtitle: 'Receiver hands over Master OTP; students collect using individual pickup codes.',
    etaLabel: 'Arrived',
    icon: PackageCheck,
  },
];

export const OrderConfirmationScreen: React.FC = () => {
  const {
    activeGroup,
    currentStudent,
    students,
    now,
    navigate,
    selectStudent,
    simulateRemainingAuthorisations,
    expireRetryWindow,
    submitToRestaurant,
    respondAsRestaurant,
    advanceDeliveryStage,
    takeOverAsBackup,
    markStudentCollected,
    getRestaurantById,
    getPickupPointById,
  } = useSplitCart();

  const [isSimulatingPeers, setIsSimulatingPeers] = useState(false);
  const [isResponding, setIsResponding] = useState(false);

  if (!activeGroup) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-[#1C1C1C]">No group order selected</h1>
        <button
          onClick={() => navigate('dashboard')}
          className="px-5 py-2.5 rounded-xl bg-[#FC8019] text-white text-sm font-bold"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const restaurant = getRestaurantById(activeGroup.restaurantId);
  const pickup = getPickupPointById(activeGroup.pickupPointId);
  const foodTotal = calculateGroupFoodTotal(activeGroup);
  const itemCount = calculateGroupItemCount(activeGroup);
  const activeMembers = getActiveMembersWithItems(activeGroup);
  const paymentSummary = calculatePaymentSummary(activeGroup);
  const restaurantCheck = canSubmitToRestaurant(activeGroup);

  const totalSharedFees = calculateTotalSharedFees(activeGroup.sharedFees);
  const maxFeeHoldPaise = calculateMaxSharedFeeAuthPaise(
    activeGroup.sharedFees,
    activeGroup.minGroupSize
  );
  const actualFeeShares = calculateActualSharedFeeSharesPaise(activeGroup);

  const isConfirmedFlow = [
    'confirmed',
    'preparing',
    'out_for_delivery',
    'delivered',
  ].includes(activeGroup.status);
  const isAwaitingRestaurant = activeGroup.status === 'awaiting_restaurant';
  const isCancelled = activeGroup.status === 'cancelled';
  const isLocked = activeGroup.status === 'locked';

  const currentStageIndex = DELIVERY_STAGES.findIndex(
    (s) => s.status === activeGroup.status
  );

  const restaurantCountdown = activeGroup.restaurantResponseDeadlineAt
    ? formatCountdown(activeGroup.restaurantResponseDeadlineAt, now)
    : null;
  const retryCountdown = activeGroup.retryWindowExpiresAt
    ? formatCountdown(activeGroup.retryWindowExpiresAt, now)
    : null;

  const receiver = activeGroup.participants.find(
    (p) => p.studentId === activeGroup.receiverStudentId
  );
  const backup = activeGroup.participants.find(
    (p) => p.studentId === activeGroup.backupStudentId
  );
  const viewerCanSeeMasterOtp = canViewMasterDeliveryOtp(activeGroup, currentStudent.id);
  const isViewerBackup = activeGroup.backupStudentId === currentStudent.id;
  const isViewerReceiver = activeGroup.receiverStudentId === currentStudent.id;

  const handleSimulatePeers = async () => {
    setIsSimulatingPeers(true);
    await simulateRemainingAuthorisations(activeGroup.id);
    setIsSimulatingPeers(false);
  };

  const handleRestaurantAction = async (decision: 'accept' | 'reject' | 'timeout') => {
    setIsResponding(true);
    await respondAsRestaurant(activeGroup.id, decision);
    setIsResponding(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-20 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            onClick={() =>
              navigate(
                isConfirmedFlow || isCancelled ? 'dashboard' : 'room',
                isConfirmedFlow || isCancelled ? null : activeGroup.id
              )
            }
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#686B78] hover:text-[#1C1C1C] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isConfirmedFlow || isCancelled ? 'Back to Campus Dashboard' : 'Back to Group Room'}
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1C1C]">
              {isCancelled
                ? 'Group Order Cancelled'
                : isAwaitingRestaurant
                  ? 'Awaiting Restaurant Response'
                  : isConfirmedFlow
                    ? 'Consolidated Order Confirmed'
                    : 'Group Order Confirmation'}
            </h1>
            <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-orange-50 text-[#C85A00] border border-orange-200">
              {activeGroup.inviteCode}
            </span>
          </div>
          <p className="text-sm text-[#686B78] mt-1">
            {restaurant?.name} • {activeMembers.length} active members • {itemCount} food items
          </p>
        </div>

        {/* Status Pill */}
        <div>
          {isCancelled ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-extrabold">
              <XCircle className="w-4 h-4" />
              Group Status: Cancelled
            </span>
          ) : isAwaitingRestaurant && restaurantCountdown ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold tabular-nums">
              <Clock className="w-4 h-4 text-amber-600" />
              Restaurant Timer: {restaurantCountdown.formatted}
            </span>
          ) : isConfirmedFlow ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
              <CheckCircle2 className="w-4 h-4" />
              Confirmed &amp; Captured
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-extrabold">
              <Lock className="w-4 h-4" />
              {activeGroup.status === 'open' ? 'Open (Not Locked)' : 'Carts Locked'}
            </span>
          )}
        </div>
      </div>

      {/* Top Financial & Rule Summary */}
      <div className="bg-white rounded-2xl border border-gray-150 shadow-sm p-5 sm:p-6 space-y-5">
        <div className="grid sm:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-[#FAFAFB] border border-gray-100">
            <p className="text-xs font-bold text-[#686B78]">Food-Only Total</p>
            <p className="text-2xl font-extrabold text-[#1C1C1C] mt-1">
              {formatINR(foodTotal)}
            </p>
            <p className="text-[11px] font-semibold mt-1 text-[#535665]">
              Target: {formatINR(activeGroup.targetAmount)} (excl. fees)
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FAFAFB] border border-gray-100">
            <p className="text-xs font-bold text-[#686B78]">Shared Fees Split</p>
            <p className="text-2xl font-extrabold text-[#1C1C1C] mt-1">
              {formatINR(totalSharedFees)}
            </p>
            <p className="text-[11px] font-semibold mt-1 text-[#535665]">
              Max hold {formatPaiseINR(maxFeeHoldPaise)}/member (÷ 3)
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FAFAFB] border border-gray-100">
            <p className="text-xs font-bold text-[#686B78]">Active Members</p>
            <p className="text-2xl font-extrabold text-[#1C1C1C] mt-1">
              {activeMembers.length} / {MIN_GROUP_SIZE} min
            </p>
            <p className="text-[11px] font-semibold mt-1 text-[#535665]">
              {paymentSummary.authorisedCount} auth • {paymentSummary.capturedCount} captured
            </p>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              isCancelled
                ? 'bg-red-50/70 border-red-200'
                : 'bg-emerald-50/70 border-emerald-200/70'
            }`}
          >
            <p
              className={`text-xs font-bold ${
                isCancelled ? 'text-red-800' : 'text-emerald-800'
              }`}
            >
              Total Captured
            </p>
            <p
              className={`text-2xl font-extrabold mt-1 ${
                isCancelled ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {formatPaiseINR(paymentSummary.totalCapturedPaise)}
            </p>
            <p
              className={`text-[11px] font-semibold mt-1 ${
                isCancelled ? 'text-red-700/90' : 'text-emerald-800/80'
              }`}
            >
              {isCancelled
                ? 'All authorisations released'
                : isConfirmedFlow
                  ? 'Exact paise split captured'
                  : 'Held only — not captured yet'}
            </p>
          </div>
        </div>

        <ProgressMeter
          currentTotal={foodTotal}
          targetAmount={activeGroup.targetAmount}
          labelSuffix="food-only target"
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Stage-Specific Workflow */}
        <div className="lg:col-span-7 space-y-5">
          {/* STAGE 1: Open -> Remind to lock */}
          {activeGroup.status === 'open' && (
            <section className="bg-white rounded-2xl border border-gray-150 shadow-sm p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-[#1C1C1C]">
                Carts Are Still Open
              </h2>
              <p className="text-xs text-[#686B78]">
                Assign and accept Receiver + Backup roles, ensure at least 3 members and food-only
                target ({formatINR(activeGroup.targetAmount)}) are met, and lock carts in the Group
                Room before payment authorisation.
              </p>
              <button
                onClick={() => navigate('room', activeGroup.id)}
                className="px-5 py-3 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-sm font-bold"
              >
                Return to Group Room to Lock Carts
              </button>
            </section>
          )}

          {/* STAGE 2: Locked -> Authorisations & Retry Window -> Submit to Restaurant */}
          {isLocked && (
            <section className="bg-white rounded-2xl border border-gray-150 shadow-sm p-6 space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-[#1C1C1C]">
                  Payment Authorisation &amp; Restaurant Dispatch
                </h2>
                <p className="text-xs text-[#686B78] mt-1">
                  Once all participating members authorise their holds, submit the consolidated
                  order to the restaurant (5-minute acceptance window).
                </p>
              </div>

              {paymentSummary.hasAnyFailed && !activeGroup.retryWindowProcessed && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-red-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      Payment Failed — Retry Window Open
                    </span>
                    {retryCountdown && (
                      <span className="font-mono text-xs font-extrabold text-red-700">
                        {retryCountdown.formatted}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-red-800">
                    When retry expires, unpaid carts are removed and both minimum group size (3)
                    and food-only target ({formatINR(activeGroup.targetAmount)}) are rechecked.
                  </p>
                  <button
                    onClick={() => expireRetryWindow(activeGroup.id)}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                  >
                    Expire Retry Window &amp; Recheck Rules (Demo)
                  </button>
                </div>
              )}

              {paymentSummary.awaitingCount > 0 && (
                <div className="rounded-xl bg-[#FAFAFB] border border-dashed border-gray-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-[#535665]">
                    <Sparkles className="w-4 h-4 text-[#FC8019] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#1C1C1C]">Demo Helper:</strong> Authorise remaining
                      awaiting members individually.
                    </span>
                  </div>
                  <button
                    onClick={handleSimulatePeers}
                    disabled={isSimulatingPeers}
                    className="px-3.5 py-2 rounded-xl bg-white border border-gray-300 hover:border-[#FC8019] text-xs font-bold text-[#1C1C1C] shrink-0"
                  >
                    {isSimulatingPeers ? 'Authorising...' : 'Simulate Remaining Authorisations'}
                  </button>
                </div>
              )}

              <button
                onClick={() => submitToRestaurant(activeGroup.id)}
                disabled={!restaurantCheck.canSubmit}
                className="w-full py-4 px-5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] disabled:bg-gray-200 disabled:text-gray-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Send className="w-4 h-4" />
                Submit to Restaurant (Start 5:00 Timeout)
              </button>
              {!restaurantCheck.canSubmit && restaurantCheck.reason && (
                <p className="text-xs text-center text-[#686B78] font-medium">
                  {restaurantCheck.reason}
                </p>
              )}
            </section>
          )}

          {/* STAGE 3: Awaiting Restaurant (Rule 11 & Rule 12 — Exact 5:00 Timeout & Demo Buttons) */}
          {isAwaitingRestaurant && (
            <section className="bg-white rounded-2xl border-2 border-amber-300 shadow-sm p-6 space-y-5 animate-subtle-pop">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                      Exact 5-Minute Restaurant Response Window
                    </p>
                    <h2 className="text-xl font-extrabold text-[#1C1C1C]">
                      Waiting for {restaurant?.name} to respond
                    </h2>
                    <p className="text-xs text-[#686B78] mt-1">
                      Payments are currently <strong>Authorised</strong> (held). Accepting captures
                      exact actual shares; rejecting or timing out releases every authorisation.
                    </p>
                  </div>
                </div>
                {restaurantCountdown && (
                  <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-center shrink-0">
                    <p className="text-[10px] font-extrabold uppercase text-amber-700">
                      Timeout In
                    </p>
                    <p className="font-mono text-2xl font-extrabold text-amber-900 tabular-nums">
                      {restaurantCountdown.formatted}
                    </p>
                  </div>
                )}
              </div>

              {/* Exact Capture Preview */}
              <div className="rounded-xl bg-[#FAFAFB] border border-gray-150 p-4 text-xs space-y-1.5">
                <p className="font-extrabold text-[#1C1C1C]">
                  On Acceptance — Exact Paise Capture Breakdown ({activeMembers.length} members):
                </p>
                {activeMembers.map((m) => {
                  const foodP = rupeesToPaise(calculateParticipantSubtotal(m));
                  const feeP = actualFeeShares[m.studentId] ?? 0;
                  const maxFeeP =
                    m.paymentReceipt?.authorisedSharedFeePaise ?? maxFeeHoldPaise;
                  return (
                    <div key={m.studentId} className="flex justify-between text-[#535665]">
                      <span>{m.name}</span>
                      <span>
                        Food {formatPaiseINR(foodP)} +{' '}
                        <strong className="text-emerald-700">{formatPaiseINR(feeP)}</strong> fee
                        (auth max {formatPaiseINR(maxFeeP)}) ={' '}
                        <strong className="text-[#1C1C1C]">
                          {formatPaiseINR(foodP + feeP)}
                        </strong>
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Rule 12: Demo-only Restaurant Response Buttons */}
              <div className="pt-2 border-t border-gray-100 space-y-2.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#686B78]">
                  Demo-Only Restaurant Response Controls
                </p>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <button
                    onClick={() => handleRestaurantAction('accept')}
                    disabled={isResponding}
                    className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                  >
                    {isResponding ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    Accept
                  </button>
                  <button
                    onClick={() => handleRestaurantAction('reject')}
                    disabled={isResponding}
                    className="py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </button>
                  <button
                    onClick={() => handleRestaurantAction('timeout')}
                    disabled={isResponding}
                    className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:bg-slate-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Clock className="w-4 h-4" />
                    Simulate timeout
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* STAGE 4: Cancelled State (DEMO 2 / Restaurant Reject / Timeout) */}
          {isCancelled && (
            <section className="bg-white rounded-2xl border-2 border-red-200 shadow-sm p-6 space-y-5 animate-subtle-pop">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <XCircle className="w-7 h-7" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-700">
                    Group Status: Cancelled
                  </span>
                  <h2 className="text-xl font-extrabold text-[#1C1C1C]">
                    {activeGroup.restaurantResponse === 'timeout'
                      ? "Restaurant didn't respond"
                      : activeGroup.restaurantResponse === 'rejected'
                        ? 'Restaurant rejected the order'
                        : 'Group Cancelled After Rule Recheck'}
                  </h2>
                  <p className="text-xs text-[#535665] mt-1 leading-relaxed">
                    {activeGroup.cancellationReason}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAFAFB] border border-gray-150 p-4 grid sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <p className="text-[#686B78]">Group Status</p>
                  <p className="font-extrabold text-red-700 text-sm mt-0.5">Cancelled</p>
                </div>
                <div>
                  <p className="text-[#686B78]">Authorisations Released</p>
                  <p className="font-extrabold text-[#1C1C1C] text-sm mt-0.5">
                    {paymentSummary.releasedCount} student(s)
                  </p>
                </div>
                <div>
                  <p className="text-[#686B78]">Total Captured</p>
                  <p className="font-extrabold text-emerald-700 text-sm mt-0.5">₹0</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => navigate('dashboard')}
                  className="px-5 py-3 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-xs font-bold"
                >
                  Back to Campus Dashboard
                </button>
                <button
                  onClick={() => navigate('create')}
                  className="px-5 py-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-[#3D4152] text-xs font-bold"
                >
                  Start a New Group
                </button>
              </div>
            </section>
          )}

          {/* STAGE 5: Confirmed & Delivery Tracking + Master OTP Access Control (Rules 14 & 15) */}
          {isConfirmedFlow && (
            <>
              {/* Master Delivery OTP Card (Receiver vs Backup Takeover Access Control — Rule 14) */}
              <section className="bg-white rounded-2xl border-2 border-[#FC8019]/35 shadow-sm p-6 space-y-4 animate-subtle-pop">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FC8019]">
                      Master Delivery OTP • Role Access Control
                    </p>
                    <h2 className="text-lg font-extrabold text-[#1C1C1C]">
                      Handover to Swiggy Delivery Partner
                    </h2>
                    <p className="text-xs text-[#686B78] mt-0.5">
                      Primary Receiver: <strong>{receiver?.name ?? '—'}</strong> • Backup:{' '}
                      <strong>{backup?.name ?? '—'}</strong>
                      {activeGroup.backupTookOver && (
                        <span className="ml-1.5 text-blue-700 font-bold">(Backup Took Over)</span>
                      )}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-gray-100 text-[#535665]">
                    Viewing as: {currentStudent.name}
                  </span>
                </div>

                {viewerCanSeeMasterOtp ? (
                  <div className="rounded-2xl bg-gradient-to-r from-[#FC8019] to-[#F36F09] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-white/85 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4" />
                        {activeGroup.backupTookOver
                          ? 'Active Backup Receiver Access'
                          : 'Primary Receiver Access'}
                      </p>
                      <p className="text-sm font-bold mt-1">
                        Share this Master Delivery OTP with {activeGroup.deliveryPartner?.name} to
                        receive all consolidated campus meal packs.
                      </p>
                    </div>
                    <div className="bg-white/15 backdrop-blur-xs border border-white/30 rounded-xl px-5 py-3 text-center shrink-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-white/85 flex items-center justify-center gap-1">
                        <KeyRound className="w-3 h-3" />
                        Master OTP
                      </p>
                      <p
                        data-testid="master-delivery-otp"
                        className="font-mono text-3xl font-extrabold tracking-widest mt-0.5"
                      >
                        {activeGroup.masterDeliveryOtp}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#FAFAFB] border border-gray-200 p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <EyeOff className="w-5 h-5 text-[#686B78] shrink-0 mt-0.5" />
                      <div className="text-xs text-[#535665] space-y-1">
                        <p className="font-extrabold text-[#1C1C1C]">
                          Master Delivery OTP Hidden
                        </p>
                        {isViewerBackup && !activeGroup.backupTookOver ? (
                          <p>
                            As the designated <strong>Backup</strong>, the Master Delivery OTP is
                            hidden until you explicitly take over receiving duties from{' '}
                            <strong>{receiver?.name}</strong>.
                          </p>
                        ) : isViewerReceiver && activeGroup.backupTookOver ? (
                          <p>
                            Backup <strong>{backup?.name}</strong> has taken over delivery
                            collection and now holds the Master Delivery OTP.
                          </p>
                        ) : (
                          <p>
                            Only the active Receiver sees the Master Delivery OTP. Use your
                            personal <strong>Individual Pickup Code</strong> on the right to
                            collect your bag!
                          </p>
                        )}
                      </div>
                    </div>

                    {isViewerBackup && !activeGroup.backupTookOver && (
                      <button
                        onClick={() => takeOverAsBackup(activeGroup.id)}
                        className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition-colors"
                      >
                        Take Over as Receiver &amp; Reveal Master Delivery OTP
                      </button>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-[#686B78] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  Simulated client-side role access control for hackathon prototype; real
                  production enforcement requires backend authorization.
                </p>

                {/* Quick Role Switcher to test Receiver / Backup OTP access */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-gray-100">
                  <span className="text-[11px] font-bold text-[#686B78]">Test OTP view as:</span>
                  {students
                    .filter((s) =>
                      activeGroup.participants.some((p) => p.studentId === s.id)
                    )
                    .map((s) => {
                      const roleTag =
                        s.id === activeGroup.receiverStudentId
                          ? 'Receiver'
                          : s.id === activeGroup.backupStudentId
                            ? 'Backup'
                            : 'Member';
                      return (
                        <button
                          key={s.id}
                          onClick={() => selectStudent(s.id)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors ${
                            s.id === currentStudent.id
                              ? 'bg-[#FC8019] text-white'
                              : 'bg-gray-100 hover:bg-orange-50 text-[#3D4152]'
                          }`}
                        >
                          {s.name.split(' ')[0]} ({roleTag})
                        </button>
                      );
                    })}
                </div>
              </section>

              {/* Delivery Tracking Timeline */}
              <section className="bg-white rounded-2xl border border-gray-150 shadow-sm p-6 space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FC8019]">
                      Simulated Live Campus Tracking
                    </p>
                    <h2 className="text-lg font-extrabold text-[#1C1C1C]">
                      {DELIVERY_STAGES[currentStageIndex]?.title ?? 'Order Confirmed'}
                    </h2>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-orange-50 text-[#C85A00]">
                    ETA: {DELIVERY_STAGES[currentStageIndex]?.etaLabel ?? '20 mins'}
                  </span>
                </div>

                {/* Timeline Steps */}
                <div className="space-y-1">
                  {DELIVERY_STAGES.map((stage, idx) => {
                    const Icon = stage.icon;
                    const completed = idx < currentStageIndex;
                    const active = idx === currentStageIndex;

                    return (
                      <div key={stage.status} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                              completed
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : active
                                  ? 'bg-[#FC8019] border-[#FC8019] text-white shadow-md shadow-orange-200'
                                  : 'bg-white border-gray-200 text-gray-400'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          {idx < DELIVERY_STAGES.length - 1 && (
                            <div
                              className={`w-0.5 h-10 my-1 ${
                                completed ? 'bg-emerald-500' : 'bg-gray-200'
                              }`}
                            />
                          )}
                        </div>

                        <div className="pb-5 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3
                              className={`text-sm font-extrabold ${
                                active || completed ? 'text-[#1C1C1C]' : 'text-gray-400'
                              }`}
                            >
                              {stage.title}
                            </h3>
                            {active && (
                              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-50 text-[#FC8019]">
                                Current Stage
                              </span>
                            )}
                            {completed && (
                              <span className="text-[10px] font-bold text-emerald-600">
                                Done
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-xs mt-0.5 ${
                              active || completed ? 'text-[#686B78]' : 'text-gray-400'
                            }`}
                          >
                            {stage.subtitle}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Rider & Advance Stage */}
                <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {activeGroup.deliveryPartner && (
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-orange-50 text-[#FC8019] flex items-center justify-center font-extrabold text-sm border border-orange-200">
                        {getInitials(activeGroup.deliveryPartner.name)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-extrabold text-[#1C1C1C]">
                            {activeGroup.deliveryPartner.name}
                          </p>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" />
                            {activeGroup.deliveryPartner.rating}
                          </span>
                        </div>
                        <p className="text-xs text-[#686B78]">
                          {activeGroup.deliveryPartner.vehicleNumber} •{' '}
                          {activeGroup.deliveryPartner.phoneMasked}
                        </p>
                      </div>
                    </div>
                  )}

                  {activeGroup.status !== 'delivered' ? (
                    <button
                      onClick={() => advanceDeliveryStage(activeGroup.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1C1C1C] hover:bg-black text-white text-xs font-bold transition-colors shrink-0"
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      Simulate Next Delivery Stage
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold border border-emerald-200">
                      <PackageCheck className="w-4 h-4" />
                      Arrived at Campus Pickup!
                    </span>
                  )}
                </div>
              </section>
            </>
          )}
        </div>

        {/* Right 5 Cols: Common Campus Pickup Point + Individual Payment States & Pickup Codes */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Common Campus Pickup Point Card */}
          <div className="bg-white rounded-2xl border border-gray-150 shadow-sm overflow-hidden">
            <div className="relative h-32">
              <FoodImage
                src={restaurant?.coverImage ?? '/images/chai-samosa.jpg'}
                alt={restaurant?.name ?? 'Restaurant'}
                className="w-full h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-orange-300">
                  Common Campus Pickup Point
                </p>
                <h3 className="text-base font-extrabold flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#FC8019] shrink-0" />
                  {pickup?.name}
                </h3>
              </div>
            </div>
            <div className="p-4 space-y-2 text-xs">
              <p className="font-bold text-[#1C1C1C]">{pickup?.landmark}</p>
              <p className="text-[#686B78]">
                {pickup?.walkingNote} • Zone: <strong>{pickup?.zone}</strong>
              </p>
              <div className="pt-2 border-t border-gray-100 flex items-center gap-2 text-emerald-700 font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Separate Master OTP for Receiver &amp; Individual Pickup Codes per student.
              </div>
            </div>
          </div>

          {/* Participants, Payment States & Individual Pickup Codes (Rules 10 & 15) */}
          <div className="bg-white rounded-2xl border border-gray-150 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#1C1C1C] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#FC8019]" />
                Participants, Payments &amp; Pickup Codes
              </h3>
            </div>

            <div className="space-y-2.5">
              {activeGroup.participants.map((p) => {
                const sub = calculateParticipantSubtotal(p);
                const receipt = p.paymentReceipt;
                const isReceiver = activeGroup.receiverStudentId === p.studentId;
                const isBackup = activeGroup.backupStudentId === p.studentId;

                return (
                  <div
                    key={p.studentId}
                    className={`p-3 rounded-xl border space-y-2 ${
                      p.paymentStatus === 'payment_failed'
                        ? 'bg-red-50/40 border-red-200'
                        : p.paymentStatus === 'released'
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-[#FAFAFB] border-gray-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-8 h-8 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: p.avatarColor }}
                        >
                          {getInitials(p.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 flex-wrap">
                            <p className="text-xs font-extrabold text-[#1C1C1C] truncate">
                              {p.name}
                            </p>
                            {isReceiver && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                                Receiver
                              </span>
                            )}
                            {isBackup && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-blue-100 text-blue-800">
                                Backup
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-[#686B78] truncate">
                            {p.cartRemovedAfterFailure
                              ? `Unpaid ₹${p.removedCartFoodValue ?? 0} cart removed`
                              : receipt
                                ? `${receipt.transactionId}`
                                : p.hostel}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <PaymentStatusBadge status={p.paymentStatus} compact />
                      </div>
                    </div>

                    {/* Financial Breakdown per Member */}
                    <div className="text-[11px] text-[#535665] flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-gray-200/60">
                      <span>
                        Food:{' '}
                        <strong>
                          {p.cartRemovedAfterFailure ? '₹0 (removed)' : formatINR(sub)}
                        </strong>
                      </span>
                      {receipt && p.paymentStatus === 'captured' ? (
                        <span className="text-emerald-700 font-bold">
                          Captured: {formatPaiseINR(receipt.capturedTotalPaise ?? 0)} (fee{' '}
                          {formatPaiseINR(receipt.capturedSharedFeePaise ?? 0)} / max{' '}
                          {formatPaiseINR(receipt.authorisedSharedFeePaise)})
                        </span>
                      ) : receipt && p.paymentStatus === 'authorised' ? (
                        <span className="text-blue-700 font-bold">
                          Hold: {formatPaiseINR(receipt.authorisedTotalPaise)}
                        </span>
                      ) : receipt && p.paymentStatus === 'released' ? (
                        <span className="text-slate-600 font-semibold">
                          Hold {formatPaiseINR(receipt.authorisedTotalPaise)} released (₹0 charged)
                        </span>
                      ) : null}
                    </div>

                    {/* Rule 15: Individual Student Pickup Code & Collection */}
                    {p.individualPickupCode && isConfirmedFlow && (
                      <div className="rounded-lg bg-white border border-orange-200/80 px-2.5 py-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Ticket className="w-3.5 h-3.5 text-[#FC8019]" />
                          <span className="text-[11px] font-semibold text-[#535665]">
                            Pickup Code:
                          </span>
                          <span className="font-mono text-xs font-extrabold text-[#1C1C1C]">
                            {p.individualPickupCode}
                          </span>
                        </div>
                        {p.collectedAt ? (
                          <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                            Collected ✓
                          </span>
                        ) : (
                          <button
                            onClick={() => markStudentCollected(activeGroup.id, p.studentId)}
                            className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-[#FC8019] hover:bg-[#E86F0C] text-white"
                          >
                            Collect Bag
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => navigate('dashboard')}
              className="w-full py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold text-[#3D4152] inline-flex items-center justify-center gap-1.5"
            >
              Explore Other Campus Groups
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
