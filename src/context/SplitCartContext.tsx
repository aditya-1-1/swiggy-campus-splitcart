import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CAMPUS_PICKUP_POINTS, DEMO_STUDENTS, RESTAURANTS } from '../data/mockData';
import { swiggyProvider } from '../services/swiggyAdapter';
import type {
  AppScreen,
  CampusPickupPoint,
  CartItem,
  GroupOrder,
  GroupStatus,
  MenuItem,
  PaymentMethod,
  PaymentReceipt,
  Restaurant,
  StudentProfile,
  ToastMessage,
} from '../types/splitcart';
import {
  calculateActualSharedFeeSharesPaise,
  calculateMaxSharedFeeAuthPaise,
  calculateParticipantSubtotal,
  canLockGroupCarts,
  canSubmitToRestaurant,
  evaluatePostFailureValidity,
  formatPaiseINR,
  generateIndividualPickupCode,
  generateInviteCode,
  MIN_GROUP_SIZE,
  PAYMENT_RETRY_WINDOW_MS,
  RESTAURANT_TIMEOUT_MS,
  rupeesToPaise,
} from '../utils/calculations';

const STUDENTS_STORAGE_KEY = 'swiggy_campus_splitcart_students_v1';
const ACTIVE_STUDENT_KEY = 'swiggy_campus_splitcart_active_student_v1';

interface CreateGroupInput {
  restaurantId: string;
  pickupPointId: string;
  targetAmount: number;
  durationMinutes: number;
  initialItems: CartItem[];
  note?: string;
}

interface SplitCartContextValue {
  restaurants: Restaurant[];
  pickupPoints: CampusPickupPoint[];
  groups: GroupOrder[];
  students: StudentProfile[];
  currentStudent: StudentProfile;
  activeScreen: AppScreen;
  activeGroupId: string | null;
  activeGroup: GroupOrder | null;
  pendingInviteCode: string;
  now: number;
  toasts: ToastMessage[];
  joinModalOpen: boolean;
  setJoinModalOpen: (open: boolean) => void;
  setPendingInviteCode: (code: string) => void;
  navigate: (screen: AppScreen, groupId?: string | null) => void;
  selectStudent: (studentId: string) => void;
  addCustomStudent: (name: string, hostel: string) => StudentProfile;
  createGroup: (input: CreateGroupInput) => GroupOrder;
  findGroupByCode: (code: string) => GroupOrder | undefined;
  joinGroup: (groupId: string) => boolean;
  joinGroupByCode: (code: string) => { ok: boolean; group?: GroupOrder; error?: string };
  leaveGroup: (groupId: string) => void;
  updatePersonalItemQuantity: (groupId: string, item: MenuItem, delta: number) => void;
  clearPersonalCart: (groupId: string) => void;

  // Role assignment & acceptance (Rule 13)
  assignReceiver: (groupId: string, studentId: string) => void;
  assignBackup: (groupId: string, studentId: string) => void;
  acceptReceiverRole: (groupId: string) => void;
  acceptBackupRole: (groupId: string) => void;
  demoAcceptNominatedRoles: (groupId: string) => void;

  // Cart locking before payment authorisation (Rule 5)
  lockGroupCarts: (groupId: string) => boolean;

  // Individual payment authorisation, failure, retry & expiry (Rules 2-10)
  authoriseIndividualPayment: (
    groupId: string,
    method: PaymentMethod,
    methodDetail: string
  ) => Promise<PaymentReceipt>;
  simulateIndividualPaymentFailure: (
    groupId: string,
    studentId?: string,
    reason?: string
  ) => void;
  simulateRemainingAuthorisations: (
    groupId: string,
    excludeStudentId?: string
  ) => Promise<void>;
  expireRetryWindow: (groupId: string) => void;

  // Restaurant 5-minute acceptance flow (Rules 11 & 12)
  submitToRestaurant: (groupId: string) => boolean;
  respondAsRestaurant: (
    groupId: string,
    decision: 'accept' | 'reject' | 'timeout'
  ) => Promise<void>;

  // Delivery tracking, Backup OTP takeover, Individual pickup codes (Rules 14 & 15)
  advanceDeliveryStage: (groupId: string) => void;
  takeOverAsBackup: (groupId: string) => void;
  markStudentCollected: (groupId: string, studentId: string) => void;

  extendGroupTimer: (groupId: string, extraMinutes?: number) => void;
  resetDemoData: () => void;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  getRestaurantById: (id: string) => Restaurant | undefined;
  getPickupPointById: (id: string) => CampusPickupPoint | undefined;
}

const SplitCartContext = createContext<SplitCartContextValue | null>(null);

const AVATAR_PALETTE = ['#FC8019', '#2563EB', '#059669', '#7C3AED', '#DB2777', '#0D9488', '#D97706'];

