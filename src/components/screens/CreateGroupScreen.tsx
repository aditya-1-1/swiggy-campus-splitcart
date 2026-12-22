import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Star,
  Target,
} from 'lucide-react';
import { useSplitCart } from '../../context/SplitCartContext';
import type { CartItem, GroupOrder, MenuItem } from '../../types/splitcart';
import {
  calculateItemsCount,
  calculateItemsTotal,
  calculateMaxSharedFeeAuthPaise,
  calculateTargetProgress,
  calculateTotalSharedFees,
  formatINR,
  formatPaiseINR,
  MIN_GROUP_SIZE,
} from '../../utils/calculations';
import { FoodImage } from '../FoodImage';
import { ProgressMeter } from '../ProgressMeter';

export const CreateGroupScreen: React.FC = () => {
  const {
    restaurants,
    pickupPoints,
    currentStudent,
    createGroup,
    navigate,
    addToast,
    getPickupPointById,
    getRestaurantById,
  } = useSplitCart();

  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>(restaurants[0].id);
  const [selectedItems, setSelectedItems] = useState<CartItem[]>([]);
  const [targetAmount, setTargetAmount] = useState<number>(restaurants[0].minOrderValue);
  const [pickupPointId, setPickupPointId] = useState<string>(pickupPoints[0].id);
  const [durationMinutes, setDurationMinutes] = useState<number>(15);
  const [note, setNote] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);
  const [createdGroup, setCreatedGroup] = useState<GroupOrder | null>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'link' | null>(null);

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === selectedRestaurantId) ?? restaurants[0],
    [restaurants, selectedRestaurantId]
  );

  const handleSelectRestaurant = (restaurantId: string) => {
    if (restaurantId === selectedRestaurantId) return;
    const nextRest = restaurants.find((r) => r.id === restaurantId);
    setSelectedRestaurantId(restaurantId);
    setSelectedItems([]);
    if (nextRest) {
      setTargetAmount(nextRest.minOrderValue);
    }
  };

  const updateItemQty = (menuItem: MenuItem, delta: number) => {
    setSelectedItems((prev) => {
      const existing = prev.find((i) => i.menuItemId === menuItem.id);
      if (existing) {
        const nextQty = existing.quantity + delta;
        if (nextQty <= 0) return prev.filter((i) => i.menuItemId !== menuItem.id);
        return prev.map((i) =>
          i.menuItemId === menuItem.id ? { ...i, quantity: nextQty } : i
        );
      }
      if (delta > 0) {
        return [
          ...prev,
          {
            menuItemId: menuItem.id,
            name: menuItem.name,
            price: menuItem.price,
            quantity: delta,
            image: menuItem.image,
            dietary: menuItem.dietary,
          },
        ];
      }
      return prev;
    });
  };

  const getQty = (menuItemId: string) =>
    selectedItems.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;

  const mySubtotal = calculateItemsTotal(selectedItems);
  const myItemCount = calculateItemsCount(selectedItems);
  const targetProgress = calculateTargetProgress(mySubtotal, targetAmount);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      addToast({
        type: 'error',
        title: 'Add at least 1 item to start the group',
        description: 'Pick your own ₹30–₹60 snack from the menu first.',
      });
      return;
    }
    if (targetAmount < 60) {
      addToast({
        type: 'error',
        title: 'Set a valid target amount (₹60 or more)',
      });
      return;
    }

    setIsCreating(true);
    await new Promise((r) => setTimeout(r, 450));
    const grp = createGroup({
      restaurantId: selectedRestaurant.id,
      pickupPointId,
      targetAmount,
      durationMinutes,
      initialItems: selectedItems,
      note,
    });
    setIsCreating(false);
    setCreatedGroup(grp);
  };

  const handleCopy = async (text: string, field: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for clipboard permissions
    }
    setCopiedField(field);
    addToast({
      type: 'success',
      title: field === 'code' ? `Copied code ${text}` : 'Copied shareable invite link!',
      description: 'Paste it in your hostel WhatsApp or Discord group.',
    });
    window.setTimeout(() => setCopiedField(null), 2000);
  };

  // Shareable Invite Confirmation State after Creation
  if (createdGroup) {
    const rest = getRestaurantById(createdGroup.restaurantId);
    const pickup = getPickupPointById(createdGroup.pickupPointId);
    const shareUrl = `${window.location.origin}${window.location.pathname}?code=${createdGroup.inviteCode}`;

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 pb-16">
        <div className="bg-white rounded-3xl border border-gray-100 shadow-lg p-6 sm:p-8 space-y-6 animate-subtle-pop">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#1C1C1C]">
              Your SplitCart Group is Live!
            </h1>
            <p className="text-sm text-[#686B78]">
              Share this invite code with classmates so they can add their ₹40–₹60 cravings
              and help unlock the {formatINR(createdGroup.targetAmount)} minimum target.
            </p>
          </div>

          {/* Invite Code Card */}
          <div className="rounded-2xl bg-orange-50/70 border border-orange-200/80 p-5 text-center space-y-3">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#C85A00]">
              Campus Group Invite Code
            </p>
            <div className="flex items-center justify-center gap-3">
              <span className="font-mono text-3xl sm:text-4xl font-extrabold tracking-widest text-[#1C1C1C]">
                {createdGroup.inviteCode}
              </span>
              <button
                onClick={() => handleCopy(createdGroup.inviteCode, 'code')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-orange-200 hover:border-[#FC8019] text-xs font-bold text-[#1C1C1C] shadow-xs transition-colors"
              >
                {copiedField === 'code' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#FC8019]" />
                    Copy Code
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 bg-white rounded-xl border border-orange-200/70 px-3 py-2 text-left">
              <Link2 className="w-4 h-4 text-[#FC8019] shrink-0" />
              <span className="text-xs text-[#535665] truncate flex-1 font-mono">
                {shareUrl}
              </span>
              <button
                onClick={() => handleCopy(shareUrl, 'link')}
                className="text-xs font-bold text-[#FC8019] hover:text-[#E86F0C] shrink-0"
              >
                {copiedField === 'link' ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>

          {/* Group Summary */}
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-xl bg-[#FAFAFB] border border-gray-100">
              <p className="text-[11px] font-bold uppercase text-[#686B78]">Restaurant</p>
              <p className="font-bold text-[#1C1C1C] mt-0.5">{rest?.name}</p>
              <p className="text-xs text-[#686B78] mt-0.5">
                Your starter share: <strong>{formatINR(mySubtotal)}</strong>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAFAFB] border border-gray-100">
              <p className="text-[11px] font-bold uppercase text-[#686B78]">Campus Pickup</p>
              <p className="font-bold text-[#1C1C1C] mt-0.5">{pickup?.name}</p>
              <p className="text-xs text-[#686B78] mt-0.5">{pickup?.landmark}</p>
            </div>
          </div>

          <ProgressMeter currentTotal={mySubtotal} targetAmount={createdGroup.targetAmount} />

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={() => navigate('room', createdGroup.id)}
              className="flex-1 py-3.5 px-5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              Open Live Group Room
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate('dashboard')}
              className="py-3.5 px-5 rounded-xl border border-gray-200 hover:bg-gray-50 text-[#3D4152] font-bold text-sm transition-colors"
            >
              View on Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-20 space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('dashboard')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#686B78] hover:text-[#1C1C1C] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1C1C]">
            Create a Campus SplitCart Group
          </h1>
          <p className="text-sm text-[#686B78] mt-1">
            Hosting as <strong className="text-[#1C1C1C]">{currentStudent.name}</strong> • Pick a
            restaurant, add your snack, and invite friends to hit the threshold together.
          </p>
        </div>
      </div>

      <form onSubmit={handleCreateSubmit} className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Restaurant Picker + Menu */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Select Restaurant */}
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#1C1C1C] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FC8019] text-white text-xs font-extrabold flex items-center justify-center">
                  1
                </span>
                Select a Campus Restaurant
              </h2>
              <span className="text-xs font-semibold text-[#686B78]">
                {restaurants.length} nearby spots
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {restaurants.map((rest) => {
                const active = rest.id === selectedRestaurant.id;
                return (
                  <button
                    key={rest.id}
                    type="button"
                    onClick={() => handleSelectRestaurant(rest.id)}
                    className={`group flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-[#FC8019] bg-orange-50/50 ring-2 ring-[#FC8019]/20'
                        : 'border-gray-150 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <FoodImage
                      src={rest.coverImage}
                      alt={rest.name}
                      className="w-16 h-16 rounded-lg shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-sm font-extrabold text-[#1C1C1C] truncate">
                          {rest.name}
                        </p>
                        {active && (
                          <CheckCircle2 className="w-4 h-4 text-[#FC8019] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#686B78] truncate">{rest.cuisine}</p>
                      <div className="flex items-center gap-2 mt-1 text-[11px] font-semibold text-[#535665]">
                        <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold">
                          <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" />
                          {rest.rating}
                        </span>
                        <span>•</span>
                        <span>{rest.etaMinutes}</span>
                        <span>•</span>
                        <span>Min {formatINR(rest.minOrderValue)}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Restaurant Menu */}
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#1C1C1C] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#FC8019] text-white text-xs font-extrabold flex items-center justify-center">
                  2
                </span>
                Add Your Starter Items ({selectedRestaurant.name})
              </h2>
              <span className="text-xs font-bold text-[#FC8019]">
                {myItemCount} selected
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {selectedRestaurant.menu.map((item) => {
                const qty = getQty(item.id);
                return (
                  <div
                    key={item.id}
                    className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <FoodImage
                        src={item.image}
                        alt={item.name}
                        dietary={item.dietary}
                        showDietaryBadge
                        className="w-20 h-20 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-extrabold text-[#1C1C1C]">
                            {item.name}
                          </h3>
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
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => updateItemQty(item, 1)}
                          className="px-4 py-2 rounded-xl border-2 border-[#FC8019]/40 bg-white hover:bg-orange-50 text-[#FC8019] font-extrabold text-xs tracking-wide transition-colors"
                        >
                          + ADD
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] text-white px-2 py-1.5 shadow-xs">
                          <button
                            type="button"
                            onClick={() => updateItemQty(item, -1)}
                            aria-label={`Remove one ${item.name}`}
                            className="p-0.5 hover:bg-white/20 rounded"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-extrabold w-4 text-center tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateItemQty(item, 1)}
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
        </div>

        {/* Right 5 Cols: Group Rules, Pickup Point & Launch */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5">
            <h2 className="text-base font-extrabold text-[#1C1C1C] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#FC8019] text-white text-xs font-extrabold flex items-center justify-center">
                3
              </span>
              Group Goal &amp; Campus Pickup
            </h2>

            {/* Target Order Amount */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#686B78] flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#FC8019]" />
                Food-Only Minimum Target (excl. fees &amp; taxes)
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-extrabold text-[#686B78]">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={60}
                    max={1000}
                    step={10}
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(Number(e.target.value) || 0)}
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-gray-200 font-extrabold text-sm text-[#1C1C1C] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/25 focus:border-[#FC8019]"
                  />
                </div>
                <div className="flex gap-1.5">
                  {[150, 170, 200].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTargetAmount(preset)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                        targetAmount === preset
                          ? 'bg-orange-50 border-[#FC8019] text-[#C85A00]'
                          : 'border-gray-200 text-[#535665] hover:bg-gray-50'
                      }`}
                    >
                      ₹{preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-orange-50/60 border border-orange-200/70 px-3 py-2 text-[11px] text-[#535665] space-y-0.5">
                <p>
                  <strong className="text-[#1C1C1C]">Min group size: {MIN_GROUP_SIZE} members.</strong>{' '}
                  Shared fees ({formatINR(calculateTotalSharedFees(selectedRestaurant.sharedFees))}:
                  delivery ₹{selectedRestaurant.sharedFees.deliveryFee} + platform ₹
                  {selectedRestaurant.sharedFees.platformFee} + packaging ₹
                  {selectedRestaurant.sharedFees.packagingFee} + tax ₹
                  {selectedRestaurant.sharedFees.taxes}) are excluded from the food target.
                </p>
                <p>
                  Max shared fee authorisation:{' '}
                  <strong className="text-[#C85A00]">
                    {formatPaiseINR(
                      calculateMaxSharedFeeAuthPaise(
                        selectedRestaurant.sharedFees,
                        MIN_GROUP_SIZE
                      )
                    )}
                  </strong>{' '}
                  / member (captures less when 4+ join!).
                </p>
              </div>
            </div>

            {/* Pickup Point */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#686B78] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#FC8019]" />
                Common Campus Pickup Location
              </label>
              <div className="space-y-2">
                {pickupPoints.map((pt) => {
                  const selected = pt.id === pickupPointId;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => setPickupPointId(pt.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all ${
                        selected
                          ? 'border-[#FC8019] bg-orange-50/50'
                          : 'border-gray-150 hover:border-gray-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1C1C1C]">{pt.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-[#535665]">
                          {pt.zone}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#686B78] mt-0.5">{pt.landmark}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Countdown Duration */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#686B78] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#FC8019]" />
                Order Cutoff Timer
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[10, 15, 20, 30].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                      durationMinutes === mins
                        ? 'bg-[#1C1C1C] text-white border-[#1C1C1C]'
                        : 'bg-white border-gray-200 text-[#535665] hover:bg-gray-50'
                    }`}
                  >
                    {mins} mins
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Note */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[#686B78]">
                Group Message (Optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={100}
                placeholder="e.g. Ordering chai & snacks for Block B — hop in!"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-[#1C1C1C] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC8019]/25 focus:border-[#FC8019]"
              />
            </div>

            {/* Live Starter Basket Summary */}
            <div className="rounded-xl bg-[#FAFAFB] border border-gray-150 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#3D4152] flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-[#FC8019]" />
                  Your Starter Contribution
                </span>
                <span className="font-extrabold text-sm text-[#1C1C1C]">
                  {formatINR(mySubtotal)}
                </span>
              </div>

              {selectedItems.length > 0 ? (
                <ul className="space-y-1 text-xs text-[#535665]">
                  {selectedItems.map((it) => (
                    <li key={it.menuItemId} className="flex justify-between">
                      <span className="truncate pr-2">
                        {it.quantity} × {it.name}
                      </span>
                      <span className="font-semibold shrink-0">
                        {formatINR(it.price * it.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#686B78]">
                  Select at least 1 item from the menu on the left to start this group.
                </p>
              )}

              <ProgressMeter
                currentTotal={mySubtotal}
                targetAmount={targetAmount}
                compact
              />

              {!targetProgress.isReached && mySubtotal > 0 && (
                <p className="text-[11px] text-[#686B78]">
                  Friends need to add <strong>{formatINR(targetProgress.remaining)}</strong> more
                  after you share the invite code.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isCreating || selectedItems.length === 0}
              className="w-full py-3.5 px-5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] disabled:bg-gray-200 disabled:text-gray-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Invite Code...
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  Create Group &amp; Generate Invite Code
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
