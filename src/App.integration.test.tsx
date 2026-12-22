// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('Swiggy Campus – SplitCart End-to-End UI Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    cleanup();
  });

  it('DEMO 1 — Successful Order: Create -> Join 4 students -> Roles -> Lock -> Authorise -> Restaurant Accept (₹15 capture vs ₹20 max) -> OTP Takeover -> Individual Pickup Codes', async () => {
    render(<App />);

    // 1. Landing -> Create Group (as Meera Nair)
    fireEvent.click(screen.getByRole('button', { name: /Create a Group/i }));
    expect(screen.getByText(/Create a Campus SplitCart Group/i)).toBeTruthy();

    // Add Chai + Samosa Solo Craving Pack (₹50) — 4th item in Chai Point menu
    const addButtons = screen.getAllByRole('button', { name: /\+ ADD/i });
    fireEvent.click(addButtons[3]); // ₹50 Chai + Samosa Solo Craving Pack

    fireEvent.click(
      screen.getByRole('button', { name: /Create Group & Generate Invite Code/i })
    );
    await waitFor(
      () => expect(screen.getByText(/Your SplitCart Group is Live!/i)).toBeTruthy(),
      { timeout: 3000 }
    );

    fireEvent.click(screen.getByRole('button', { name: /Open Live Group Room/i }));

    // 2. Lock button MUST be disabled (only 1/3 members, ₹50/₹150, no backup)
    const lockBtn = screen.getByRole('button', {
      name: /Lock All Carts & Start Payment Authorisation/i,
    }) as HTMLButtonElement;
    expect(lockBtn.disabled).toBe(true);

    // 3. Join with Aarav (₹40), Diya (₹35), Kabir (₹45) -> ₹170 food-only total
    fireEvent.click(screen.getByRole('button', { name: /^Aarav$/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /\+ ADD/i })[0]); // Punjabi Samosa ₹40

    fireEvent.click(screen.getByRole('button', { name: /^Diya$/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /\+ ADD/i })[2]); // Irani Bun Maska ₹35

    fireEvent.click(screen.getByRole('button', { name: /^Kabir$/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /\+ ADD/i })[5]); // Lemon Peach Iced Tea ₹45

    expect(screen.getByText(/4\/3 min members/i)).toBeTruthy();

    // 4. Assign Backup (Aarav Sharma) — lock STILL disabled until Backup accepts (Rule 13)
    const backupSelect = screen.getByLabelText(/Select Backup Receiver/i);
    fireEvent.change(backupSelect, { target: { value: 'stu-aarav' } });
    expect(lockBtn.disabled).toBe(true);

    // Switch to Aarav and accept Backup role
    fireEvent.click(screen.getByRole('button', { name: /^Aarav$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Accept Backup Role/i }));
    expect(lockBtn.disabled).toBe(false);

    // 5. Lock Carts (Rule 5)
    fireEvent.click(lockBtn);
    expect(screen.getAllByText('Awaiting authorisation').length).toBeGreaterThanOrEqual(4);

    // 6. Authorise Aarav's individual payment (₹40 food + ₹20 max fee = ₹60 hold, est ₹55 with ₹15 fee)
    fireEvent.click(screen.getByRole('button', { name: /Authorise My Payment \(₹60\)/i }));
    expect(screen.getByText(/Estimated Actual Capture \(4 participating members\)/i)).toBeTruthy();
    expect(screen.getByText(/₹55 \(₹15 fee\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Authorise ₹60 Hold/i }));
    await waitFor(
      () => expect(screen.getByText(/Authorised up to ₹60/i)).toBeTruthy(),
      { timeout: 3000 }
    );

    // 7. Authorise remaining 3 members
    fireEvent.click(
      screen.getByRole('button', { name: /Simulate Other Members Authorising \(Demo\)/i })
    );
    await waitFor(
      () => expect(screen.getAllByText('Authorised').length).toBeGreaterThanOrEqual(4),
      { timeout: 3000 }
    );

    // 8. Continue to Confirmation -> Submit to Restaurant (exact 5:00 timeout)
    fireEvent.click(
      screen.getByRole('button', { name: /Continue to Restaurant & Order Confirmation/i })
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Submit to Restaurant \(Start 5:00 Timeout\)/i })
    );

    expect(screen.getByText(/Exact 5-Minute Restaurant Response Window/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Accept$/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Reject$/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Simulate timeout/i })).toBeTruthy();

    // 9. Restaurant Accepts -> Actual ₹15 fee captured per member (Total ₹170 + ₹60 = ₹230)
    fireEvent.click(screen.getByRole('button', { name: /^Accept$/i }));
    await waitFor(
      () =>
        expect(screen.getAllByText(/Consolidated Order Confirmed/i).length).toBeGreaterThanOrEqual(
          1
        ),
      { timeout: 3000 }
    );
    expect(screen.getAllByText('₹230').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Captured').length).toBe(4);
    expect(screen.getAllByText(/fee ₹15 \/ max ₹20/i).length).toBe(4);

    // 10. Rule 14 — Backup (Aarav) CANNOT see Master Delivery OTP before taking over
    expect(screen.getByText(/Master Delivery OTP Hidden/i)).toBeTruthy();
    expect(screen.queryByTestId('master-delivery-otp')).toBeNull();

    // Receiver (Meera) CAN see Master Delivery OTP
    fireEvent.click(screen.getByRole('button', { name: /Meera \(Receiver\)/i }));
    const otpEl = screen.getByTestId('master-delivery-otp');
    expect(otpEl.textContent?.trim()).toMatch(/^\d{4}$/);

    // Switch back to Backup (Aarav) and Take Over -> Master OTP revealed!
    fireEvent.click(screen.getByRole('button', { name: /Aarav \(Backup\)/i }));
    expect(screen.queryByTestId('master-delivery-otp')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: /Take Over as Receiver & Reveal Master Delivery OTP/i,
      })
    );
    expect(screen.getByTestId('master-delivery-otp').textContent?.trim()).toMatch(/^\d{4}$/);

    // 11. Track Delivery & Collect food using individual pickup codes (Rule 15)
    fireEvent.click(screen.getByRole('button', { name: /Simulate Next Delivery Stage/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simulate Next Delivery Stage/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simulate Next Delivery Stage/i }));
    expect(screen.getByText(/Arrived at Campus Pickup!/i)).toBeTruthy();

    const pickupCodes = screen.getAllByText(/^PK-[A-Z]\d{3}$/);
    expect(pickupCodes.length).toBe(4);

    const collectBtns = screen.getAllByRole('button', { name: /Collect Bag/i });
    expect(collectBtns.length).toBe(4);
    fireEvent.click(collectBtns[0]);
    expect(screen.getByText(/Collected ✓/i)).toBeTruthy();
  }, 20000);

  it('DEMO 2 — Failed Payment (Exact Figures: ₹50+₹40+₹35+₹45=₹170 -> D fails -> retry expires -> ₹125 < ₹150 -> Cancelled, A/B/C Released, D Payment failed, ₹0 Captured)', async () => {
    render(<App />);

    // Open Dashboard -> Join CHA-170A (Aarav ₹50, Diya ₹40, Kabir ₹35, Meera ₹45 = ₹170 food, min ₹150, min 3)
    fireEvent.click(screen.getAllByRole('button', { name: /^Live Groups$/i })[0]);
    const openButtons = screen.getAllByRole('button', { name: /Open Group Cart/i });
    fireEvent.click(openButtons[0]); // CHA-170A

    // Confirm initial food-only total = ₹170
    expect(screen.getAllByText('₹170').length).toBeGreaterThanOrEqual(1);

    // 1. Lock all four carts
    fireEvent.click(
      screen.getByRole('button', { name: /Lock All Carts & Start Payment Authorisation/i })
    );

    // 2. A (Aarav), B (Diya), C (Kabir) successfully authorise payments
    fireEvent.click(
      screen.getByRole('button', {
        name: /Simulate Other Classmates Authorising \(excl\. Meera\)/i,
      })
    );
    await waitFor(
      () => expect(screen.getAllByText('Authorised').length).toBe(3),
      { timeout: 3000 }
    );

    // 3. D (Meera)'s payment fails -> retry window opens
    fireEvent.click(
      screen.getByRole('button', { name: /Simulate Meera's Payment Failing \(Demo\)/i })
    );
    expect(screen.getByText(/Payment Failed — Retry Window Open/i)).toBeTruthy();
    expect(screen.getAllByText('Payment failed').length).toBeGreaterThanOrEqual(1);

    // 4. Retry expires -> removes D's ₹45 unpaid cart -> recalculates ₹125 < ₹150 -> cancels & releases A, B, C
    fireEvent.click(screen.getByRole('button', { name: /Expire Retry Window \(Demo\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /View Cancellation Summary/i }));

    // Final expected assertions
    expect(screen.getAllByText(/Group Status: Cancelled/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('₹125').length).toBeGreaterThanOrEqual(1); // Recalculated food-only total: 50 + 40 + 35
    expect(screen.getByText('3 / 3 min')).toBeTruthy(); // 3 members remained (passes size check)
    expect(screen.getAllByText('Released').length).toBe(3); // A, B, C Released
    expect(screen.getAllByText('Payment failed').length).toBe(1); // D stays Payment failed
    expect(screen.getAllByText('₹0').length).toBeGreaterThanOrEqual(1); // Total captured: ₹0
  }, 20000);

  it('Restaurant Reject & Timeout + Uneven Paise Split (₹50 ÷ 3 -> ₹16.67, ₹16.67, ₹16.66) both release all authorisations with ₹0 captured', async () => {
    // Part 1: Reject flow on ROL-2026
    const firstRender = render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /^Live Groups$/i })[0]);
    const openButtons = screen.getAllByRole('button', { name: /Open Group Cart/i });
    fireEvent.click(openButtons[1]); // ROL-2026 (RollXpress, ₹50 shared fees)

    // Meera is nominated Backup -> accept Backup role -> Lock -> Authorise all -> Submit
    fireEvent.click(screen.getByRole('button', { name: /Accept Backup Role/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Lock All Carts & Start Payment Authorisation/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /Authorise My Payment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Authorise ₹66\.67 Hold/i }));
    await waitFor(
      () => expect(screen.getByText(/Authorised up to ₹66\.67/i)).toBeTruthy(),
      { timeout: 3000 }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Simulate Other Members Authorising \(Demo\)/i })
    );
    await waitFor(
      () => expect(screen.getAllByText('Authorised').length).toBeGreaterThanOrEqual(3),
      { timeout: 3000 }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Continue to Restaurant & Order Confirmation/i })
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Submit to Restaurant \(Start 5:00 Timeout\)/i })
    );

    // Verify uneven paise split preview sums exactly to ₹50 (₹16.67, ₹16.67, ₹16.66)
    expect(screen.getAllByText('₹16.67').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('₹16.66')).toBeTruthy();

    // Click Reject -> Cancelled, 3 Released, ₹0 Captured
    fireEvent.click(screen.getByRole('button', { name: /^Reject$/i }));
    await waitFor(() =>
      expect(screen.getAllByText(/Restaurant rejected the order/i).length).toBeGreaterThanOrEqual(
        1
      )
    );
    expect(screen.getAllByText('Released').length).toBe(3);
    expect(screen.getAllByText('₹0').length).toBeGreaterThanOrEqual(1);
    firstRender.unmount();

    // Part 2: Timeout flow on fresh ROL-2026
    window.localStorage.clear();
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /^Live Groups$/i })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Open Group Cart/i })[1]);
    fireEvent.click(screen.getByRole('button', { name: /Accept Backup Role/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Lock All Carts & Start Payment Authorisation/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /Authorise My Payment/i }));
    fireEvent.click(screen.getByRole('button', { name: /Authorise ₹66\.67 Hold/i }));
    await waitFor(
      () => expect(screen.getByText(/Authorised up to ₹66\.67/i)).toBeTruthy(),
      { timeout: 3000 }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Simulate Other Members Authorising \(Demo\)/i })
    );
    await waitFor(
      () => expect(screen.getAllByText('Authorised').length).toBeGreaterThanOrEqual(3),
      { timeout: 3000 }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Continue to Restaurant & Order Confirmation/i })
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Submit to Restaurant \(Start 5:00 Timeout\)/i })
    );

    // Click Simulate timeout -> exact "Restaurant didn't respond" + Cancelled + 3 Released + ₹0 Captured
    fireEvent.click(screen.getByRole('button', { name: /Simulate timeout/i }));
    await waitFor(() =>
      expect(screen.getAllByText(/Restaurant didn't respond/i).length).toBeGreaterThanOrEqual(1)
    );
    expect(screen.getAllByText('Released').length).toBe(3);
    expect(screen.getAllByText('₹0').length).toBeGreaterThanOrEqual(1);
  }, 20000);
});