function loadStudents(): StudentProfile[] {
  try {
    const raw = window.localStorage.getItem(STUDENTS_STORAGE_KEY);
    if (!raw) return DEMO_STUDENTS;
    const parsed = JSON.parse(raw) as StudentProfile[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEMO_STUDENTS;
  } catch {
    return DEMO_STUDENTS;
  }
}

export const SplitCartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [groups, setGroups] = useState<GroupOrder[]>(() => swiggyProvider.loadGroups());
  const [students, setStudents] = useState<StudentProfile[]>(() => loadStudents());
  const [currentStudentId, setCurrentStudentId] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(ACTIVE_STUDENT_KEY);
      return saved || DEMO_STUDENTS[0].id;
    } catch {
      return DEMO_STUDENTS[0].id;
    }
  });
  const [activeScreen, setActiveScreen] = useState<AppScreen>('landing');
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [pendingInviteCode, setPendingInviteCode] = useState<string>('');
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [now, setNow] = useState<number>(() => Date.now());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Tick every second for real-time countdown timers
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Persist groups to localStorage
  useEffect(() => {
    swiggyProvider.saveGroups(groups);
  }, [groups]);

  // Persist custom students
  useEffect(() => {
    try {
      window.localStorage.setItem(STUDENTS_STORAGE_KEY, JSON.stringify(students));
    } catch {
      // ignore
    }
  }, [students]);

  // Persist active student selection
  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_STUDENT_KEY, currentStudentId);
    } catch {
      // ignore
    }
  }, [currentStudentId]);

  // Detect shareable invite link query param (?code=CHA-170A)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code && code.trim().length > 0) {
      setPendingInviteCode(code.trim().toUpperCase());
      setActiveScreen('join');
    }
  }, []);

  const currentStudent = useMemo(
    () => students.find((s) => s.id === currentStudentId) ?? students[0],
    [students, currentStudentId]
  );

  const activeGroup = useMemo(
    () => (activeGroupId ? groups.find((g) => g.id === activeGroupId) ?? null : null),
    [groups, activeGroupId]
  );

  const navigate = useCallback((screen: AppScreen, groupId?: string | null) => {
    if (groupId !== undefined) {
      setActiveGroupId(groupId);
    }
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectStudent = useCallback(
    (studentId: string) => {
      const target = students.find((s) => s.id === studentId);
      if (!target) return;
      setCurrentStudentId(studentId);
      addToast({
        type: 'info',
        title: `Switched profile to ${target.name}`,
        description: `Viewing & authorising strictly as ${target.name.split(' ')[0]}.`,
      });
    },
    [students, addToast]
  );

  const addCustomStudent = useCallback(
    (name: string, hostel: string): StudentProfile => {
      const cleanName = name.trim();
      const cleanHostel = hostel.trim() || 'Campus Hostel';
      const handleBase =
        cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'student';
      const newStudent: StudentProfile = {
        id: `stu-${Date.now()}`,
        name: cleanName,
        hostel: cleanHostel,
        upiHandle: `${handleBase}@okaxis`,
        avatarColor: AVATAR_PALETTE[students.length % AVATAR_PALETTE.length],
      };
      setStudents((prev) => [...prev, newStudent]);
      setCurrentStudentId(newStudent.id);
      addToast({
        type: 'success',
        title: `Welcome, ${cleanName}!`,
        description: 'Your campus student profile is active.',
      });
      return newStudent;
    },
    [students.length, addToast]
  );

  const getRestaurantById = useCallback(
    (id: string) => RESTAURANTS.find((r) => r.id === id),
    []
  );

  const getPickupPointById = useCallback(
    (id: string) => CAMPUS_PICKUP_POINTS.find((p) => p.id === id),
    []
  );

  const createGroup = useCallback(
    (input: CreateGroupInput): GroupOrder => {
      const restaurant = RESTAURANTS.find((r) => r.id === input.restaurantId) ?? RESTAURANTS[0];
      const codePrefix = restaurant.name.slice(0, 3);
      const createdAt = Date.now();
      const newGroup: GroupOrder = {
        id: `grp-${createdAt}`,
        inviteCode: generateInviteCode(codePrefix),
        restaurantId: input.restaurantId,
        pickupPointId: input.pickupPointId,
        targetAmount: input.targetAmount,
        minGroupSize: MIN_GROUP_SIZE,
        sharedFees: { ...restaurant.sharedFees },
        createdByStudentId: currentStudent.id,
        createdAt,
        expiresAt: createdAt + input.durationMinutes * 60 * 1000,
        status: 'open',
        receiverStudentId: currentStudent.id,
        receiverAccepted: true,
        backupStudentId: undefined,
        backupAccepted: false,
        backupTookOver: false,
        note: input.note?.trim() || undefined,
        participants: [
          {
            studentId: currentStudent.id,
            name: currentStudent.name,
            hostel: currentStudent.hostel,
            avatarColor: currentStudent.avatarColor,
            isHost: true,
            joinedAt: createdAt,
            items: input.initialItems,
            paymentStatus: 'awaiting_authorisation',
          },
        ],
      };
      setGroups((prev) => [newGroup, ...prev]);
      setActiveGroupId(newGroup.id);
      addToast({
        type: 'success',
        title: `Group ${newGroup.inviteCode} created!`,
        description: 'Need at least 3 members, food target met, and Receiver + Backup accepted to lock.',
      });
      return newGroup;
    },
    [currentStudent, addToast]
  );

  const findGroupByCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      return groups.find((g) => g.inviteCode.toUpperCase() === normalized);
    },
    [groups]
  );

  const joinGroup = useCallback(
    (groupId: string): boolean => {
      const target = groups.find((g) => g.id === groupId);
      if (!target) {
        addToast({ type: 'error', title: 'Group order not found' });
        return false;
      }

      const alreadyMember = target.participants.some(
        (p) => p.studentId === currentStudent.id
      );

      if (!alreadyMember && target.status === 'open') {
        setGroups((prev) =>
          prev.map((g) =>
            g.id !== groupId
              ? g
              : {
                  ...g,
                  participants: [
                    ...g.participants,
                    {
                      studentId: currentStudent.id,
                      name: currentStudent.name,
                      hostel: currentStudent.hostel,
                      avatarColor: currentStudent.avatarColor,
                      isHost: false,
                      joinedAt: Date.now(),
                      items: [],
                      paymentStatus: 'awaiting_authorisation',
                    },
                  ],
                }
          )
        );
        addToast({
          type: 'success',
          title: `Joined group ${target.inviteCode}`,
          description: 'Add your food items before carts are locked for authorisation.',
        });
      }

      setActiveGroupId(groupId);
      setActiveScreen(
        target.status === 'open' || target.status === 'locked' ? 'room' : 'confirmation'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    },
    [groups, currentStudent, addToast]
  );

  const joinGroupByCode = useCallback(
    (code: string) => {
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) {
        return { ok: false, error: 'Please enter a valid group invite code.' };
      }
      const match = findGroupByCode(trimmed);
      if (!match) {
        addToast({
          type: 'error',
          title: 'Invalid invite code',
          description: `No active campus group found for "${trimmed}".`,
        });
        return {
          ok: false,
          error: `No active group found for code "${trimmed}". Check the code or pick a live group below.`,
        };
      }
      joinGroup(match.id);
      return { ok: true, group: match };
    },
    [findGroupByCode, joinGroup, addToast]
  );

  const leaveGroup = useCallback(
    (groupId: string) => {
      const target = groups.find((g) => g.id === groupId);
      if (!target) return;
      if (target.status !== 'open') {
        addToast({
          type: 'error',
          title: 'Carts are locked',
          description: 'Members cannot leave once carts are locked for payment authorisation.',
        });
        return;
      }
      const member = target.participants.find((p) => p.studentId === currentStudent.id);
      if (!member) return;

      const remainingParticipants = target.participants.filter(
        (p) => p.studentId !== currentStudent.id
      );

      if (remainingParticipants.length === 0) {
        setGroups((prev) => prev.filter((g) => g.id !== groupId));
        setActiveGroupId(null);
        setActiveScreen('dashboard');
        addToast({
          type: 'info',
          title: `Closed empty group ${target.inviteCode}`,
        });
        return;
      }

      const reassigned = remainingParticipants.map((p, idx) => ({
        ...p,
        isHost: remainingParticipants.some((r) => r.isHost) ? p.isHost : idx === 0,
      }));

      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          const clearReceiver = g.receiverStudentId === currentStudent.id;
          const clearBackup = g.backupStudentId === currentStudent.id;
          return {
            ...g,
            participants: reassigned,
            receiverStudentId: clearReceiver ? undefined : g.receiverStudentId,
            receiverAccepted: clearReceiver ? false : g.receiverAccepted,
            backupStudentId: clearBackup ? undefined : g.backupStudentId,
            backupAccepted: clearBackup ? false : g.backupAccepted,
          };
        })
      );

      setActiveGroupId((prevId) => (prevId === groupId ? null : prevId));
      addToast({
        type: 'info',
        title: `You left group ${target.inviteCode}`,
        description: 'Your items were removed and the group food total updated.',
      });
      setActiveScreen('dashboard');
    },
    [groups, currentStudent.id, addToast]
  );

  const updatePersonalItemQuantity = useCallback(
    (groupId: string, menuItem: MenuItem, delta: number) => {
      const target = groups.find((g) => g.id === groupId);
      if (!target) return;
      if (target.status !== 'open') {
        addToast({
          type: 'error',
          title: 'Carts are locked',
          description: 'Food items cannot be edited after carts are locked for authorisation.',
        });
        return;
      }

      setGroups((prev) =>
        prev.map((group) => {
          if (group.id !== groupId || group.status !== 'open') return group;

          const exists = group.participants.some(
            (p) => p.studentId === currentStudent.id
          );

          const participants = exists
            ? group.participants
            : [
                ...group.participants,
                {
                  studentId: currentStudent.id,
                  name: currentStudent.name,
                  hostel: currentStudent.hostel,
                  avatarColor: currentStudent.avatarColor,
                  isHost: false,
                  joinedAt: Date.now(),
                  items: [],
                  paymentStatus: 'awaiting_authorisation' as const,
                },
              ];

          const updatedParticipants = participants.map((p) => {
            if (p.studentId !== currentStudent.id) return p;

            const existingItem = p.items.find((i) => i.menuItemId === menuItem.id);
            let nextItems: CartItem[];

            if (existingItem) {
              const nextQty = existingItem.quantity + delta;
              if (nextQty <= 0) {
                nextItems = p.items.filter((i) => i.menuItemId !== menuItem.id);
              } else {
                nextItems = p.items.map((i) =>
                  i.menuItemId === menuItem.id ? { ...i, quantity: nextQty } : i
                );
              }
            } else if (delta > 0) {
              nextItems = [
                ...p.items,
                {
                  menuItemId: menuItem.id,
                  name: menuItem.name,
                  price: menuItem.price,
                  quantity: delta,
                  image: menuItem.image,
                  dietary: menuItem.dietary,
                },
              ];
            } else {
              nextItems = p.items;
            }

            return {
              ...p,
              items: nextItems,
              paymentStatus: 'awaiting_authorisation' as const,
              paymentReceipt: undefined,
            };
          });

          return { ...group, participants: updatedParticipants };
        })
      );
    },
    [groups, currentStudent, addToast]
  );

  const clearPersonalCart = useCallback(
    (groupId: string) => {
      setGroups((prev) =>
        prev.map((group) => {
          if (group.id !== groupId || group.status !== 'open') return group;
          return {
            ...group,
            participants: group.participants.map((p) =>
              p.studentId === currentStudent.id
                ? {
                    ...p,
                    items: [],
                    paymentStatus: 'awaiting_authorisation',
                    paymentReceipt: undefined,
                  }
                : p
            ),
          };
        })
      );
      addToast({ type: 'info', title: 'Cleared your personal items' });
    },
    [currentStudent.id, addToast]
  );

  // Rule 13: Receiver & Backup Role Selection & Acceptance
  const assignReceiver = useCallback(
    (groupId: string, studentId: string) => {
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId || g.status !== 'open') return g;
          const clearBackup = g.backupStudentId === studentId;
          return {
            ...g,
            receiverStudentId: studentId || undefined,
            receiverAccepted: studentId === currentStudent.id,
            backupStudentId: clearBackup ? undefined : g.backupStudentId,
            backupAccepted: clearBackup ? false : g.backupAccepted,
          };
        })
      );
      addToast({
        type: 'info',
        title: 'Receiver updated',
        description:
          studentId === currentStudent.id
            ? 'You accepted the Receiver role.'
            : 'The selected student must accept the Receiver role before locking.',
      });
    },
    [currentStudent.id, addToast]
  );

  const assignBackup = useCallback(
    (groupId: string, studentId: string) => {
      const grp = groups.find((g) => g.id === groupId);
      if (grp && studentId && grp.receiverStudentId === studentId) {
        addToast({
          type: 'error',
          title: 'Backup must be different from Receiver',
        });
        return;
      }
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId || g.status !== 'open') return g;
          return {
            ...g,
            backupStudentId: studentId || undefined,
            backupAccepted: studentId === currentStudent.id,
          };
        })
      );
      addToast({
        type: 'info',
        title: 'Backup receiver updated',
        description:
          studentId === currentStudent.id
            ? 'You accepted the Backup role.'
            : 'The selected student must accept the Backup role before locking.',
      });
    },
    [groups, currentStudent.id, addToast]
  );

  const acceptReceiverRole = useCallback(
    (groupId: string) => {
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId && g.status === 'open' && g.receiverStudentId === currentStudent.id
            ? { ...g, receiverAccepted: true }
            : g
        )
      );
      addToast({
        type: 'success',
        title: 'Receiver role accepted!',
        description: 'You will receive the Master Delivery OTP once the order is confirmed.',
      });
    },
    [currentStudent.id, addToast]
  );

  const acceptBackupRole = useCallback(
    (groupId: string) => {
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId && g.status === 'open' && g.backupStudentId === currentStudent.id
            ? { ...g, backupAccepted: true }
            : g
        )
      );
      addToast({
        type: 'success',
        title: 'Backup role accepted!',
        description: 'You can take over and unlock the Master Delivery OTP if needed.',
      });
    },
    [currentStudent.id, addToast]
  );

  const demoAcceptNominatedRoles = useCallback(
    (groupId: string) => {
      const grp = groups.find((g) => g.id === groupId);
      if (!grp || grp.status !== 'open') return;
      if (!grp.receiverStudentId || !grp.backupStudentId) {
        addToast({
          type: 'error',
          title: 'Select both Receiver and Backup first',
        });
        return;
      }
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? { ...g, receiverAccepted: true, backupAccepted: true }
            : g
        )
      );
      addToast({
        type: 'success',
        title: 'Receiver & Backup accepted roles (Demo)',
      });
    },
    [groups, addToast]
  );

  // Rule 5: Lock Carts Before Payment Authorisation
  const lockGroupCarts = useCallback(
    (groupId: string): boolean => {
      const grp = groups.find((g) => g.id === groupId);
      if (!grp) return false;
      const check = canLockGroupCarts(grp);
      if (!check.canLock) {
        addToast({
          type: 'error',
          title: 'Cannot lock carts yet',
          description: check.reasons[0],
        });
        return false;
      }

      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          return {
            ...g,
            status: 'locked',
            lockedAt: Date.now(),
            participants: g.participants.map((p) => ({
              ...p,
              paymentStatus: 'awaiting_authorisation',
              paymentReceipt: undefined,
            })),
          };
        })
      );

      const maxAuth = calculateMaxSharedFeeAuthPaise(grp.sharedFees, grp.minGroupSize);
      addToast({
        type: 'success',
        title: 'All carts locked!',
        description: `Members can now authorise payments (shared fee hold up to ${formatPaiseINR(
          maxAuth
        )} each).`,
      });
      return true;
    },
    [groups, addToast]
  );

  // Rules 2, 3, 8, 9, 10: Individual Payment Authorisation (never captures yet)
  const authoriseIndividualPayment = useCallback(
    async (
      groupId: string,
      method: PaymentMethod,
      methodDetail: string
    ): Promise<PaymentReceipt> => {
      const targetGroup = groups.find((g) => g.id === groupId);
      if (!targetGroup) throw new Error('Group order not found.');
      if (targetGroup.status !== 'locked') {
        throw new Error('Carts must be locked before authorising individual payments.');
      }

      const participant = targetGroup.participants.find(
        (p) => p.studentId === currentStudent.id
      );
      if (!participant || participant.cartRemovedAfterFailure) {
        throw new Error('You do not have an active cart in this locked group.');
      }

      const foodRupees = calculateParticipantSubtotal(participant);
      if (foodRupees <= 0) {
        throw new Error('No food items in your cart to authorise.');
      }

      const foodAmountPaise = rupeesToPaise(foodRupees);
      const authorisedSharedFeePaise = calculateMaxSharedFeeAuthPaise(
        targetGroup.sharedFees,
        targetGroup.minGroupSize
      );

      const receipt = await swiggyProvider.simulateIndividualAuthorisation({
        groupId,
        studentId: currentStudent.id,
        foodAmountPaise,
        authorisedSharedFeePaise,
        method,
        methodDetail,
      });

      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          const updatedParticipants = g.participants.map((p) =>
            p.studentId === currentStudent.id
              ? {
                  ...p,
                  paymentStatus: 'authorised' as const,
                  paymentReceipt: receipt,
                }
              : p
          );
          const stillHasFailed = updatedParticipants.some(
            (p) => p.paymentStatus === 'payment_failed' && !p.cartRemovedAfterFailure
          );
          return {
            ...g,
            participants: updatedParticipants,
            retryWindowExpiresAt: stillHasFailed ? g.retryWindowExpiresAt : undefined,
          };
        })
      );

      addToast({
        type: 'success',
        title: `Authorised ${formatPaiseINR(receipt.authorisedTotalPaise)}`,
        description: `Food ${formatPaiseINR(foodAmountPaise)} + max ${formatPaiseINR(
          authorisedSharedFeePaise
        )} shared fee hold.`,
      });

      return receipt;
    },
    [groups, currentStudent.id, addToast]
  );

  // Payment Failure Simulation -> Opens Retry Window
  const simulateIndividualPaymentFailure = useCallback(
    (groupId: string, studentId?: string, reason?: string) => {
      const targetId = studentId ?? currentStudent.id;
      const targetGroup = groups.find((g) => g.id === groupId);
      if (!targetGroup || targetGroup.status !== 'locked') return;
      const participant = targetGroup.participants.find((p) => p.studentId === targetId);
      if (!participant) return;

      const retryDeadline = Date.now() + PAYMENT_RETRY_WINDOW_MS;
      const failReason = reason || 'Simulated UPI bank decline / insufficient balance';

      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          return {
            ...g,
            retryWindowExpiresAt: g.retryWindowExpiresAt ?? retryDeadline,
            retryWindowProcessed: false,
            participants: g.participants.map((p) =>
              p.studentId === targetId
                ? {
                    ...p,
                    paymentStatus: 'payment_failed',
                    paymentReceipt: {
                      transactionId: `SWG-FAIL-${Math.floor(100000 + Math.random() * 900000)}`,
                      method: 'upi',
                      methodDetail: 'Simulated UPI Decline',
                      foodAmountPaise: rupeesToPaise(calculateParticipantSubtotal(p)),
                      authorisedSharedFeePaise: calculateMaxSharedFeeAuthPaise(
                        g.sharedFees,
                        g.minGroupSize
                      ),
                      authorisedTotalPaise: 0,
                      authorisedAt: Date.now(),
                      failureReason: failReason,
                    },
                  }
                : p
            ),
          };
        })
      );

      addToast({
        type: 'error',
        title: `${participant.name}'s payment failed`,
        description: 'Retry window started (02:00). If unpaid when retry expires, cart is removed and group rules are rechecked.',
      });
    },
    [groups, currentStudent.id, addToast]
  );

  const simulateRemainingAuthorisations = useCallback(
    async (groupId: string, excludeStudentId?: string) => {
      const targetGroup = groups.find((g) => g.id === groupId);
      if (!targetGroup || targetGroup.status !== 'locked') return;

      const awaiting = targetGroup.participants.filter(
        (p) =>
          p.studentId !== excludeStudentId &&
          !p.cartRemovedAfterFailure &&
          calculateParticipantSubtotal(p) > 0 &&
          p.paymentStatus === 'awaiting_authorisation'
      );
      if (awaiting.length === 0) return;

      await new Promise((resolve) => setTimeout(resolve, 450));

      const maxAuthPaise = calculateMaxSharedFeeAuthPaise(
        targetGroup.sharedFees,
        targetGroup.minGroupSize
      );
      const nowTs = Date.now();

      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          return {
            ...g,
            participants: g.participants.map((p, idx) => {
              if (
                p.studentId === excludeStudentId ||
                p.cartRemovedAfterFailure ||
                p.paymentStatus !== 'awaiting_authorisation'
              ) {
                return p;
              }
              const foodSub = calculateParticipantSubtotal(p);
              if (foodSub <= 0) return p;
              const foodPaise = rupeesToPaise(foodSub);
              const studentRef = students.find((s) => s.id === p.studentId);
              const handle =
                studentRef?.upiHandle ??
                `${p.name.toLowerCase().replace(/\s+/g, '.')}@okaxis`;
              return {
                ...p,
                paymentStatus: 'authorised',
                paymentReceipt: {
                  transactionId: `SWG-AUTH-UPI-${Math.floor(400000 + Math.random() * 500000) + idx}`,
                  method: 'upi',
                  methodDetail: handle,
                  foodAmountPaise: foodPaise,
                  authorisedSharedFeePaise: maxAuthPaise,
                  authorisedTotalPaise: foodPaise + maxAuthPaise,
                  authorisedAt: nowTs,
                },
              };
            }),
          };
        })
      );

      addToast({
        type: 'success',
        title: `${awaiting.length} student${awaiting.length > 1 ? 's' : ''} authorised payment!`,
        description: `Each authorised their food subtotal + up to ${formatPaiseINR(
          maxAuthPaise
        )} shared fee hold.`,
      });
    },
    [groups, students, addToast]
  );

  // Rules 4 & 6: Expire Retry Window -> Remove Failed Unpaid Carts -> Recheck BOTH Conditions
  const expireRetryWindow = useCallback(
    (groupId: string) => {
      const targetGroup = groups.find((g) => g.id === groupId);
      if (!targetGroup || targetGroup.status !== 'locked') return;

      const nowTs = Date.now();
      const withRemovedCarts: GroupOrder = {
        ...targetGroup,
        retryWindowExpiresAt: undefined,
        retryWindowProcessed: true,
        participants: targetGroup.participants.map((p) => {
          if (p.paymentStatus === 'payment_failed' && !p.cartRemovedAfterFailure) {
            return {
              ...p,
              cartRemovedAfterFailure: true,
              removedCartFoodValue: calculateParticipantSubtotal(p),
            };
          }
          return p;
        }),
      };

      const check = evaluatePostFailureValidity(withRemovedCarts);

      if (!check.isValid) {
        // Cancel group, release ALL authorised holds, keep failed participants as 'payment_failed', ₹0 captured
        const cancelledGroup: GroupOrder = {
          ...withRemovedCarts,
          status: 'cancelled',
          cancelledAt: nowTs,
          cancellationReason:
            check.cancellationReason ??
            'Group cancelled after payment failure recheck. All authorisations released.',
          participants: withRemovedCarts.participants.map((p) => {
            if (p.paymentStatus === 'authorised') {
              return {
                ...p,
                paymentStatus: 'released',
                paymentReceipt: p.paymentReceipt
                  ? { ...p.paymentReceipt, releasedAt: nowTs }
                  : undefined,
              };
            }
            return p;
          }),
        };

        setGroups((prev) => prev.map((g) => (g.id === groupId ? cancelledGroup : g)));
        addToast({
          type: 'error',
          title: 'Group Cancelled — Authorisations Released',
          description: cancelledGroup.cancellationReason,
        });
      } else {
        // Both conditions passed (>= 3 members AND food-only >= target)! Recalculate shared fees cleanly.
        const updatedShares = calculateActualSharedFeeSharesPaise(withRemovedCarts);
        const sampleShare = Object.values(updatedShares)[0] ?? 0;
        setGroups((prev) => prev.map((g) => (g.id === groupId ? withRemovedCarts : g)));
        addToast({
          type: 'info',
          title: 'Unpaid cart removed — Group still valid!',
          description: `${check.remainingAuthorisedCount} paid members remain (₹${check.remainingFoodTotal} food). Recalculated fee share: ${formatPaiseINR(
            sampleShare
          )} each.`,
        });
      }
    },
    [groups, addToast]
  );

  // Rule 11: Send to Restaurant with exact 5-minute response timeout
  const submitToRestaurant = useCallback(
    (groupId: string): boolean => {
      const grp = groups.find((g) => g.id === groupId);
      if (!grp) return false;
      const check = canSubmitToRestaurant(grp);
      if (!check.canSubmit) {
        addToast({
          type: 'error',
          title: 'Cannot send to restaurant yet',
          description: check.reason ?? undefined,
        });
        return false;
      }

      const nowTs = Date.now();
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? {
                ...g,
                status: 'awaiting_restaurant',
                restaurantSubmittedAt: nowTs,
                restaurantResponseDeadlineAt: nowTs + RESTAURANT_TIMEOUT_MS,
                restaurantResponse: undefined,
              }
            : g
        )
      );

      addToast({
        type: 'info',
        title: 'Sent to restaurant (5:00 timeout)',
        description: 'Awaiting restaurant acceptance before capturing actual payable amounts.',
      });
      return true;
    },
    [groups, addToast]
  );

  // Rules 9, 11, 12, 15: Restaurant Accept (Capture) / Reject (Release) / Timeout (Release)
  const respondAsRestaurant = useCallback(
    async (groupId: string, decision: 'accept' | 'reject' | 'timeout') => {
      const grp = groups.find((g) => g.id === groupId);
      if (!grp || grp.status !== 'awaiting_restaurant') return;

      const nowTs = Date.now();

      if (decision === 'accept') {
        const confirmation = await swiggyProvider.submitConsolidatedGroupOrder(grp);
        const actualFeeShares = calculateActualSharedFeeSharesPaise(grp);

        setGroups((prev) =>
          prev.map((g) => {
            if (g.id !== groupId) return g;
            let pickupIdx = 0;
            return {
              ...g,
              status: 'confirmed',
              restaurantResponse: 'accepted',
              confirmedAt: confirmation.confirmedAt,
              masterDeliveryOtp: confirmation.masterDeliveryOtp,
              deliveryPartner: confirmation.deliveryPartner,
              participants: g.participants.map((p) => {
                if (p.paymentStatus !== 'authorised' || p.cartRemovedAfterFailure) {
                  return p;
                }
                const foodPaise = rupeesToPaise(calculateParticipantSubtotal(p));
                const maxAuthFee =
                  p.paymentReceipt?.authorisedSharedFeePaise ??
                  calculateMaxSharedFeeAuthPaise(g.sharedFees, g.minGroupSize);
                // Rule 9: Never capture more than authorised
                const capturedFeePaise = Math.min(
                  actualFeeShares[p.studentId] ?? maxAuthFee,
                  maxAuthFee
                );
                const capturedTotalPaise = foodPaise + capturedFeePaise;
                const pickupCode = generateIndividualPickupCode(p.name, pickupIdx++);
                return {
                  ...p,
                  paymentStatus: 'captured',
                  individualPickupCode: pickupCode,
                  paymentReceipt: p.paymentReceipt
                    ? {
                        ...p.paymentReceipt,
                        capturedSharedFeePaise: capturedFeePaise,
                        capturedTotalPaise,
                        capturedAt: nowTs,
                      }
                    : undefined,
                };
              }),
            };
          })
        );

        addToast({
          type: 'success',
          title: 'Restaurant Accepted — Actual Amounts Captured!',
          description: 'Master Delivery OTP issued to Receiver and individual pickup codes generated.',
        });
        return;
      }

      const isTimeout = decision === 'timeout';
      const reason = isTimeout
        ? "Restaurant didn't respond within 5 minutes. Group cancelled and all authorisations released."
        : 'Restaurant rejected the order. Group cancelled and all authorisations released.';

      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          return {
            ...g,
            status: 'cancelled',
            restaurantResponse: isTimeout ? 'timeout' : 'rejected',
            cancelledAt: nowTs,
            cancellationReason: reason,
            participants: g.participants.map((p) =>
              p.paymentStatus === 'authorised'
                ? {
                    ...p,
                    paymentStatus: 'released',
                    paymentReceipt: p.paymentReceipt
                      ? { ...p.paymentReceipt, releasedAt: nowTs }
                      : undefined,
                  }
                : p
            ),
          };
        })
      );

      addToast({
        type: 'error',
        title: isTimeout ? "Restaurant didn't respond" : 'Restaurant Rejected Order',
        description: 'All payment authorisations have been released (₹0 captured).',
      });
    },
    [groups, addToast]
  );

  // Automatic countdown enforcement for both Retry Window and 5-min Restaurant Timeout
  useEffect(() => {
    for (const grp of groups) {
      if (
        grp.status === 'locked' &&
        grp.retryWindowExpiresAt &&
        !grp.retryWindowProcessed &&
        now >= grp.retryWindowExpiresAt
      ) {
        expireRetryWindow(grp.id);
        break;
      }
      if (
        grp.status === 'awaiting_restaurant' &&
        grp.restaurantResponseDeadlineAt &&
        now >= grp.restaurantResponseDeadlineAt
      ) {
        void respondAsRestaurant(grp.id, 'timeout');
        break;
      }
    }
  }, [now, groups, expireRetryWindow, respondAsRestaurant]);

  const advanceDeliveryStage = useCallback((groupId: string) => {
    const order: GroupStatus[] = [
      'confirmed',
      'preparing',
      'out_for_delivery',
      'delivered',
    ];
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const idx = order.indexOf(g.status);
        if (idx === -1 || idx >= order.length - 1) return g;
        return { ...g, status: order[idx + 1] };
      })
    );
  }, []);

  // Rule 14: Backup Takeover unlocks Master Delivery OTP
  const takeOverAsBackup = useCallback(
    (groupId: string) => {
      const grp = groups.find((g) => g.id === groupId);
      if (!grp || grp.backupStudentId !== currentStudent.id) return;
      setGroups((prev) =>
        prev.map((g) => (g.id === groupId ? { ...g, backupTookOver: true } : g))
      );
      addToast({
        type: 'success',
        title: 'Backup took over receiving role!',
        description: 'Master Delivery OTP is now visible to you (simulated access control).',
      });
    },
    [groups, currentStudent.id, addToast]
  );

  // Rule 15: Collect food using individual student pickup code
  const markStudentCollected = useCallback(
    (groupId: string, studentId: string) => {
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          return {
            ...g,
            participants: g.participants.map((p) =>
              p.studentId === studentId && !p.collectedAt
                ? { ...p, collectedAt: Date.now() }
                : p
            ),
          };
        })
      );
      addToast({
        type: 'success',
        title: 'Meal bag collected!',
        description: 'Verified with individual student pickup code.',
      });
    },
    [addToast]
  );

  const extendGroupTimer = useCallback(
    (groupId: string, extraMinutes: number = 10) => {
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? {
                ...g,
                expiresAt: Math.max(Date.now(), g.expiresAt) + extraMinutes * 60 * 1000,
              }
            : g
        )
      );
      addToast({ type: 'info', title: `Extended order window by ${extraMinutes} mins` });
    },
    [addToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = swiggyProvider.resetDemoData();
    setGroups(fresh);
    setActiveGroupId(null);
    setActiveScreen('dashboard');
    addToast({
      type: 'info',
      title: 'Demo campus groups refreshed',
      description: 'Restored fresh SplitCart groups including DEMO 1 & DEMO 2 scenarios.',
    });
  }, [addToast]);

  const value = useMemo<SplitCartContextValue>(
    () => ({
      restaurants: RESTAURANTS,
      pickupPoints: CAMPUS_PICKUP_POINTS,
      groups,
      students,
      currentStudent,
      activeScreen,
      activeGroupId,
      activeGroup,
      pendingInviteCode,
      now,
      toasts,
      joinModalOpen,
      setJoinModalOpen,
      setPendingInviteCode,
      navigate,
      selectStudent,
      addCustomStudent,
      createGroup,
      findGroupByCode,
      joinGroup,
      joinGroupByCode,
      leaveGroup,
      updatePersonalItemQuantity,
      clearPersonalCart,
      assignReceiver,
      assignBackup,
      acceptReceiverRole,
      acceptBackupRole,
      demoAcceptNominatedRoles,
      lockGroupCarts,
      authoriseIndividualPayment,
      simulateIndividualPaymentFailure,
      simulateRemainingAuthorisations,
      expireRetryWindow,
      submitToRestaurant,
      respondAsRestaurant,
      advanceDeliveryStage,
      takeOverAsBackup,
      markStudentCollected,
      extendGroupTimer,
      resetDemoData,
      addToast,
      dismissToast,
      getRestaurantById,
      getPickupPointById,
    }),
    [
      groups,
      students,
      currentStudent,
      activeScreen,
      activeGroupId,
      activeGroup,
      pendingInviteCode,
      now,
      toasts,
      joinModalOpen,
      navigate,
      selectStudent,
      addCustomStudent,
      createGroup,
      findGroupByCode,
      joinGroup,
      joinGroupByCode,
      leaveGroup,
      updatePersonalItemQuantity,
      clearPersonalCart,
      assignReceiver,
      assignBackup,
      acceptReceiverRole,
      acceptBackupRole,
      demoAcceptNominatedRoles,
      lockGroupCarts,
      authoriseIndividualPayment,
      simulateIndividualPaymentFailure,
      simulateRemainingAuthorisations,
      expireRetryWindow,
      submitToRestaurant,
      respondAsRestaurant,
      advanceDeliveryStage,
      takeOverAsBackup,
      markStudentCollected,
      extendGroupTimer,
      resetDemoData,
      addToast,
      dismissToast,
      getRestaurantById,
      getPickupPointById,
    ]
  );

  return <SplitCartContext.Provider value={value}>{children}</SplitCartContext.Provider>;
};

export function useSplitCart(): SplitCartContextValue {
  const ctx = useContext(SplitCartContext);
  if (!ctx) {
    throw new Error('useSplitCart must be used within a SplitCartProvider');
  }
  return ctx;
}
