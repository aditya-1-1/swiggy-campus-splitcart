import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  KeyRound,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useSplitCart } from '../../context/SplitCartContext';
import {
  calculateGroupTotal,
  calculateTargetProgress,
  formatINR,
} from '../../utils/calculations';
import { CountdownBadge } from '../CountdownBadge';
import { FoodImage } from '../FoodImage';

export const JoinGroupScreen: React.FC = () => {
  const {
    groups,
    currentStudent,
    pendingInviteCode,
    setPendingInviteCode,
    now,
    joinGroupByCode,
    joinGroup,
    navigate,
    getRestaurantById,
    getPickupPointById,
  } = useSplitCart();

  const [codeInput, setCodeInput] = useState(pendingInviteCode);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pendingInviteCode) {
      setCodeInput(pendingInviteCode);
    }
  }, [pendingInviteCode]);

  const openGroups = groups.filter((g) => g.status === 'open');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = joinGroupByCode(codeInput);
    if (result.ok) {
      setPendingInviteCode('');
    } else {
      setError(result.error ?? 'Group code not found.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-16 space-y-8">
      <div>
        <button
          onClick={() => navigate('dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#686B78] hover:text-[#1C1C1C] mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Dashboard
        </button>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1C1C]">
          Join a Campus SplitCart Group
        </h1>
        <p className="text-sm text-[#686B78] mt-1">
          Enter an invite code shared by a classmate—you&apos;ll see everyone&apos;s contributions
          and pay strictly for your own items.
        </p>
      </div>

      {/* Invite Code Entry Card */}
      <div className="bg-white rounded-3xl border border-gray-150 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-orange-50 text-[#FC8019] flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#1C1C1C]">
              Have a Group Invite Code?
            </h2>
            <p className="text-xs text-[#686B78]">
              Joining as <strong className="text-[#1C1C1C]">{currentStudent.name}</strong> (
              {currentStudent.hostel})
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value.toUpperCase());
              setError(null);
            }}
            placeholder="Enter code (e.g. CHA-170A)"
            className="flex-1 px-4 py-3.5 rounded-xl border border-gray-200 font-mono text-base font-extrabold tracking-widest uppercase text-[#1C1C1C] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC8019]/25 focus:border-[#FC8019]"
          />
          <button
            type="submit"
            className="px-6 py-3.5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors shrink-0"
          >
            Join Group Cart
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {error && (
          <p className="text-xs font-semibold text-red-600 mt-2.5 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2">
            {error}
          </p>
        )}

        <div className="mt-4 flex items-center gap-2 text-xs text-[#686B78]">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Individual Payment Guarantee: Joining never asks you to pay for anyone else&apos;s
            order.
          </span>
        </div>
      </div>

      {/* Active Open Campus Groups for Quick Join */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#1C1C1C]">
            Active Open Invite Codes on Campus
          </h2>
          <span className="text-xs font-semibold text-[#686B78]">
            Tap any group to join instantly
          </span>
        </div>

        {openGroups.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-8 text-center">
            <p className="text-sm font-bold text-[#1C1C1C]">
              No open groups right now.
            </p>
            <button
              onClick={() => navigate('create')}
              className="mt-3 px-4 py-2 rounded-xl bg-[#FC8019] text-white text-xs font-bold"
            >
              Start the First Group
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {openGroups.map((grp) => {
              const rest = getRestaurantById(grp.restaurantId);
              const pickup = getPickupPointById(grp.pickupPointId);
              const total = calculateGroupTotal(grp);
              const { remaining, isReached } = calculateTargetProgress(
                total,
                grp.targetAmount
              );

              return (
                <div
                  key={grp.id}
                  className="bg-white rounded-2xl border border-gray-150 shadow-sm hover:border-[#FC8019]/50 transition-all p-4 flex gap-3.5 items-center"
                >
                  <FoodImage
                    src={rest?.coverImage ?? '/images/chai-samosa.jpg'}
                    alt={rest?.name ?? 'Restaurant'}
                    className="w-20 h-20 rounded-xl shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-orange-50 text-[#C85A00] border border-orange-200">
                        {grp.inviteCode}
                      </span>
                      <CountdownBadge expiresAt={grp.expiresAt} now={now} compact />
                    </div>
                    <h3 className="text-sm font-extrabold text-[#1C1C1C] truncate">
                      {rest?.name}
                    </h3>
                    <p className="text-[11px] text-[#686B78] flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-[#FC8019] shrink-0" />
                      {pickup?.name}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] font-semibold text-[#535665] flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {grp.participants.length} in •{' '}
                        {isReached ? (
                          <strong className="text-emerald-700">Target Met</strong>
                        ) : (
                          <span>{formatINR(remaining)} left</span>
                        )}
                      </span>
                      <button
                        onClick={() => joinGroup(grp.id)}
                        className="text-xs font-extrabold text-[#FC8019] hover:text-[#E86F0C] inline-flex items-center gap-0.5"
                      >
                        Join
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
