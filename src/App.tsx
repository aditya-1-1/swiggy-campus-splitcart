import React from 'react';
import { Cpu, ShieldCheck } from 'lucide-react';
import { JoinCodeModal } from './components/JoinCodeModal';
import { Navbar } from './components/Navbar';
import { CreateGroupScreen } from './components/screens/CreateGroupScreen';
import { DashboardScreen } from './components/screens/DashboardScreen';
import { GroupRoomScreen } from './components/screens/GroupRoomScreen';
import { IndividualCheckoutScreen } from './components/screens/IndividualCheckoutScreen';
import { JoinGroupScreen } from './components/screens/JoinGroupScreen';
import { LandingScreen } from './components/screens/LandingScreen';
import { OrderConfirmationScreen } from './components/screens/OrderConfirmationScreen';
import { ToastContainer } from './components/ToastContainer';
import { SplitCartProvider, useSplitCart } from './context/SplitCartContext';

const AppRouter: React.FC = () => {
  const { activeScreen } = useSplitCart();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFB]">
      <Navbar />

      <main className="flex-1">
        {activeScreen === 'landing' && <LandingScreen />}
        {activeScreen === 'dashboard' && <DashboardScreen />}
        {activeScreen === 'create' && <CreateGroupScreen />}
        {activeScreen === 'join' && <JoinGroupScreen />}
        {activeScreen === 'room' && <GroupRoomScreen />}
        {activeScreen === 'checkout' && <IndividualCheckoutScreen />}
        {activeScreen === 'confirmation' && <OrderConfirmationScreen />}
      </main>

      <footer className="bg-white border-t border-gray-100 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#686B78]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#FC8019] shrink-0" />
            <span>
              <strong>Swiggy Campus – SplitCart</strong> • Food for Thought Challenge 2.0
              Interactive Prototype (Simulated payments &amp; delivery; not connected to live
              Swiggy systems).
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-100 text-[11px] font-semibold text-[#535665] shrink-0">
            <Cpu className="w-3.5 h-3.5 text-[#FC8019]" />
            Swiggy MCP Adapter Ready
          </div>
        </div>
      </footer>

      <JoinCodeModal />
      <ToastContainer />
    </div>
  );
};

export function App() {
  return (
    <SplitCartProvider>
      <AppRouter />
    </SplitCartProvider>
  );
}

export default App;
