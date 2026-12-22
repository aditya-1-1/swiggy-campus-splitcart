import React, { useState } from 'react';
import { ArrowRight, KeyRound, Users, X } from 'lucide-react';
import { useSplitCart } from '../context/SplitCartContext';
import { calculateGroupTotal, formatINR } from '../utils/calculations';

export const JoinCodeModal: React.FC = () => {
  const {
    joinModalOpen,
    setJoinModalOpen,
    joinGroupByCode,
    groups,
    getRestaurantById,
  } = useSplitCart();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!joinModalOpen) return null;

  const openGroups = groups.filter((g) => g.status === 'open').slice(0, 3);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = joinGroupByCode(code);
    if (result.ok) {
      setCode('');
      setJoinModalOpen(false);
    } else {
      setError(result.error ?? 'Could not find that group.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-subtle-pop">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#FC8019] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#1C1C1C]">Join via Invite Code</h2>
              <p className="text-xs text-[#686B78]">
                Enter a classmate&apos;s SplitCart code to add your items
              </p>
            </div>
          </div>
          <button
            onClick={() => setJoinModalOpen(false)}
            className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#686B78] mb-1.5">
              Group Invite Code
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setError(null);
              }}
              placeholder="e.g. CHA-170A"
              autoFocus
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-base font-bold tracking-widest uppercase text-[#1C1C1C] placeholder:font-normal placeholder:tracking-normal placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FC8019]/30 focus:border-[#FC8019]"
            />
            {error && <p className="text-xs font-medium text-red-600 mt-1.5">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
          >
            Enter Group Cart
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {openGroups.length > 0 && (
          <div className="mt-5 pt-4 border-t border-gray-100">
            <p className="text-xs font-bold text-[#686B78] uppercase tracking-wider mb-2.5">
              Or tap an active campus code
            </p>
            <div className="space-y-2">
              {openGroups.map((grp) => {
                const rest = getRestaurantById(grp.restaurantId);
                const total = calculateGroupTotal(grp);
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      const res = joinGroupByCode(grp.inviteCode);
                      if (res.ok) setJoinModalOpen(false);
                    }}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl border border-gray-150 hover:border-[#FC8019]/50 hover:bg-orange-50/40 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-orange-100 text-[#C85A00]">
                          {grp.inviteCode}
                        </span>
                        <span className="text-xs font-bold text-[#1C1C1C] truncate">
                          {rest?.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#686B78] mt-1 flex items-center gap-1.5">
                        <Users className="w-3 h-3" />
                        {grp.participants.length} students • {formatINR(total)} /{' '}
                        {formatINR(grp.targetAmount)}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#FC8019] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
