import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Link2,
  Lock,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useSplitCart } from '../../context/SplitCartContext';
import {
  calculateActualSharedFeeSharesPaise,
  calculateGroupFoodTotal,
  calculateGroupItemCount,
  calculateMaxSharedFeeAuthPaise,
  calculateParticipantSubtotal,
  calculatePaymentSummary,
  calculateTotalSharedFees,
  canLockGroupCarts,
  canSubmitToRestaurant,
  formatCountdown,
  formatINR,
  formatPaiseINR,
  getActiveMembersWithItems,
  getInitials,
  MIN_GROUP_SIZE,
  rupeesToPaise,
} from '../../utils/calculations';
import { CountdownBadge } from '../CountdownBadge';
import { FoodImage } from '../FoodImage';
import { PaymentStatusBadge } from '../PaymentStatusBadge';
import { ProgressMeter } from '../ProgressMeter';

export const GroupRoomScreen: React.FC = () => {
  const {
    activeGroup,
    currentStudent,
    students,
    now,
    navigate,
    joinGroup,
    leaveGroup,
    selectStudent,
    updatePersonalItemQuantity,
    clearPersonalCart,
    assignReceiver,
    assignBackup,
    acceptReceiverRole,
    acceptBackupRole,
    demoAcceptNominatedRoles,
    lockGroupCarts,
    simulateRemainingAuthorisations,
    simulateIndividualPaymentFailure,
    expireRetryWindow,
    submitToRestaurant,
    extendGroupTimer,
    getRestaurantById,
    getPickupPointById,
    addToast,
  } = useSplitCart();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isAuthorisingPeers, setIsAuthorisingPeers] = useState(false);

  const restaurant = activeGroup ? getRestaurantById(activeGroup.restaurantId) : undefined;
  const pickup = activeGroup ? getPickupPointById(activeGroup.pickupPointId) : undefined;

  const categories = useMemo(() => {
    if (!restaurant) return ['All'];
    const set = new Set(restaurant.menu.map((m) => m.category));
    return ['All', ...Array.from(set)];
  }, [restaurant]);

  if (!activeGroup || !restaurant) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-orange-50 text-[#FC8019] flex items-center justify-center mx-auto">
          <ShoppingBag className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-extrabold text-[#1C1C1C]">No active group selected</h1>
        <p className="text-sm text-[#686B78]">
          Pick an open group from the campus dashboard or join using an invite code.
        </p>
        <button
          onClick={() => navigate('dashboard')}
          className="px-5 py-2.5 rounded-xl bg-[#FC8019] text-white text-sm font-bold"
        >
          Go to Dashboard
        </button>
      </div>
    );
  }

  const foodTotal = calculateGroupFoodTotal(activeGroup);
  const totalItemsCount = calculateGroupItemCount(activeGroup);
  const activeMembers = getActiveMembersWithItems(activeGroup);
  const paymentSummary = calculatePaymentSummary(activeGroup);
  const lockCheck = canLockGroupCarts(activeGroup);
  const restaurantCheck = canSubmitToRestaurant(activeGroup);
  const countdown = formatCountdown(activeGroup.expiresAt, now);

  const totalSharedFees = calculateTotalSharedFees(activeGroup.sharedFees);
  const maxSharedFeeAuthPaise = calculateMaxSharedFeeAuthPaise(
    activeGroup.sharedFees,
    activeGroup.minGroupSize
  );
  const actualFeeShares = calculateActualSharedFeeSharesPaise(activeGroup);

  const myParticipant = activeGroup.participants.find(
    (p) => p.studentId === currentStudent.id
  );
  const myFoodSubtotal = myParticipant ? calculateParticipantSubtotal(myParticipant) : 0;
  const myEstimatedFeeShare =
    actualFeeShares[currentStudent.id] ?? maxSharedFeeAuthPaise;

  const isOrderOpen = activeGroup.status === 'open';
  const isLocked = activeGroup.status === 'locked';
  const isCancelled = activeGroup.status === 'cancelled';

  const isCurrentStudentReceiver = activeGroup.receiverStudentId === currentStudent.id;
  const isCurrentStudentBackup = activeGroup.backupStudentId === currentStudent.id;

  const retryCountdown = activeGroup.retryWindowExpiresAt
    ? formatCountdown(activeGroup.retryWindowExpiresAt, now)
    : null;

  const getMyItemQty = (menuItemId: string) =>
    myParticipant?.items.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;

  const filteredMenu =
    selectedCategory === 'All'
      ? restaurant.menu
      : restaurant.menu.filter((m) => m.category === selectedCategory);

  const handleCopyInvite = async (type: 'code' | 'link') => {
    const value =
      type === 'code'
        ? activeGroup.inviteCode
        : `${window.location.origin}${window.location.pathname}?code=${activeGroup.inviteCode}`;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // ignore
    }
    setCopiedCode(true);
    addToast({
      type: 'success',
      title: type === 'code' ? `Copied code ${activeGroup.inviteCode}` : 'Copied invite link!',
    });
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleSendToRestaurant = () => {
    const ok = submitToRestaurant(activeGroup.id);
    if (ok) {
      navigate('confirmation', activeGroup.id);
    }
  };

  const handleSimulatePeersAuth = async (excludeCurrent: boolean) => {
    setIsAuthorisingPeers(true);
    await simulateRemainingAuthorisations(
      activeGroup.id,
      excludeCurrent ? currentStudent.id : undefined
    );
    setIsAuthorisingPeers(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate('dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#686B78] hover:text-[#1C1C1C]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All Campus Groups
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleCopyInvite('code')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 hover:border-[#FC8019] text-xs font-bold text-[#1C1C1C] transition-colors"
          >
            <span className="font-mono text-[#FC8019]">{activeGroup.inviteCode}</span>
            {copiedCode ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#686B78]" />
            )}
          </button>

          <button
            onClick={() => handleCopyInvite('link')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 hover:border-[#FC8019] text-xs font-bold text-[#535665] transition-colors"
          >
            <Link2 className="w-3.5 h-3.5 text-[#FC8019]" />
            Share Link
          </button>

          {myParticipant && isOrderOpen && (
            <>
              {!confirmLeave ? (
                <button
                  onClick={() => setConfirmLeave(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-200 hover:border-red-300 hover:text-red-600 text-xs font-bold text-[#686B78] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Leave Group
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 px-2.5 py-1 rounded-xl">
                  <span className="text-[11px] font-bold text-red-700">
                    Leave &amp; remove items?
                  </span>
                  <button
                    onClick={() => {
                      setConfirmLeave(false);
                      leaveGroup(activeGroup.id);
                    }}
                    className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold"
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => setConfirmLeave(false)}
                    className="px-2 py-0.5 rounded-md bg-white text-gray-600 text-[11px] font-bold"
                  >
                    No
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Group Hero Banner */}
      <div className="bg-white rounded-2xl border border-gray-150 shadow-sm overflow-hidden">
        <div className="grid md:grid-cols-12">
          <div className="md:col-span-4 relative min-h-[170px]">
            <FoodImage
              src={restaurant.coverImage}
              alt={restaurant.name}
              className="w-full h-full min-h-[170px]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <div className="absolute top-3 left-3">
              {isLocked ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-extrabold shadow">
                  <Lock className="w-3 h-3" />
                  CARTS LOCKED
                </span>
              ) : isCancelled ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-extrabold shadow">
                  <XCircle className="w-3 h-3" />
                  CANCELLED
                </span>
              ) : !isOrderOpen ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold shadow">
                  <CheckCircle2 className="w-3 h-3" />
                  ORDER SUBMITTED
                </span>
              ) : null}
            </div>
            <div className="absolute bottom-3 left-4 right-4 text-white">
              <p className="text-[11px] font-semibold text-white/80">{restaurant.cuisine}</p>
              <h1 className="text-xl font-extrabold leading-tight">{restaurant.name}</h1>
            </div>
          </div>

          <div className="md:col-span-8 p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {isOrderOpen && (
                    <CountdownBadge expiresAt={activeGroup.expiresAt} now={now} />
                  )}
                  {countdown.isExpired && isOrderOpen && (
                    <button
                      onClick={() => extendGroupTimer(activeGroup.id, 10)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FC8019] text-white hover:bg-[#E86F0C]"
                    >
                      <Clock className="w-3 h-3" />
                      Extend +10m
                    </button>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                      activeMembers.length >= MIN_GROUP_SIZE
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-orange-50 text-[#C85A00] border border-orange-200'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    {activeMembers.length}/{activeGroup.minGroupSize} min members •{' '}
                    {totalItemsCount} items
                  </span>
                </div>
                <p className="text-xs text-[#686B78] flex items-center gap-1.5 pt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#FC8019] shrink-0" />
                  <span>
                    <strong className="text-[#1C1C1C]">{pickup?.name}</strong> — {pickup?.landmark}
                  </span>
                </p>
              </div>

              <button
                onClick={() => navigate('confirmation', activeGroup.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-[#1C1C1C] transition-colors"
              >
                Order Status &amp; Confirmation
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              <ProgressMeter
                currentTotal={foodTotal}
                targetAmount={activeGroup.targetAmount}
                labelSuffix="food-only target (excl. fees & taxes)"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#535665] bg-[#FAFAFB] border border-gray-100 rounded-xl px-3 py-2">
                <span>
                  Shared fees: <strong>{formatINR(totalSharedFees)}</strong> (Delivery ₹
                  {activeGroup.sharedFees.deliveryFee} + Platform ₹
                  {activeGroup.sharedFees.platformFee} + Packaging ₹
                  {activeGroup.sharedFees.packagingFee} + Tax ₹{activeGroup.sharedFees.taxes})
                </span>
                <span>
                  Max auth hold: <strong className="text-[#1C1C1C]">{formatPaiseINR(maxSharedFeeAuthPaise)}</strong>
                  /member • Est. capture:{' '}
                  <strong className="text-emerald-700">
                    {activeMembers.length >= MIN_GROUP_SIZE
                      ? formatPaiseINR(myEstimatedFeeShare)
                      : formatPaiseINR(maxSharedFeeAuthPaise)}
                  </strong>
                  /member
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cancelled Alert Banner */}
      {isCancelled && (
        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <XCircle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-extrabold text-red-900">
                Group Order Cancelled — Total Captured: ₹0
              </h2>
              <p className="text-xs text-red-800 mt-0.5">{activeGroup.cancellationReason}</p>
            </div>
          </div>
          <button
            onClick={() => navigate('confirmation', activeGroup.id)}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
          >
            View Cancellation Summary
          </button>
        </div>
      )}

      {/* Payment Failure Retry Window Banner (when locked and a member failed) */}
      {isLocked && paymentSummary.hasAnyFailed && !activeGroup.retryWindowProcessed && (
        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-subtle-pop">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-extrabold text-red-900 flex items-center gap-2 flex-wrap">
                Payment Failed — Retry Window Open
                {retryCountdown && (
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                    {retryCountdown.formatted} left
                  </span>
                )}
              </p>
              <p className="text-xs text-red-800 mt-0.5">
                If retry expires, unpaid carts are removed and both Min 3 Members &amp; Food Target
                ({formatINR(activeGroup.targetAmount)}) are rechecked.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {myParticipant?.paymentStatus === 'payment_failed' && (
              <button
                onClick={() => navigate('checkout', activeGroup.id)}
                className="px-3.5 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-xs font-bold"
              >
                Retry My Payment
              </button>
            )}
            <button
              onClick={() => expireRetryWindow(activeGroup.id)}
              className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
            >
              Expire Retry Window (Demo)
            </button>
          </div>
        </div>
      )}

      {/* Not Joined Banner (when switching to a student not yet in group while open) */}
      {!myParticipant && isOrderOpen && (
        <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FC8019] text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#1C1C1C]">
                Viewing as {currentStudent.name} (Not in this group yet)
              </p>
              <p className="text-xs text-[#535665]">
                Tap Join Group or add any item below to contribute your own ₹40–₹60 order.
              </p>
            </div>
          </div>
          <button
            onClick={() => joinGroup(activeGroup.id)}
            className="px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-xs font-bold shrink-0"
          >
            Join as {currentStudent.name.split(' ')[0]}
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Restaurant Menu (Editable when Open, Read-Only when Locked) */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#1C1C1C] flex items-center gap-2">
                {isOrderOpen ? 'Add Your Personal Food Items' : 'Menu Locked for Authorisation'}
                {!isOrderOpen && <Lock className="w-4 h-4 text-blue-600" />}
              </h2>
              <p className="text-xs text-[#686B78]">
                {isOrderOpen
                  ? `Adding for ${currentStudent.name} • Food items count toward the ₹${activeGroup.targetAmount} target.`
                  : 'Carts are locked so individual payment authorisations match exact final food values.'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#1C1C1C] text-white'
                      : 'bg-gray-100 text-[#535665] hover:bg-gray-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-gray-100">
            {filteredMenu.map((item) => {
              const qty = getMyItemQty(item.id);
              return (
                <div
                  key={item.id}
                  className="py-4 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <FoodImage
                      src={item.image}
                      alt={item.name}
                      dietary={item.dietary}
                      showDietaryBadge
                      className="w-20 h-20 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-extrabold text-[#1C1C1C]">{item.name}</h3>
                        {item.isBestseller && (
                          <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/70">
                            Bestseller
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#686B78] mt-0.5 line-clamp-2">
                        {item.description}
                      </p>
                      <p className="text-sm font-extrabold text-[#1C1C1C] mt-1.5">
                        {formatINR(item.price)}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {!isOrderOpen ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-400 bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-150">
                        <Lock className="w-3 h-3" />
                        {qty > 0 ? `Locked (${qty})` : 'Locked'}
                      </span>
                    ) : qty === 0 ? (
                      <button
                        onClick={() => updatePersonalItemQuantity(activeGroup.id, item, 1)}
                        className="px-4 py-2 rounded-xl border-2 border-[#FC8019]/40 bg-white hover:bg-orange-50 text-[#FC8019] font-extrabold text-xs tracking-wide transition-colors"
                      >
                        + ADD
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] text-white px-2 py-1.5 shadow-xs">
                        <button
                          onClick={() => updatePersonalItemQuantity(activeGroup.id, item, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className="p-0.5 hover:bg-white/20 rounded"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-extrabold w-4 text-center tabular-nums">
                          {qty}
                        </span>
                        <button
                          onClick={() => updatePersonalItemQuantity(activeGroup.id, item, 1)}
                          aria-label={`Add one ${item.name}`}
                          className="p-0.5 hover:bg-white/20 rounded"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5 Cols: Roles + Lock Carts / Payment Authorisation + Participants */}
        <aside className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          {/* STEP A (Open): Receiver & Backup Role Assignment + Lock Carts */}
          {isOrderOpen && (
            <div className="bg-white rounded-2xl border-2 border-[#FC8019]/30 shadow-sm p-5 space-y-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FC8019]">
                  Pre-Lock Requirements
                </p>
                <h2 className="text-base font-extrabold text-[#1C1C1C]">
                  Roles &amp; Lock Carts
                </h2>
                <p className="text-xs text-[#686B78] mt-0.5">
                  Carts must lock before individual payment authorisation begins.
                </p>
              </div>

              {/* Receiver & Backup Role Selectors (Rule 13) */}
              <div className="space-y-3 bg-[#FAFAFB] rounded-xl p-3.5 border border-gray-150">
                {/* Receiver */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-[#1C1C1C] flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-[#FC8019]" />
                      Primary Receiver (gets Master OTP)
                    </label>
                    {activeGroup.receiverStudentId && (
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          activeGroup.receiverAccepted
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {activeGroup.receiverAccepted ? 'Accepted ✓' : 'Awaiting acceptance'}
                      </span>
                    )}
                  </div>
                  <select
                    aria-label="Select Primary Receiver"
                    value={activeGroup.receiverStudentId ?? ''}
                    onChange={(e) => assignReceiver(activeGroup.id, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs font-bold text-[#1C1C1C] focus:outline-none focus:border-[#FC8019]"
                  >
                    <option value="">-- Select Receiver --</option>
                    {activeGroup.participants.map((p) => (
                      <option key={p.studentId} value={p.studentId}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  {isCurrentStudentReceiver && !activeGroup.receiverAccepted && (
                    <button
                      onClick={() => acceptReceiverRole(activeGroup.id)}
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Accept Receiver Role
                    </button>
                  )}
                </div>

                {/* Backup */}
                <div className="space-y-1.5 pt-2 border-t border-gray-200/70">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-[#1C1C1C] flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                      Backup Receiver (OTP only after takeover)
                    </label>
                    {activeGroup.backupStudentId && (
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                          activeGroup.backupAccepted
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {activeGroup.backupAccepted ? 'Accepted ✓' : 'Awaiting acceptance'}
                      </span>
                    )}
                  </div>
                  <select
                    aria-label="Select Backup Receiver"
                    value={activeGroup.backupStudentId ?? ''}
                    onChange={(e) => assignBackup(activeGroup.id, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs font-bold text-[#1C1C1C] focus:outline-none focus:border-[#FC8019]"
                  >
                    <option value="">-- Select Backup (distinct from Receiver) --</option>
                    {activeGroup.participants
                      .filter((p) => p.studentId !== activeGroup.receiverStudentId)
                      .map((p) => (
                        <option key={p.studentId} value={p.studentId}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                  {isCurrentStudentBackup && !activeGroup.backupAccepted && (
                    <button
                      onClick={() => acceptBackupRole(activeGroup.id)}
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Accept Backup Role
                    </button>
                  )}
                </div>

                {activeGroup.receiverStudentId &&
                  activeGroup.backupStudentId &&
                  (!activeGroup.receiverAccepted || !activeGroup.backupAccepted) && (
                    <button
                      onClick={() => demoAcceptNominatedRoles(activeGroup.id)}
                      className="w-full py-1.5 rounded-lg bg-white border border-dashed border-gray-300 hover:border-[#FC8019] text-[11px] font-bold text-[#535665] hover:text-[#1C1C1C]"
                    >
                      Accept Nominated Roles (Demo Shortcut)
                    </button>
                  )}
              </div>

              {/* Lock Checklist */}
              <div className="space-y-1.5 text-xs">
                {[
                  {
                    ok: lockCheck.checks.hasMinMembers,
                    text: `At least ${MIN_GROUP_SIZE} members with food (${activeMembers.length}/${MIN_GROUP_SIZE})`,
                  },
                  {
                    ok: lockCheck.checks.hasFoodTarget,
                    text: `Food-only total ≥ ${formatINR(activeGroup.targetAmount)} (${formatINR(
                      foodTotal
                    )})`,
                  },
                  {
                    ok: lockCheck.checks.hasAcceptedReceiver,
                    text: 'Primary Receiver selected & accepted',
                  },
                  {
                    ok: lockCheck.checks.hasAcceptedBackup,
                    text: 'Backup Receiver selected & accepted',
                  },
                ].map((row) => (
                  <div key={row.text} className="flex items-center gap-2">
                    {row.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    <span className={row.ok ? 'text-emerald-800 font-semibold' : 'text-[#535665]'}>
                      {row.text}
                    </span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => lockGroupCarts(activeGroup.id)}
                disabled={!lockCheck.canLock}
                className="w-full py-3.5 px-4 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] disabled:bg-gray-200 disabled:text-gray-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Lock className="w-4 h-4" />
                Lock All Carts &amp; Start Payment Authorisation
              </button>

              {myParticipant && myParticipant.items.length > 0 && (
                <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-[#535665]">
                    Your food cart: <strong>{formatINR(myFoodSubtotal)}</strong>
                  </span>
                  <button
                    onClick={() => clearPersonalCart(activeGroup.id)}
                    className="text-gray-400 hover:text-red-600 inline-flex items-center gap-1 font-semibold"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear mine
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP B (Locked): Individual Payment Authorisation Box */}
          {isLocked && (
            <div className="bg-white rounded-2xl border-2 border-blue-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">
                    Carts Locked — Authorisation Stage
                  </p>
                  <h2 className="text-base font-extrabold text-[#1C1C1C]">
                    {currentStudent.name}
                  </h2>
                </div>
                {myParticipant && (
                  <PaymentStatusBadge status={myParticipant.paymentStatus} />
                )}
              </div>

              {myParticipant && !myParticipant.cartRemovedAfterFailure && myFoodSubtotal > 0 && (
                <div className="rounded-xl bg-[#FAFAFB] border border-gray-150 p-3.5 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#535665]">
                    <span>Your Food Subtotal</span>
                    <span className="font-bold text-[#1C1C1C]">
                      {formatINR(myFoodSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#535665]">
                    <span>Max Shared Fee Authorisation (÷ 3 min)</span>
                    <span className="font-bold text-[#1C1C1C]">
                      {formatPaiseINR(maxSharedFeeAuthPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-gray-200 text-sm">
                    <span className="font-extrabold text-[#1C1C1C]">Max Hold to Authorise</span>
                    <span className="font-extrabold text-[#FC8019]">
                      {formatPaiseINR(rupeesToPaise(myFoodSubtotal) + maxSharedFeeAuthPaise)}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-700 font-semibold pt-0.5">
                    Est. actual capture with {activeMembers.length} members:{' '}
                    {formatPaiseINR(rupeesToPaise(myFoodSubtotal) + myEstimatedFeeShare)} (shared
                    fee {formatPaiseINR(myEstimatedFeeShare)})
                  </p>
                </div>
              )}

              {/* Primary CTA for current student */}
              {myParticipant &&
                !myParticipant.cartRemovedAfterFailure &&
                (myParticipant.paymentStatus === 'awaiting_authorisation' ||
                  myParticipant.paymentStatus === 'payment_failed') && (
                  <div className="space-y-2">
                    <button
                      onClick={() => navigate('checkout', activeGroup.id)}
                      className="w-full py-3.5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      <CreditCard className="w-4 h-4" />
                      {myParticipant.paymentStatus === 'payment_failed'
                        ? `Retry Authorisation (${formatPaiseINR(
                            rupeesToPaise(myFoodSubtotal) + maxSharedFeeAuthPaise
                          )})`
                        : `Authorise My Payment (${formatPaiseINR(
                            rupeesToPaise(myFoodSubtotal) + maxSharedFeeAuthPaise
                          )})`}
                    </button>

                    {myParticipant.paymentStatus === 'awaiting_authorisation' && (
                      <button
                        onClick={() =>
                          simulateIndividualPaymentFailure(activeGroup.id, currentStudent.id)
                        }
                        className="w-full py-2 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 font-bold text-xs transition-colors"
                      >
                        Simulate {currentStudent.name.split(' ')[0]}&apos;s Payment Failing (Demo)
                      </button>
                    )}
                  </div>
                )}

              {/* Demo Helper: Authorise Other Peers */}
              {paymentSummary.awaitingCount > 0 && (
                <div className="flex flex-col gap-2 pt-2 border-t border-gray-100">
                  <button
                    onClick={() => handleSimulatePeersAuth(true)}
                    disabled={isAuthorisingPeers}
                    className="w-full py-2 px-3 rounded-xl border border-dashed border-gray-300 hover:border-[#FC8019] bg-gray-50 hover:bg-orange-50/40 text-xs font-bold text-[#3D4152]"
                  >
                    {isAuthorisingPeers
                      ? 'Authorising peers...'
                      : `Simulate Other Classmates Authorising (excl. ${
                          currentStudent.name.split(' ')[0]
                        })`}
                  </button>
                </div>
              )}

              {/* Submit to Restaurant CTA */}
              <button
                onClick={handleSendToRestaurant}
                disabled={!restaurantCheck.canSubmit}
                className="w-full py-3.5 rounded-xl bg-[#1C1C1C] hover:bg-black disabled:bg-gray-200 disabled:text-gray-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                Send to Restaurant (5:00 Acceptance Window)
              </button>
              {!restaurantCheck.canSubmit && restaurantCheck.reason && (
                <p className="text-[11px] text-center text-[#686B78] font-medium">
                  {restaurantCheck.reason}
                </p>
              )}
            </div>
          )}

          {/* All Participants & Live Payment States */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#1C1C1C]">
                Participants ({activeGroup.participants.length})
              </h3>
              <span className="text-xs font-bold text-blue-700">
                {paymentSummary.authorisedCount + paymentSummary.capturedCount}/
                {paymentSummary.activeMembersCount} authorised
              </span>
            </div>

            <div className="space-y-2.5">
              {activeGroup.participants.map((p) => {
                const sub = calculateParticipantSubtotal(p);
                const isMe = p.studentId === currentStudent.id;
                const isReceiver = activeGroup.receiverStudentId === p.studentId;
                const isBackup = activeGroup.backupStudentId === p.studentId;

                return (
                  <div
                    key={p.studentId}
                    className={`rounded-xl p-3 border transition-colors ${
                      p.cartRemovedAfterFailure
                        ? 'border-red-200 bg-red-50/40 opacity-85'
                        : isMe
                          ? 'border-[#FC8019]/50 bg-orange-50/40'
                          : 'border-gray-100 bg-[#FAFAFB]'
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
                            <span className="text-xs font-extrabold text-[#1C1C1C] truncate">
                              {p.name}
                            </span>
                            {isMe && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-[#FC8019] text-white">
                                YOU
                              </span>
                            )}
                            {p.isHost && <Crown className="w-3 h-3 text-amber-600" />}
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
                          <p className="text-[11px] text-[#686B78] truncate">
                            {p.cartRemovedAfterFailure
                              ? `Unpaid ₹${p.removedCartFoodValue ?? 0} cart removed after retry expired`
                              : p.hostel}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <p className="text-sm font-extrabold text-[#1C1C1C]">
                          {formatINR(sub)}{' '}
                          <span className="text-[10px] font-medium text-[#686B78]">food</span>
                        </p>
                        <PaymentStatusBadge status={p.paymentStatus} compact />
                      </div>
                    </div>

                    {!p.cartRemovedAfterFailure && p.items.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-gray-200/60 flex flex-wrap gap-1.5">
                        {p.items.map((item) => (
                          <span
                            key={item.menuItemId}
                            className="text-[11px] font-medium text-[#535665] bg-white px-2 py-0.5 rounded-md border border-gray-150"
                          >
                            {item.quantity}× {item.name} ({formatINR(item.price * item.quantity)})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Combined Food-Only Footer */}
            <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[#686B78]">Combined Food-Only Total</p>
                <p className="text-[11px] text-[#686B78]">
                  Excludes {formatINR(totalSharedFees)} shared fees &amp; taxes
                </p>
              </div>
              <span className="text-xl font-extrabold text-[#1C1C1C]">
                {formatINR(foodTotal)}
              </span>
            </div>

            {/* Multi-Student Switcher */}
            <div className="pt-3 border-t border-gray-100">
              <p className="text-[11px] font-bold text-[#686B78] flex items-center gap-1 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#FC8019]" />
                Switch student profile:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {students
                  .filter((s) => s.id !== currentStudent.id)
                  .slice(0, 4)
                  .map((stu) => (
                    <button
                      key={stu.id}
                      onClick={() => selectStudent(stu.id)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-orange-50 hover:text-[#C85A00] text-[#3D4152] transition-colors"
                    >
                      {stu.name.split(' ')[0]}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
