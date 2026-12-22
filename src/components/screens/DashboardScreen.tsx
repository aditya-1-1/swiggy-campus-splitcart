import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  KeyRound,
  Lock,
  MapPin,
  PlusCircle,
  Search,
  Star,
  Truck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useSplitCart } from '../../context/SplitCartContext';
import {
  calculateGroupFoodTotal,
  calculateMaxSharedFeeAuthPaise,
  calculatePaymentSummary,
  calculateSoloSavings,
  calculateTargetProgress,
  calculateTotalSharedFees,
  formatINR,
  formatPaiseINR,
  getActiveMembersWithItems,
  getInitials,
} from '../../utils/calculations';
import { CountdownBadge } from '../CountdownBadge';
import { FoodImage } from '../FoodImage';
import { ProgressMeter } from '../ProgressMeter';

type StatusFilter = 'all' | 'open' | 'locked' | 'confirmed' | 'cancelled';

export const DashboardScreen: React.FC = () => {
  const {
    groups,
    pickupPoints,
    currentStudent,
    now,
    navigate,
    joinGroup,
    setJoinModalOpen,
    getRestaurantById,
    getPickupPointById,
  } = useSplitCart();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPickupId, setSelectedPickupId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const stats = useMemo(() => {
    const openCount = groups.filter(
      (g) => g.status === 'open' || g.status === 'locked'
    ).length;
    const totalStudents = groups.reduce(
      (acc, g) => acc + getActiveMembersWithItems(g).length,
      0
    );
    const totalSaved = groups.reduce((acc, g) => {
      if (g.status === 'cancelled') return acc;
      const rest = getRestaurantById(g.restaurantId);
      return (
        acc +
        calculateSoloSavings(
          rest?.soloDeliveryFee ?? 35,
          getActiveMembersWithItems(g).length,
          g.sharedFees.deliveryFee
        )
      );
    }, 0);
    return { openCount, totalStudents, totalSaved };
  }, [groups, getRestaurantById]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groups.filter((grp) => {
      const rest = getRestaurantById(grp.restaurantId);
      const pickup = getPickupPointById(grp.pickupPointId);

      if (selectedPickupId !== 'all' && grp.pickupPointId !== selectedPickupId) {
        return false;
      }
      if (statusFilter === 'open' && grp.status !== 'open') return false;
      if (
        statusFilter === 'locked' &&
        grp.status !== 'locked' &&
        grp.status !== 'awaiting_restaurant'
      ) {
        return false;
      }
      if (
        statusFilter === 'confirmed' &&
        !['confirmed', 'preparing', 'out_for_delivery', 'delivered'].includes(grp.status)
      ) {
        return false;
      }
      if (statusFilter === 'cancelled' && grp.status !== 'cancelled') return false;

      if (q) {
        const hay = [
          rest?.name ?? '',
          rest?.cuisine ?? '',
          grp.inviteCode,
          pickup?.name ?? '',
          grp.note ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [groups, searchQuery, selectedPickupId, statusFilter, getRestaurantById, getPickupPointById]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-16 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1C1C]">
            Campus SplitCart Dashboard
          </h1>
          <p className="text-sm text-[#686B78] mt-1">
            Minimum 3 students per group • Food-only target • Individual payment authorisation &amp;
            paise-exact fee split.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setJoinModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#FC8019] text-sm font-bold text-[#1C1C1C] whitespace-nowrap transition-colors"
          >
            <KeyRound className="w-4 h-4 text-[#FC8019] shrink-0" />
            Enter Code
          </button>
          <button
            onClick={() => navigate('create')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-sm font-bold whitespace-nowrap shadow-sm transition-colors"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            Create Group
          </button>
        </div>
      </div>

      {/* Live Campus KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#FC8019] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#686B78]">Active Campus Groups</p>
            <p className="text-xl font-extrabold text-[#1C1C1C]">{stats.openCount} live now</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#686B78]">Net Delivery Fees Saved</p>
            <p className="text-xl font-extrabold text-[#1C1C1C]">
              {formatINR(stats.totalSaved)}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#686B78]">Active Student Carts</p>
            <p className="text-xl font-extrabold text-[#1C1C1C]">
              {stats.totalStudents} orders pooled
            </p>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurant, invite code (e.g. CHA-170A), or pickup point..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm text-[#1C1C1C] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC8019]/25 focus:border-[#FC8019]"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <Filter className="w-4 h-4 text-[#686B78] shrink-0 hidden sm:block" />
            {(
              [
                { id: 'all', label: 'All Groups' },
                { id: 'open', label: 'Open' },
                { id: 'locked', label: 'Locked / Auth' },
                { id: 'confirmed', label: 'Confirmed' },
                { id: 'cancelled', label: 'Cancelled' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[#1C1C1C] text-white'
                    : 'bg-gray-100 text-[#535665] hover:bg-gray-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pickup Point Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 pb-0.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#686B78] shrink-0 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#FC8019]" />
            Pickup:
          </span>
          <button
            onClick={() => setSelectedPickupId('all')}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
              selectedPickupId === 'all'
                ? 'bg-orange-50 border-[#FC8019] text-[#C85A00]'
                : 'bg-white border-gray-200 text-[#535665] hover:border-gray-300'
            }`}
          >
            All Campus Spots
          </button>
          {pickupPoints.map((pt) => (
            <button
              key={pt.id}
              onClick={() => setSelectedPickupId(pt.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                selectedPickupId === pt.id
                  ? 'bg-orange-50 border-[#FC8019] text-[#C85A00]'
                  : 'bg-white border-gray-200 text-[#535665] hover:border-gray-300'
              }`}
            >
              {pt.name}
            </button>
          ))}
        </div>
      </div>

      {/* Group Cards Grid */}
      {filteredGroups.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#FC8019] flex items-center justify-center mx-auto mb-3">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-extrabold text-[#1C1C1C]">
            No matching campus groups found
          </h3>
          <p className="text-sm text-[#686B78] mt-1 max-w-md mx-auto">
            Try clearing your filters or start a brand new SplitCart group for your craving.
          </p>
          <div className="flex items-center justify-center gap-3 mt-5">
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedPickupId('all');
                setStatusFilter('all');
              }}
              className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-bold text-[#3D4152] hover:bg-gray-50"
            >
              Reset Filters
            </button>
            <button
              onClick={() => navigate('create')}
              className="px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-sm font-bold"
            >
              Create a Group
            </button>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filteredGroups.map((grp) => {
            const rest = getRestaurantById(grp.restaurantId);
            const pickup = getPickupPointById(grp.pickupPointId);
            const foodTotal = calculateGroupFoodTotal(grp);
            const paymentSummary = calculatePaymentSummary(grp);
            const sharedFeeTotal = calculateTotalSharedFees(grp.sharedFees);
            const maxFeeHold = calculateMaxSharedFeeAuthPaise(
              grp.sharedFees,
              grp.minGroupSize
            );
            const activeMembers = getActiveMembersWithItems(grp).length;
            const isMember = grp.participants.some(
              (p) => p.studentId === currentStudent.id
            );
            const isConfirmed = [
              'confirmed',
              'preparing',
              'out_for_delivery',
              'delivered',
            ].includes(grp.status);
            const isCancelled = grp.status === 'cancelled';
            const isLocked = grp.status === 'locked';
            const isAwaitingRestaurant = grp.status === 'awaiting_restaurant';
            const { isReached } = calculateTargetProgress(foodTotal, grp.targetAmount);

            return (
              <div
                key={grp.id}
                className="group bg-white rounded-2xl border border-gray-150 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col"
              >
                {/* Cover + Top Badges */}
                <div className="relative h-44">
                  <FoodImage
                    src={rest?.coverImage ?? '/images/chai-samosa.jpg'}
                    alt={rest?.name ?? 'Restaurant'}
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                  <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-white/95 text-[#1C1C1C] shadow-sm">
                      {grp.inviteCode}
                    </span>
                    {isMember && (
                      <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-[#FC8019] text-white shadow-sm">
                        You&apos;re In
                      </span>
                    )}
                    {isLocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-blue-600 text-white shadow-sm">
                        <Lock className="w-3 h-3" />
                        Carts Locked
                      </span>
                    )}
                    {isAwaitingRestaurant && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-500 text-white shadow-sm">
                        <Clock className="w-3 h-3" />
                        Restaurant Review
                      </span>
                    )}
                    {isCancelled && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-red-600 text-white shadow-sm">
                        <XCircle className="w-3 h-3" />
                        Cancelled
                      </span>
                    )}
                  </div>

                  <div className="absolute top-3 right-3">
                    {!isCancelled && (
                      <CountdownBadge
                        expiresAt={
                          isAwaitingRestaurant && grp.restaurantResponseDeadlineAt
                            ? grp.restaurantResponseDeadlineAt
                            : grp.expiresAt
                        }
                        now={now}
                        isClosed={isConfirmed}
                      />
                    )}
                  </div>

                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <h2 className="text-lg font-extrabold truncate">{rest?.name}</h2>
                      <p className="text-xs text-white/85 truncate">{rest?.cuisine}</p>
                    </div>
                    {rest && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-xs font-bold shrink-0">
                        <Star className="w-3 h-3 fill-white" />
                        {rest.rating}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    {grp.note && (
                      <p className="text-xs text-[#535665] bg-[#FAFAFB] border border-gray-100 rounded-xl px-3 py-2 italic">
                        &ldquo;{grp.note}&rdquo;
                      </p>
                    )}

                    <ProgressMeter
                      currentTotal={foodTotal}
                      targetAmount={grp.targetAmount}
                    />

                    {/* Shared Fees & Min 3 Members Transparency */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#FAFAFB] rounded-xl px-3 py-2 border border-gray-100">
                      <span className="font-semibold text-[#535665]">
                        Members:{' '}
                        <strong
                          className={
                            activeMembers >= grp.minGroupSize
                              ? 'text-emerald-700'
                              : 'text-[#C85A00]'
                          }
                        >
                          {activeMembers}/{grp.minGroupSize} min
                        </strong>
                      </span>
                      <span className="font-semibold text-[#535665]">
                        Shared fees {formatINR(sharedFeeTotal)} (max hold{' '}
                        <strong className="text-[#1C1C1C]">
                          {formatPaiseINR(maxFeeHold)}
                        </strong>
                        /student)
                      </span>
                    </div>

                    {/* Participants & Pickup Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {grp.participants.slice(0, 4).map((p) => (
                            <span
                              key={p.studentId}
                              title={`${p.name}`}
                              className="w-7 h-7 rounded-full border-2 border-white text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs"
                              style={{ backgroundColor: p.avatarColor }}
                            >
                              {getInitials(p.name)}
                            </span>
                          ))}
                        </div>
                        <span className="text-xs font-semibold text-[#535665]">
                          {isConfirmed
                            ? `${paymentSummary.capturedCount} captured`
                            : isCancelled
                              ? `${paymentSummary.releasedCount} released • ₹0 captured`
                              : isLocked || isAwaitingRestaurant
                                ? `${paymentSummary.authorisedCount}/${paymentSummary.activeMembersCount} authorised`
                                : isReached && activeMembers >= grp.minGroupSize
                                  ? 'Ready to lock'
                                  : `${grp.participants.length} joined`}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#535665]">
                        <MapPin className="w-3.5 h-3.5 text-[#FC8019]" />
                        {pickup?.name}
                      </span>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                    <div className="text-xs text-[#686B78]">
                      {isConfirmed ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          {grp.status === 'delivered'
                            ? 'Delivered at Pickup Point'
                            : grp.status === 'out_for_delivery'
                              ? 'Out for Campus Delivery'
                              : 'Confirmed & Captured'}
                        </span>
                      ) : isCancelled ? (
                        <span className="inline-flex items-center gap-1 font-bold text-red-600">
                          <XCircle className="w-4 h-4" />
                          Cancelled • All holds released
                        </span>
                      ) : isAwaitingRestaurant ? (
                        <span className="font-bold text-amber-700">
                          Awaiting restaurant response (5:00)
                        </span>
                      ) : isLocked ? (
                        <span className="font-bold text-blue-700">
                          Carts locked • Authorise individual holds
                        </span>
                      ) : (
                        <span>
                          Est. {rest?.etaMinutes} • Food target only
                        </span>
                      )}
                    </div>

                    {isConfirmed || isCancelled || isAwaitingRestaurant ? (
                      <button
                        onClick={() => navigate('confirmation', grp.id)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold transition-colors shrink-0 ${
                          isCancelled
                            ? 'bg-slate-700 hover:bg-slate-800'
                            : isAwaitingRestaurant
                              ? 'bg-amber-600 hover:bg-amber-700'
                              : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {isCancelled
                          ? 'View Summary'
                          : isAwaitingRestaurant
                            ? 'Restaurant Status'
                            : 'Track & Pickup'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => joinGroup(grp.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white text-xs font-bold transition-colors shrink-0"
                      >
                        {isLocked
                          ? 'Authorise / View'
                          : isMember
                            ? 'Open Group Cart'
                            : 'Join Group'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
