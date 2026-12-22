import { CAMPUS_PICKUP_POINTS, createSeedGroups, RESTAURANTS } from '../data/mockData';
import type {
  CampusPickupPoint,
  DeliveryPartner,
  GroupOrder,
  ISwiggyCommerceProvider,
  PaymentMethod,
  PaymentReceipt,
  Restaurant,
} from '../types/splitcart';

const STORAGE_KEY = 'swiggy_campus_splitcart_groups_v2';

const SIMULATED_DELIVERY_PARTNERS: DeliveryPartner[] = [
  {
    name: 'Vikram Singh',
    phoneMasked: '+91 98••• ••412',
    vehicleNumber: 'KA-01-EM-7421',
    rating: 4.9,
  },
  {
    name: 'Suresh Kumar',
    phoneMasked: '+91 97••• ••839',
    vehicleNumber: 'KA-05-HV-3109',
    rating: 4.8,
  },
  {
    name: 'Deepak Yadav',
    phoneMasked: '+91 96••• ••205',
    vehicleNumber: 'KA-03-JN-5840',
    rating: 4.9,
  },
];

/**
 * Local Mock Provider implementing the Swiggy MCP-ready commerce contract.
 * Swap this class with a live SwiggyMCPCommerceProvider when connecting to
 * Swiggy's MCP server tools for real-time restaurants, carts, payment holds, and tracking.
 */
export class MockSwiggyCampusProvider implements ISwiggyCommerceProvider {
  public readonly mode = 'mock-local' as const;

  async getRestaurants(): Promise<Restaurant[]> {
    return RESTAURANTS;
  }

  async getPickupPoints(): Promise<CampusPickupPoint[]> {
    return CAMPUS_PICKUP_POINTS;
  }

  loadGroups(): GroupOrder[] {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedGroups();
        this.saveGroups(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as GroupOrder[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        const seeded = createSeedGroups();
        this.saveGroups(seeded);
        return seeded;
      }
      return parsed;
    } catch {
      return createSeedGroups();
    }
  }

  saveGroups(groups: GroupOrder[]): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }

  resetDemoData(): GroupOrder[] {
    const seeded = createSeedGroups();
    this.saveGroups(seeded);
    return seeded;
  }

  async simulateIndividualAuthorisation(params: {
    groupId: string;
    studentId: string;
    foodAmountPaise: number;
    authorisedSharedFeePaise: number;
    method: PaymentMethod;
    methodDetail: string;
  }): Promise<PaymentReceipt> {
    await new Promise((resolve) => setTimeout(resolve, 650));
    const prefix = params.method === 'upi' ? 'SWG-AUTH-UPI' : 'SWG-AUTH-CRD';
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    return {
      transactionId: `${prefix}-${randomNum}`,
      method: params.method,
      methodDetail: params.methodDetail,
      foodAmountPaise: params.foodAmountPaise,
      authorisedSharedFeePaise: params.authorisedSharedFeePaise,
      authorisedTotalPaise: params.foodAmountPaise + params.authorisedSharedFeePaise,
      authorisedAt: Date.now(),
    };
  }

  async submitConsolidatedGroupOrder(_group: GroupOrder): Promise<{
    confirmedAt: number;
    masterDeliveryOtp: string;
    deliveryPartner: DeliveryPartner;
  }> {
    await new Promise((resolve) => setTimeout(resolve, 550));
    const partner =
      SIMULATED_DELIVERY_PARTNERS[
        Math.floor(Math.random() * SIMULATED_DELIVERY_PARTNERS.length)
      ];
    const otp = String(Math.floor(1000 + Math.random() * 9000));
    return {
      confirmedAt: Date.now(),
      masterDeliveryOtp: otp,
      deliveryPartner: partner,
    };
  }
}

export const swiggyProvider = new MockSwiggyCampusProvider();
