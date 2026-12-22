import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Receipt,
  ShieldCheck,
  Smartphone,
  Users,
  XCircle,
} from 'lucide-react';
import { useSplitCart } from '../../context/SplitCartContext';
import type { PaymentMethod, PaymentReceipt } from '../../types/splitcart';
import {
  calculateActualSharedFeeSharesPaise,
  calculateGroupFoodTotal,
  calculateMaxSharedFeeAuthPaise,
  calculateParticipantSubtotal,
  calculatePaymentSummary,
  calculateTotalSharedFees,
  formatCountdown,
  formatINR,
  formatPaiseINR,
  getActiveMembersWithItems,
  getInitials,
  rupeesToPaise,
} from '../../utils/calculations';
import { FoodImage } from '../FoodImage';
import { PaymentStatusBadge } from '../PaymentStatusBadge';

const UPI_APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM UPI'] as const;

export const IndividualCheckoutScreen: React.FC = () => {
  const {
    activeGroup,
    currentStudent,
    now,
    navigate,
    authoriseIndividualPayment,
    simulateIndividualPaymentFailure,
    simulateRemainingAuthorisations,
    expireRetryWindow,
    getRestaurantById,
    getPickupPointById,
    addToast,
  } = useSplitCart();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [selectedUpiApp, setSelectedUpiApp] = useState<string>('GPay');
  const [upiId, setUpiId] = useState<string>(currentStudent.upiHandle);
  const [cardLast4, setCardLast4] = useState<string>('4242');
  const [cardName, setCardName] = useState<string>(currentStudent.name);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAuthorisingPeers, setIsAuthorisingPeers] = useState(false);
  const [latestReceipt, setLatestReceipt] = useState<PaymentReceipt | null>(null);

  useEffect(() => {
    setUpiId(currentStudent.upiHandle);
    setCardName(currentStudent.name);
    setLatestReceipt(null);
  }, [currentStudent.id, currentStudent.name, currentStudent.upiHandle, activeGroup?.id]);

  if (!activeGroup) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-[#1C1C1C]">No active group selected</h1>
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
  const myParticipant = activeGroup.participants.find(
    (p) => p.studentId === currentStudent.id
  );
  const myItems = myParticipant?.items ?? [];
  const myFoodSubtotal = myParticipant ? calculateParticipantSubtotal(myParticipant) : 0;
  const myFoodPaise = rupeesToPaise(myFoodSubtotal);
  const groupFoodTotal = calculateGroupFoodTotal(activeGroup);
  const paymentSummary = calculatePaymentSummary(activeGroup);
  const activeMembersCount = getActiveMembersWithItems(activeGroup).length;

  const totalSharedFees = calculateTotalSharedFees(activeGroup.sharedFees);
  const maxSharedFeeAuthPaise = calculateMaxSharedFeeAuthPaise(
    activeGroup.sharedFees,
    activeGroup.minGroupSize
  );
  const actualShares = calculateActualSharedFeeSharesPaise(activeGroup);
  const estimatedActualFeePaise =
    actualShares[currentStudent.id] ?? maxSharedFeeAuthPaise;

  const maxTotalAuthPaise = myFoodPaise + maxSharedFeeAuthPaise;
  const estimatedActualTotalPaise = myFoodPaise + estimatedActualFeePaise;

  const isLocked = activeGroup.status === 'locked';
  const isAuthorisedOrCaptured =
    myParticipant?.paymentStatus === 'authorised' ||
    myParticipant?.paymentStatus === 'captured';
  const isFailed = myParticipant?.paymentStatus === 'payment_failed';
  const activeReceipt = latestReceipt ?? myParticipant?.paymentReceipt ?? null;
  const retryCountdown = activeGroup.retryWindowExpiresAt
    ? formatCountdown(activeGroup.retryWindowExpiresAt, now)
    : null;

  const handleAuthorise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLocked) {
      addToast({
        type: 'error',
        title: 'Lock carts before authorising payments',
      });
      return;
    }
    if (myFoodSubtotal <= 0) {
      addToast({
        type: 'error',
        title: 'Your personal cart is empty',
      });
      return;
    }
    if (paymentMethod === 'upi' && !upiId.includes('@')) {
      addToast({
        type: 'error',
        title: 'Enter a valid demo UPI ID',
        description: 'Example: yourname@okaxis',
      });
      return;
    }

    setIsProcessing(true);
    try {
      const detail =
        paymentMethod === 'upi'
          ? `${selectedUpiApp} (${upiId.trim()})`
          : `Demo Card •••• ${cardLast4.slice(-4) || '4242'}`;
      const receipt = await authoriseIndividualPayment(
        activeGroup.id,
        paymentMethod,
        detail
      );
      setLatestReceipt(receipt);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Authorisation simulation failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-20 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            onClick={() => navigate('room', activeGroup.id)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#686B78] hover:text-[#1C1C1C] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Group Room ({activeGroup.inviteCode})
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1C1C]">
            Individual Payment Authorisation
          </h1>
          <p className="text-sm text-[#686B78] mt-0.5">
            Personal hold for <strong className="text-[#1C1C1C]">{currentStudent.name}</strong> •{' '}
            {restaurant?.name}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          Never Charged Above Authorised Max
        </div>
      </div>

      {/* Rule 5 Guard: Must lock carts before payment authorisation */}
      {activeGroup.status === 'open' && (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-extrabold text-amber-900">
                Carts must be locked before payment authorisation
              </h2>
              <p className="text-xs text-amber-800 mt-0.5">
                Return to the Group Room to confirm at least 3 members, meet the food-only target,
                accept Receiver &amp; Backup roles, and lock all carts first.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('room', activeGroup.id)}
            className="px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-xs font-bold shrink-0"
          >
            Return to Lock Carts
          </button>
        </div>
      )}

      {/* Strict Isolation Notice */}
      <div className="rounded-2xl bg-orange-50/70 border border-orange-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Lock className="w-5 h-5 text-[#FC8019] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-[#3D4152]">
            <strong className="text-[#1C1C1C]">Authorise max, capture actual.</strong> Total
            group shared fees are <strong>{formatINR(totalSharedFees)}</strong> (min{' '}
            {activeGroup.minGroupSize} members → max{' '}
            <strong>{formatPaiseINR(maxSharedFeeAuthPaise)}</strong> hold per student). If all{' '}
            <strong>{activeMembersCount}</strong> stay and the restaurant accepts, we capture only{' '}
            <strong className="text-emerald-700">
              {formatPaiseINR(estimatedActualFeePaise)}
            </strong>{' '}
            shared fee + your {formatINR(myFoodSubtotal)} food.
          </div>
        </div>
        <span className="text-[11px] font-bold text-[#686B78] whitespace-nowrap">
          Group Food: {formatINR(groupFoodTotal)}
        </span>
      </div>

      {/* Retry Window Banner if Failed */}
      {isLocked && isFailed && !myParticipant?.cartRemovedAfterFailure && (
        <div className="rounded-2xl bg-red-50 border-2 border-red-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-extrabold text-red-900 flex items-center gap-2 flex-wrap">
                Your Payment Failed — Retry Window Active
                {retryCountdown && (
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                    {retryCountdown.formatted} remaining
                  </span>
                )}
              </p>
              <p className="text-xs text-red-800 mt-0.5">
                Retry below before the timer ends, or click Expire Retry Window to test unpaid cart
                removal &amp; automatic group rule recheck.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              expireRetryWindow(activeGroup.id);
              navigate('confirmation', activeGroup.id);
            }}
            className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
          >
            Expire Retry Window (Demo)
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Strictly Personal Items + Hold Breakdown + Payment Form */}
        <div className="lg:col-span-7 space-y-5">
          {/* Your Items Only Card */}
          <section className="bg-white rounded-2xl border border-gray-150 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#1C1C1C]">
                Your Items Only ({myItems.reduce((s, i) => s + i.quantity, 0)})
              </h2>
              {myParticipant && <PaymentStatusBadge status={myParticipant.paymentStatus} />}
            </div>

            {myItems.length === 0 || myParticipant?.cartRemovedAfterFailure ? (
              <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center space-y-3">
                <p className="text-sm font-bold text-[#1C1C1C]">
                  {myParticipant?.cartRemovedAfterFailure
                    ? 'Your unpaid cart was removed after the retry window expired.'
                    : "You haven't added any items to this group."}
                </p>
                <button
                  onClick={() => navigate('confirmation', activeGroup.id)}
                  className="px-4 py-2 rounded-xl bg-[#FC8019] text-white text-xs font-bold"
                >
                  View Group Status
                </button>
              </div>
            ) : (
              <>
                <div className="divide-y divide-gray-100">
                  {myItems.map((item) => (
                    <div
                      key={item.menuItemId}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FoodImage
                          src={item.image}
                          alt={item.name}
                          dietary={item.dietary}
                          showDietaryBadge
                          className="w-14 h-14 rounded-xl shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1C1C1C] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#686B78]">
                            {formatINR(item.price)} × {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-[#1C1C1C] shrink-0">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Personal Authorisation vs Actual Capture Math */}
                <div className="pt-4 border-t border-gray-100 space-y-2 text-xs">
                  <div className="flex justify-between text-[#535665]">
                    <span>Your Food-Only Subtotal</span>
                    <span className="font-bold text-[#1C1C1C]">
                      {formatINR(myFoodSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#535665]">
                    <span>
                      Max Shared Fee Authorisation ({formatINR(totalSharedFees)} ÷ 3 min members)
                    </span>
                    <span className="font-bold text-[#1C1C1C]">
                      {formatPaiseINR(maxSharedFeeAuthPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#535665]">
                    <span>Other Students&apos; Food Charged to You</span>
                    <span className="font-bold text-emerald-700">₹0</span>
                  </div>
                  <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between text-base">
                    <span className="font-extrabold text-[#1C1C1C]">
                      Max Authorisation Hold
                    </span>
                    <span className="font-extrabold text-[#FC8019] text-xl">
                      {formatPaiseINR(maxTotalAuthPaise)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3 py-2 flex items-center justify-between text-xs text-emerald-900">
                    <span>
                      Estimated Actual Capture ({activeMembersCount} participating members)
                    </span>
                    <strong className="text-emerald-700">
                      {formatPaiseINR(estimatedActualTotalPaise)} (
                      {formatPaiseINR(estimatedActualFeePaise)} fee)
                    </strong>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Authorised / Captured Receipt OR Payment Form */}
          {isAuthorisedOrCaptured && activeReceipt ? (
            <section className="bg-white rounded-2xl border-2 border-blue-200 shadow-sm p-6 space-y-5 animate-subtle-pop">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                    {myParticipant?.paymentStatus === 'captured'
                      ? 'Payment Captured'
                      : 'Payment Hold Authorised'}
                  </span>
                  <h2 className="text-xl font-extrabold text-[#1C1C1C]">
                    {myParticipant?.paymentStatus === 'captured'
                      ? `Captured ${formatPaiseINR(
                          activeReceipt.capturedTotalPaise ?? activeReceipt.authorisedTotalPaise
                        )}`
                      : `Authorised up to ${formatPaiseINR(activeReceipt.authorisedTotalPaise)}`}
                  </h2>
                  <p className="text-xs text-[#686B78] mt-1">
                    {myParticipant?.paymentStatus === 'captured'
                      ? 'Restaurant accepted the consolidated order and captured your exact share.'
                      : 'Funds are only held, not captured yet. Actual shared fee will be captured once the restaurant accepts.'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAFAFB] border border-gray-150 p-4 grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[#686B78] font-medium">Simulated Auth Ref</p>
                  <p className="font-mono font-extrabold text-[#1C1C1C] mt-0.5 flex items-center gap-1">
                    <Receipt className="w-3.5 h-3.5 text-[#FC8019]" />
                    {activeReceipt.transactionId}
                  </p>
                </div>
                <div>
                  <p className="text-[#686B78] font-medium">Method</p>
                  <p className="font-bold text-[#1C1C1C] mt-0.5">{activeReceipt.methodDetail}</p>
                </div>
                <div>
                  <p className="text-[#686B78] font-medium">Food + Max Fee Hold</p>
                  <p className="font-bold text-[#1C1C1C] mt-0.5">
                    {formatPaiseINR(activeReceipt.foodAmountPaise)} +{' '}
                    {formatPaiseINR(activeReceipt.authorisedSharedFeePaise)}
                  </p>
                </div>
                <div>
                  <p className="text-[#686B78] font-medium">Estimated Capture</p>
                  <p className="font-bold text-emerald-700 mt-0.5">
                    {formatPaiseINR(estimatedActualTotalPaise)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => navigate('confirmation', activeGroup.id)}
                  className="flex-1 py-3.5 px-5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  Continue to Restaurant &amp; Order Confirmation
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => navigate('room', activeGroup.id)}
                  className="py-3.5 px-4 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold text-[#3D4152]"
                >
                  Back to Room
                </button>
              </div>
            </section>
          ) : (
            isLocked &&
            myFoodSubtotal > 0 &&
            !myParticipant?.cartRemovedAfterFailure && (
              <section className="bg-white rounded-2xl border border-gray-150 shadow-sm p-5 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-[#1C1C1C]">
                    Simulated Individual Authorisation
                  </h2>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-gray-100 text-[#535665]">
                    Simulated — No Real Charge
                  </span>
                </div>

                {/* Method Toggle */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`p-3 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all ${
                      paymentMethod === 'upi'
                        ? 'border-[#FC8019] bg-orange-50/50'
                        : 'border-gray-150 hover:border-gray-300'
                    }`}
                  >
                    <Smartphone
                      className={`w-5 h-5 ${
                        paymentMethod === 'upi' ? 'text-[#FC8019]' : 'text-[#686B78]'
                      }`}
                    />
                    <div>
                      <p className="text-xs font-extrabold text-[#1C1C1C]">UPI Mandate Hold</p>
                      <p className="text-[10px] text-[#686B78]">GPay, PhonePe, Paytm</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all ${
                      paymentMethod === 'card'
                        ? 'border-[#FC8019] bg-orange-50/50'
                        : 'border-gray-150 hover:border-gray-300'
                    }`}
                  >
                    <CreditCard
                      className={`w-5 h-5 ${
                        paymentMethod === 'card' ? 'text-[#FC8019]' : 'text-[#686B78]'
                      }`}
                    />
                    <div>
                      <p className="text-xs font-extrabold text-[#1C1C1C]">Demo Card Hold</p>
                      <p className="text-[10px] text-[#686B78]">Test card simulation</p>
                    </div>
                  </button>
                </div>

                <form onSubmit={handleAuthorise} className="space-y-4">
                  {paymentMethod === 'upi' ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {UPI_APPS.map((app) => (
                          <button
                            key={app}
                            type="button"
                            onClick={() => setSelectedUpiApp(app)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                              selectedUpiApp === app
                                ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                                : 'bg-white border-gray-200 text-[#535665] hover:bg-gray-50'
                            }`}
                          >
                            {app}
                          </button>
                        ))}
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#535665] mb-1">
                          Demo UPI Handle
                        </label>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="student@okaxis"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-[#1C1C1C] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/25 focus:border-[#FC8019]"
                          required
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-[11px] font-semibold text-amber-800">
                        Simulated Demo Card only — do not enter real card details.
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#535665] mb-1">
                            Cardholder Name
                          </label>
                          <input
                            type="text"
                            value={cardName}
                            onChange={(e) => setCardName(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-[#1C1C1C] focus:outline-none focus:border-[#FC8019]"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#535665] mb-1">
                            Demo Test Card (Last 4)
                          </label>
                          <input
                            type="text"
                            value={cardLast4}
                            maxLength={4}
                            onChange={(e) =>
                              setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 font-mono text-sm font-bold text-[#1C1C1C] focus:outline-none focus:border-[#FC8019]"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="submit"
                      disabled={isProcessing}
                      className="flex-1 py-3.5 px-5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] disabled:bg-orange-300 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Authorising Hold...
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          {isFailed
                            ? `Retry Authorisation (${formatPaiseINR(maxTotalAuthPaise)})`
                            : `Authorise ${formatPaiseINR(maxTotalAuthPaise)} Hold`}
                        </>
                      )}
                    </button>

                    {!isFailed && (
                      <button
                        type="button"
                        onClick={() =>
                          simulateIndividualPaymentFailure(activeGroup.id, currentStudent.id)
                        }
                        className="py-3.5 px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <XCircle className="w-4 h-4" />
                        Simulate Payment Failure
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )
          )}
        </div>

        {/* Right 5 Cols: Group Authorisation States */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-150 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#1C1C1C] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#FC8019]" />
                Member Payment States
              </h3>
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                {paymentSummary.authorisedCount + paymentSummary.capturedCount}/
                {paymentSummary.activeMembersCount} ready
              </span>
            </div>

            <div className="space-y-2.5">
              {activeGroup.participants.map((p) => {
                const sub = calculateParticipantSubtotal(p);
                const isMe = p.studentId === currentStudent.id;
                return (
                  <div
                    key={p.studentId}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                      isMe
                        ? 'border-[#FC8019]/50 bg-orange-50/40'
                        : 'border-gray-100 bg-[#FAFAFB]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: p.avatarColor }}
                      >
                        {getInitials(p.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#1C1C1C] truncate">
                          {p.name} {isMe && <span className="text-[#FC8019]">(You)</span>}
                        </p>
                        <p className="text-[11px] text-[#686B78]">
                          Food {formatINR(sub)}
                          {p.paymentReceipt && p.paymentStatus !== 'payment_failed'
                            ? ` + ${formatPaiseINR(
                                p.paymentReceipt.capturedSharedFeePaise ??
                                  p.paymentReceipt.authorisedSharedFeePaise
                              )} fee`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <PaymentStatusBadge status={p.paymentStatus} compact />
                  </div>
                );
              })}
            </div>

            {isLocked && paymentSummary.awaitingCount > 0 && (
              <button
                onClick={async () => {
                  setIsAuthorisingPeers(true);
                  await simulateRemainingAuthorisations(activeGroup.id, currentStudent.id);
                  setIsAuthorisingPeers(false);
                }}
                disabled={isAuthorisingPeers}
                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-gray-300 hover:border-[#FC8019] bg-gray-50 hover:bg-orange-50/40 text-xs font-bold text-[#3D4152]"
              >
                {isAuthorisingPeers
                  ? 'Authorising classmates...'
                  : `Simulate Other Members Authorising (Demo)`}
              </button>
            )}

            <div className="rounded-xl bg-[#FAFAFB] border border-gray-100 p-3 flex items-start gap-2.5 text-xs text-[#535665]">
              <MapPin className="w-4 h-4 text-[#FC8019] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#1C1C1C]">Common Pickup: {pickup?.name}</p>
                <p className="text-[11px] text-[#686B78]">{pickup?.landmark}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
