import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  KeyRound,
  LayoutGrid,
  MapPin,
  PlusCircle,
  RotateCcw,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import { useSplitCart } from '../context/SplitCartContext';
import { CAMPUS_NAME } from '../data/mockData';
import { getInitials } from '../utils/calculations';

export const Navbar: React.FC = () => {
  const {
    activeScreen,
    activeGroup,
    navigate,
    students,
    currentStudent,
    selectStudent,
    addCustomStudent,
    setJoinModalOpen,
    resetDemoData,
  } = useSplitCart();

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [addingStudent, setAddingStudent] = useState(false);
  const [newName, setNewName] = useState('');
  const [newHostel, setNewHostel] = useState('');

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addCustomStudent(newName, newHostel);
    setNewName('');
    setNewHostel('');
    setAddingStudent(false);
    setProfileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <button
            onClick={() => navigate('landing')}
            className="flex items-center gap-2 text-left group shrink-0"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#FC8019] text-white flex items-center justify-center shadow-sm group-hover:bg-[#E86F0C] transition-colors shrink-0">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.3]" />
            </div>
            <div className="leading-tight">
              <div className="flex flex-col sm:flex-row sm:items-center sm:gap-1.5">
                <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#1C1C1C] whitespace-nowrap">
                  Swiggy Campus
                </span>
                <span className="w-fit text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.25 sm:py-0.5 rounded-md bg-orange-50 text-[#FC8019] border border-orange-200/80 whitespace-nowrap">
                  SplitCart
                </span>
              </div>
              <p className="text-[11px] text-[#686B78] hidden lg:flex items-center gap-1 whitespace-nowrap">
                <MapPin className="w-3 h-3 text-[#FC8019]" />
                {CAMPUS_NAME}
              </p>
            </div>
          </button>
        </div>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-1 bg-gray-100/80 p-1 rounded-xl shrink-0">
          <button
            onClick={() => navigate('dashboard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              activeScreen === 'dashboard'
                ? 'bg-white text-[#1C1C1C] shadow-sm'
                : 'text-[#686B78] hover:text-[#1C1C1C]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            Live Groups
          </button>
          <button
            onClick={() => navigate('create')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              activeScreen === 'create'
                ? 'bg-white text-[#1C1C1C] shadow-sm'
                : 'text-[#686B78] hover:text-[#1C1C1C]'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5 shrink-0" />
            Create Group
          </button>
          <button
            onClick={() => navigate('join')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              activeScreen === 'join'
                ? 'bg-white text-[#1C1C1C] shadow-sm'
                : 'text-[#686B78] hover:text-[#1C1C1C]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            Join via Code
          </button>
          {activeGroup && (
            <button
              onClick={() =>
                navigate(
                  activeGroup.status === 'open' || activeGroup.status === 'locked'
                    ? 'room'
                    : 'confirmation',
                  activeGroup.id
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                activeScreen === 'room' ||
                activeScreen === 'checkout' ||
                activeScreen === 'confirmation'
                  ? 'bg-[#FC8019] text-white shadow-sm'
                  : 'text-[#FC8019] bg-orange-50 hover:bg-orange-100/70'
              }`}
            >
              {activeGroup.inviteCode}
            </button>
          )}
        </nav>

        {/* Right Controls: Quick Code + Student Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setJoinModalOpen(true)}
            className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 hover:border-[#FC8019] text-xs font-bold text-[#3D4152] hover:text-[#FC8019] whitespace-nowrap transition-colors"
            title="Enter an invite code"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Code
          </button>

          {/* Student Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setProfileMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 sm:gap-2 pl-1 pr-2 sm:pl-1.5 sm:pr-2.5 py-1 rounded-full border border-gray-200 hover:border-gray-300 bg-white transition-colors shrink-0"
              title="Switch active student to test multi-student SplitCart"
            >
              <span
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-full text-white text-[11px] sm:text-xs font-extrabold flex items-center justify-center shrink-0"
                style={{ backgroundColor: currentStudent.avatarColor }}
              >
                {getInitials(currentStudent.name)}
              </span>
              <span className="text-xs font-bold text-[#1C1C1C] max-w-[64px] sm:max-w-[90px] truncate">
                {currentStudent.name.split(' ')[0]}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#686B78] shrink-0" />
            </button>

            {profileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setAddingStudent(false);
                  }}
                />
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-gray-100 p-3 z-50 animate-subtle-pop">
                  <div className="px-2 pb-2 mb-2 border-b border-gray-100">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FC8019]">
                      Active Student Profile
                    </p>
                    <p className="text-[11px] text-[#686B78] mt-0.5">
                      Switch students anytime to test separate carts &amp; individual payments.
                    </p>
                  </div>

                  <div className="space-y-1 max-h-56 overflow-y-auto custom-scroll">
                    {students.map((stu) => {
                      const active = stu.id === currentStudent.id;
                      return (
                        <button
                          key={stu.id}
                          onClick={() => {
                            selectStudent(stu.id);
                            setProfileMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                            active ? 'bg-orange-50 text-[#1C1C1C]' : 'hover:bg-gray-50'
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-full text-white text-[11px] font-extrabold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: stu.avatarColor }}
                          >
                            {getInitials(stu.name)}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-[#1C1C1C] truncate">{stu.name}</p>
                            <p className="text-[10px] text-[#686B78] truncate">{stu.hostel}</p>
                          </div>
                          {active && <Check className="w-4 h-4 text-[#FC8019] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 pt-2 border-t border-gray-100 space-y-1.5">
                    {!addingStudent ? (
                      <button
                        onClick={() => setAddingStudent(true)}
                        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-[#FC8019] bg-orange-50/70 hover:bg-orange-50 transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Add Custom Student
                      </button>
                    ) : (
                      <form onSubmit={handleAddStudent} className="space-y-2 p-1">
                        <input
                          type="text"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Student full name"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-gray-200 focus:outline-none focus:border-[#FC8019]"
                          required
                        />
                        <input
                          type="text"
                          value={newHostel}
                          onChange={(e) => setNewHostel(e.target.value)}
                          placeholder="Hostel & Room (e.g. Block C - 204)"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-gray-200 focus:outline-none focus:border-[#FC8019]"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="submit"
                            className="flex-1 py-1.5 rounded-lg bg-[#FC8019] text-white text-xs font-bold"
                          >
                            Save &amp; Switch
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingStudent(false)}
                            className="px-2.5 py-1.5 rounded-lg bg-gray-100 text-xs font-semibold text-[#686B78]"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    <button
                      onClick={() => {
                        resetDemoData();
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-[11px] font-semibold text-[#686B78] hover:bg-gray-100 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset Demo Campus Groups
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Bottom-of-Header Quick Tabs */}
      <div className="md:hidden border-t border-gray-100 px-3 py-1.5 flex items-center justify-between gap-1 bg-white overflow-x-auto no-scrollbar">
        <button
          onClick={() => navigate('dashboard')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold whitespace-nowrap ${
            activeScreen === 'dashboard'
              ? 'bg-orange-50 text-[#FC8019]'
              : 'text-[#686B78]'
          }`}
        >
          Live Groups
        </button>
        <button
          onClick={() => navigate('create')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold whitespace-nowrap ${
            activeScreen === 'create' ? 'bg-orange-50 text-[#FC8019]' : 'text-[#686B78]'
          }`}
        >
          + Create
        </button>
        <button
          onClick={() => navigate('join')}
          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold whitespace-nowrap ${
            activeScreen === 'join' ? 'bg-orange-50 text-[#FC8019]' : 'text-[#686B78]'
          }`}
        >
          Join Code
        </button>
        {activeGroup && (
          <button
            onClick={() =>
              navigate(
                activeGroup.status === 'open' || activeGroup.status === 'locked'
                  ? 'room'
                  : 'confirmation',
                activeGroup.id
              )
            }
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold whitespace-nowrap ${
              activeScreen === 'room' ||
              activeScreen === 'checkout' ||
              activeScreen === 'confirmation'
                ? 'bg-[#FC8019] text-white'
                : 'text-[#FC8019] bg-orange-50'
            }`}
          >
            {activeGroup.inviteCode}
          </button>
        )}
      </div>
    </header>
  );
};
