import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ToastContainer } from './components/common/ToastContainer';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { ImportDataModal } from './components/modals/ImportDataModal';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { CashflowPage } from './pages/CashflowPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { ForecastPage } from './pages/ForecastPage';
import { HistoryPage } from './pages/HistoryPage';
import { SavingsForecastPage } from './pages/SavingsForecastPage';
import { formatIDR } from './utils/formatters';

const DashboardShell: React.FC = () => {
  const { activeTab, kpi, filters, savingsTarget, filteredTransactions } =
    useFinance();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage />;
      case 'cashflow':
        return <CashflowPage />;
      case 'categories':
        return <CategoriesPage />;
      case 'forecast':
        return <ForecastPage />;
      case 'savings':
        return <SavingsForecastPage />;
      case 'history':
        return <HistoryPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#0B1211] text-slate-100">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenImportModal={() => setImportModalOpen(true)}
        />

        {/* Print Header Only */}
        <div className="print-only px-6 pt-4 pb-3 border-b border-slate-300 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                FinBI — Laporan Keuangan Personal
              </h1>
              <p className="text-xs text-slate-600">
                Filter: Bulan={filters.month} | Kategori={filters.category} | Metode={filters.method} ({filteredTransactions.length} transaksi)
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p>Dicetak: {new Date().toLocaleString('id-ID')}</p>
              <p>
                Saldo Akhir: {formatIDR(kpi.netBalance)} | Target Tabungan:{' '}
                {formatIDR(savingsTarget)}
              </p>
            </div>
          </div>
        </div>

        <main className="flex-1 px-4 sm:px-6 py-6 max-w-[1600px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <ImportDataModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
      />
      <ToastContainer />
    </div>
  );
};

export function App() {
  return (
    <FinanceProvider>
      <DashboardShell />
    </FinanceProvider>
  );
}

export default App;
