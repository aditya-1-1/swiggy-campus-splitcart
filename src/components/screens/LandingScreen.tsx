import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { useSplitCart } from '../../context/SplitCartContext';
import {
  calculateGroupTotal,
  calculateTargetProgress,
  formatINR,
} from '../../utils/calculations';
import { CountdownBadge } from '../CountdownBadge';
import { FoodImage } from '../FoodImage';
import { ProgressMeter } from '../ProgressMeter';

const EXAMPLE_SPLIT = [
  { name: 'Aarav', item: 'Chai + Samosa Pack', amount: 50, color: '#2563EB' },
  { name: 'Diya', item: 'Punjabi Samosa (2 pcs)', amount: 40, color: '#059669' },
  { name: 'Kabir', item: 'Irani Bun Maska', amount: 35, color: '#7C3AED' },
  { name: 'Meera', item: 'Lemon Peach Iced Tea', amount: 45, color: '#FC8019' },
];

export const LandingScreen: React.FC = () => {
  const { groups, now, navigate, getRestaurantById, getPickupPointById, joinGroup } =
    useSplitCart();

  const openGroups = groups.filter((g) => g.status === 'open').slice(0, 3);

  return (
    <div className="pb-16 overflow-x-hidden">
      {/* Hero Section */}
      <section className="bg-white border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 min-w-0 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-50 border border-orange-200/80 text-xs font-bold text-[#C85A00]">
                <Sparkles className="w-3.5 h-3.5 text-[#FC8019]" />
                Swiggy Campus • SplitCart Group Ordering
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1C1C1C] leading-[1.12]">
                Your cravings. Your budget.{' '}
                <span className="text-[#FC8019]">One group order.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#535665] leading-relaxed max-w-xl">
                SplitCart lets students on the same campus combine small ₹40–₹60 meals into
                one shared order to unlock delivery—while everyone pays strictly for their own
                items.
              </p>

              {/* Primary CTAs */}
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  onClick={() => navigate('create')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FC8019] hover:bg-[#E86F0C] text-white font-bold text-sm shadow-sm hover:shadow transition-all"
                >
                  <PlusCircle className="w-4 h-4" />
                  Create a Group
                </button>
                <button
                  onClick={() => navigate('join')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-orange-50/60 text-[#1C1C1C] font-bold text-sm border-2 border-gray-200 hover:border-[#FC8019] transition-all"
                >
                  <KeyRound className="w-4 h-4 text-[#FC8019]" />
                  Join a Group
                </button>
                <button
                  onClick={() => navigate('dashboard')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl text-sm font-bold text-[#FC8019] hover:bg-orange-50 transition-colors"
                >
                  Browse {openGroups.length} Live Groups
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Trust Micro-pills */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-semibold text-[#686B78]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Zero front-paying for friends
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-[#FC8019]" />
                  ₹40–₹60 cravings unlocked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#FC8019]" />
                  1 Common Campus Pickup
                </span>
              </div>
            </div>

            {/* Right Interactive Product Preview Card (₹50+₹40+₹35+₹45 = ₹170) */}
            <div className="lg:col-span-6 min-w-0">
              <div className="bg-white rounded-2xl border border-gray-200/90 shadow-xl shadow-orange-950/5 overflow-hidden">
                {/* Preview Banner */}
                <div className="relative h-40">
                  <FoodImage
                    src="/images/chai-samosa.jpg"
                    alt="Chai Point Campus Express SplitCart Example"
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#1C1C1C] text-[11px] font-extrabold shadow-sm">
                      LIVE EXAMPLE • 4 STUDENTS
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <p className="text-xs font-medium text-white/85">
                        Chai Point Campus Express
                      </p>
                      <h2 className="text-lg font-extrabold leading-tight">
                        Hostel Block B • 5 PM Craving Run
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-xs font-extrabold shadow">
                      ₹170 Combined
                    </span>
                  </div>
                </div>

                {/* Split Breakdown */}
                <div className="p-5 space-y-4">
                  <ProgressMeter currentTotal={170} targetAmount={150} compact />

                  <div className="divide-y divide-gray-100 rounded-xl border border-gray-100 bg-[#FAFAFB]">
                    {EXAMPLE_SPLIT.map((row) => (
                      <div
                        key={row.name}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-6 h-6 rounded-full text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: row.color }}
                          >
                            {row.name[0]}
                          </span>
                          <div className="min-w-0">
                            <span className="font-bold text-[#1C1C1C]">{row.name}</span>
                            <span className="text-[#686B78] mx-1.5">•</span>
                            <span className="text-[#535665] truncate">{row.item}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold text-[#1C1C1C]">
                            {formatINR(row.amount)}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            Own Pay
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#686B78] font-medium flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#FC8019]" />
                      Pickup: Hostel Block B Courtyard
                    </span>
                    <button
                      onClick={() => navigate('dashboard')}
                      className="font-bold text-[#FC8019] hover:text-[#E86F0C] inline-flex items-center gap-1"
                    >
                      Try it live
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works: 3 Simple Steps */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#FC8019] mb-1">
              How SplitCart Works
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1C1C1C]">
              Three steps from craving to campus pickup
            </h2>
          </div>
          <p className="text-sm text-[#686B78] max-w-md">
            No minimum-order stress. No chasing friends for ₹45 UPI transfers afterwards.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              icon: Users,
              title: 'Create or Join a Group',
              desc: 'Pick a campus-favorite restaurant, choose a common pickup point, and share a 6-character invite code—or join an active order nearby.',
            },
            {
              step: '02',
              icon: PlusCircle,
              title: 'Add Your ₹40–₹60 Craving',
              desc: 'Each student adds only what they want. Watch individual subtotals combine in real time to unlock the restaurant minimum order threshold.',
            },
            {
              step: '03',
              icon: ShieldCheck,
              title: 'Pay Individually, Pick Up Together',
              desc: 'Checkout shows strictly your own items and amount. Once everyone pays their own share, one consolidated Swiggy delivery arrives at your campus spot.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#FC8019] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-extrabold tracking-widest text-gray-300">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#1C1C1C] mb-2">{item.title}</h3>
                <p className="text-sm text-[#686B78] leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Active Campus Orders Preview */}
      {openGroups.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FC8019] mb-1">
                Happening Right Now
              </p>
              <h2 className="text-2xl font-extrabold text-[#1C1C1C]">
                Jump into an open campus group
              </h2>
            </div>
            <button
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center gap-1 text-sm font-bold text-[#FC8019] hover:text-[#E86F0C]"
            >
              View All Groups
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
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
                  className="group bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col"
                >
                  <div className="relative h-36">
                    <FoodImage
                      src={rest?.coverImage ?? '/images/chai-samosa.jpg'}
                      alt={rest?.name ?? 'Restaurant'}
                      className="w-full h-full"
                    />
                    <div className="absolute top-3 left-3">
                      <span className="font-mono text-[11px] font-extrabold px-2 py-1 rounded-lg bg-white/95 text-[#1C1C1C] shadow-sm">
                        {grp.inviteCode}
                      </span>
                    </div>
                    <div className="absolute top-3 right-3">
                      <CountdownBadge expiresAt={grp.expiresAt} now={now} compact />
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-extrabold text-[#1C1C1C] text-base leading-snug">
                        {rest?.name}
                      </h3>
                      <p className="text-xs text-[#686B78] flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-[#FC8019] shrink-0" />
                        <span className="truncate">{pickup?.name}</span>
                      </p>
                    </div>

                    <ProgressMeter
                      currentTotal={total}
                      targetAmount={grp.targetAmount}
                      compact
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-semibold text-[#686B78]">
                        {grp.participants.length} students •{' '}
                        {isReached ? 'Unlocked!' : `Add ${formatINR(remaining)}`}
                      </span>
                      <button
                        onClick={() => joinGroup(grp.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#FC8019] hover:bg-[#E86F0C] text-white text-xs font-bold transition-colors"
                      >
                        Join Group
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
