'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  BookOpen,
  Layers,
  BarChart3,
  ListTree,
  Plus,
  ArrowRight,
  CheckCircle2,
  Calculator,
  Users,
  Settings,
  LogOut,
} from 'lucide-react';
import AuthGate from '@/components/AuthGate';
import PurchaseBookView from '@/components/PurchaseBookView';
import SalesBookView from '@/components/SalesBookView';
import JournalView from '@/components/JournalView';
import ReportsView from '@/components/ReportsView';
import AccountsView from '@/components/AccountsView';
import ThirdPartiesView from '@/components/ThirdPartiesView';
import CompanySettingsView from '@/components/CompanySettingsView';
import { MONTHS, formatBs, getMonthName } from '@/components/Formatters';

export default function ContaVeDashboard() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [firms, setFirms] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(4);
  const [activeTab, setActiveTab] = useState('dashboard');

  const [accounts, setAccounts] = useState([]);
  const [thirdParties, setThirdParties] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [journal, setJournal] = useState([]);
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);

  const [showNewCompany, setShowNewCompany] = useState(false);
  const [newCompany, setNewCompany] = useState({
    name: '',
    rif: '',
    taxpayerType: 'ORDINARIO',
    address: '',
  });

  const loadCompanies = useCallback(async () => {
    const res = await fetch('/api/companies');
    const data = await res.json();
    const list = data.firms || [];
    setFirms(list);
    if (!selectedCompanyId && list[0]?.companies?.length > 0) {
      setSelectedCompanyId(list[0].companies[0].id);
    }
    setLoading(false);
  }, [selectedCompanyId]);

  const loadCompanyData = useCallback(async () => {
    if (!selectedCompanyId) return;
    const qs = `companyId=${selectedCompanyId}&year=${year}&month=${month}`;
    const [accRes, purRes, salRes, jrnRes, repRes] = await Promise.all([
      fetch(`/api/accounts?companyId=${selectedCompanyId}`),
      fetch(`/api/purchases?${qs}`),
      fetch(`/api/sales?${qs}`),
      fetch(`/api/journal?${qs}`),
      fetch(`/api/reports?${qs}`),
    ]);
    const [accD, purD, salD, jrnD, repD] = await Promise.all([
      accRes.json(),
      purRes.json(),
      salRes.json(),
      jrnRes.json(),
      repRes.json(),
    ]);
    setAccounts(accD.accounts || []);
    setThirdParties(accD.thirdParties || []);
    setPurchases(purD.entries || []);
    setSales(salD.entries || []);
    setJournal(jrnD.entries || []);
    setReports(repD);
  }, [selectedCompanyId, year, month]);

  useEffect(() => {
    fetch('/api/auth')
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user || null);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (user) {
      loadCompanies();
    }
  }, [user, loadCompanies]);

  useEffect(() => {
    if (user && selectedCompanyId) {
      loadCompanyData();
    }
  }, [user, selectedCompanyId, loadCompanyData]);

  async function handleLogout() {
    await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    setUser(null);
    setFirms([]);
    setSelectedCompanyId(null);
  }

  const activeFirm = firms[0];
  const allCompanies = firms.flatMap((f) => f.companies || []);
  const activeCompany = allCompanies.find((c) => c.id === selectedCompanyId);

  async function handleCreateCompany(e) {
    e.preventDefault();
    const res = await fetch('/api/companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firmId: activeFirm?.id,
        ...newCompany,
      }),
    });
    const data = await res.json();
    if (res.ok && data.company) {
      setShowNewCompany(false);
      setNewCompany({ name: '', rif: '', taxpayerType: 'ORDINARIO', address: '' });
      await loadCompanies();
      setSelectedCompanyId(data.company.id);
    }
  }

  const navItems = [
    { id: 'dashboard', label: 'Panel Principal', icon: LayoutDashboard },
    { id: 'purchases', label: 'Libro de Compras', icon: ShoppingCart },
    { id: 'sales', label: 'Libro de Ventas', icon: Receipt },
    { id: 'journal', label: 'Libro Diario', icon: BookOpen },
    { id: 'mayor', label: 'Mayor Analítico', icon: Layers },
    { id: 'reports', label: 'Estados Financieros & IVA', icon: BarChart3 },
    { id: 'thirdParties', label: 'Proveedores y Clientes', icon: Users },
    { id: 'accounts', label: 'Plan de Cuentas', icon: ListTree },
    { id: 'settings', label: 'Configuración Empresa', icon: Settings },
  ];

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <Calculator className="w-10 h-10 text-emerald-600 mx-auto animate-pulse" />
          <p className="text-sm font-medium text-slate-600">Cargando ContaVE...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onAuthenticated={(loggedUser) => {
          setUser(loggedUser);
          setLoading(true);
        }}
      />
    );
  }

  if (loading || !activeCompany) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <Calculator className="w-10 h-10 text-emerald-600 mx-auto animate-pulse" />
          <p className="text-sm font-medium text-slate-600">Iniciando ContaVE SaaS...</p>
        </div>
      </div>
    );
  }

  const totalSales = sales.reduce(
    (s, x) => s + (x.documentType === 'NOTA_CREDITO' ? -x.totalAmount : x.totalAmount),
    0
  );
  const totalPurchases = purchases.reduce(
    (s, x) => s + (x.documentType === 'NOTA_CREDITO' ? -x.totalAmount : x.totalAmount),
    0
  );
  const ivaPay = reports?.ivaSummary?.ivaAPagar || 0;
  const ivaExcess = reports?.ivaSummary?.excedenteProximoMes || 0;
  const netProfit = reports?.incomeStatement?.utilidadNeta || 0;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar de la Firma Contable */}
      <aside className="w-full md:w-72 bg-slate-900 text-slate-100 flex flex-col shrink-0 print:hidden">
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 font-black text-lg">
              C
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight text-white leading-none">
                ContaVE
              </h1>
              <p className="text-[11px] text-emerald-400 font-medium mt-1">
                {activeFirm?.name || 'Firma Contable SaaS'}
              </p>
            </div>
          </div>
        </div>

        {/* Selector de Empresa Cliente */}
        <div className="p-4 border-b border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Empresa Cliente Activa
            </span>
            <button
              onClick={() => setShowNewCompany(true)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Nueva
            </button>
          </div>
          <select
            value={selectedCompanyId || ''}
            onChange={(e) => setSelectedCompanyId(Number(e.target.value))}
            className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-medium text-white"
          >
            {allCompanies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.rif})
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Contribuyente {activeCompany.taxpayerType}</span>
            <span className="font-mono text-slate-300">{activeCompany.rif}</span>
          </div>
        </div>

        {/* Selector de Período Fiscal */}
        <div className="p-4 border-b border-slate-800 grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Mes</label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] uppercase text-slate-400 mb-1">Año</label>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            >
              <option value={2025}>2025</option>
              <option value={2026}>2026</option>
              <option value={2027}>2027</option>
            </select>
          </div>
        </div>

        {/* Navegación */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="text-[11px] text-slate-400">
            Flujo Automático Activo:
            <span className="block text-emerald-400 font-medium mt-0.5">
              IVA ➔ Diario ➔ Mayor ➔ EE.FF.
            </span>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-300 truncate">{user.name}</span>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Área Principal */}
      <main className="flex-1 p-5 md:p-8 overflow-y-auto">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Resumen Ejecutivo · {getMonthName(month)} {year}
                </p>
                <h2 className="text-2xl font-bold text-slate-900 mt-0.5">
                  {activeCompany.name}
                </h2>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('purchases')}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  + Cargar Compra
                </button>
                <button
                  onClick={() => setActiveTab('sales')}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  + Cargar Venta
                </button>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Total Ventas (c/IVA)
                </span>
                <p className="text-2xl font-mono font-bold text-slate-900 mt-2 tabular-nums">
                  Bs. {formatBs(totalSales)}
                </p>
                <p className="text-xs text-slate-400 mt-1">{sales.length} documentos registrados</p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Total Compras (c/IVA)
                </span>
                <p className="text-2xl font-mono font-bold text-slate-900 mt-2 tabular-nums">
                  Bs. {formatBs(totalPurchases)}
                </p>
                <p className="text-xs text-slate-400 mt-1">{purchases.length} facturas registradas</p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  {ivaPay > 0 ? 'IVA a Pagar (SENIAT)' : 'Excedente Crédito Fiscal'}
                </span>
                <p
                  className={`text-2xl font-mono font-bold mt-2 tabular-nums ${
                    ivaPay > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  Bs. {formatBs(ivaPay > 0 ? ivaPay : ivaExcess)}
                </p>
                <p className="text-xs text-slate-400 mt-1">Según Forma 30 en vivo</p>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Utilidad Neta del Mes
                </span>
                <p
                  className={`text-2xl font-mono font-bold mt-2 tabular-nums ${
                    netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  Bs. {formatBs(netProfit)}
                </p>
                <p className="text-xs text-slate-400 mt-1">{journal.length} asientos en Diario</p>
              </div>
            </div>

            {/* Flujo en cadena visual */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-4">
                Contabilidad Conectada en Cadena (Cero Doble Transcripción)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
                <button
                  onClick={() => setActiveTab('purchases')}
                  className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 text-left hover:bg-emerald-50 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-emerald-700 font-bold text-xs mb-1">
                    <span>1. LIBROS IVA</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">Compras y Ventas</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Carga por Total o Base con formato SENIAT.
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('journal')}
                  className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 text-left hover:bg-indigo-50 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-indigo-700 font-bold text-xs mb-1">
                    <span>2. LIBRO DIARIO</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">Asientos Automáticos</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {journal.length} asientos cuadrados al 100%.
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('mayor')}
                  className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 text-left hover:bg-blue-50 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-blue-700 font-bold text-xs mb-1">
                    <span>3. LIBRO MAYOR</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">Mayor Analítico</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Saldos acumulados por cuenta en vivo.
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('reports')}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-left hover:bg-slate-100 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-slate-700 font-bold text-xs mb-1">
                    <span>4. EE.FF. Y FORMA 30</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">Reportes Listos</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Balance, Resultados y Resumen IVA.
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'purchases' && (
          <PurchaseBookView
            company={activeCompany}
            year={year}
            month={month}
            entries={purchases}
            sales={sales}
            accounts={accounts}
            thirdParties={thirdParties}
            onRefresh={loadCompanyData}
          />
        )}

        {activeTab === 'sales' && (
          <SalesBookView
            company={activeCompany}
            year={year}
            month={month}
            entries={sales}
            purchases={purchases}
            accounts={accounts}
            thirdParties={thirdParties}
            onRefresh={loadCompanyData}
          />
        )}

        {activeTab === 'journal' && (
          <JournalView
            company={activeCompany}
            year={year}
            month={month}
            entries={journal}
            accounts={accounts}
            onRefresh={loadCompanyData}
          />
        )}

        {activeTab === 'mayor' && (
          <ReportsView
            key="mayor"
            company={activeCompany}
            year={year}
            month={month}
            reports={reports}
            initialSubTab="mayor"
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            key="reports"
            company={activeCompany}
            year={year}
            month={month}
            reports={reports}
            initialSubTab="resultados"
          />
        )}

        {activeTab === 'thirdParties' && (
          <ThirdPartiesView
            company={activeCompany}
            thirdParties={thirdParties}
            onRefresh={loadCompanyData}
          />
        )}

        {activeTab === 'accounts' && (
          <AccountsView
            company={activeCompany}
            accounts={accounts}
            onRefresh={loadCompanyData}
          />
        )}

        {activeTab === 'settings' && (
          <CompanySettingsView
            key={activeCompany.id}
            company={activeCompany}
            onRefresh={async () => {
              await loadCompanies();
              await loadCompanyData();
            }}
          />
        )}
      </main>

      {/* Modal Nueva Empresa Cliente */}
      {showNewCompany && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreateCompany}
            className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-md shadow-xl space-y-4"
          >
            <div className="flex items-center gap-2 text-slate-900">
              <Building2 className="w-5 h-5 text-emerald-600" />
              <h3 className="text-lg font-bold">Agregar Nuevo Cliente a la Firma</h3>
            </div>
            <p className="text-xs text-slate-500">
              Se creará automáticamente con el Plan de Cuentas venezolano de 5 niveles precargado.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre o Razón Social *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Distribuidora Los Andes, C.A."
                  value={newCompany.name}
                  onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">RIF *</label>
                  <input
                    type="text"
                    required
                    placeholder="J-12345678-9"
                    value={newCompany.rif}
                    onChange={(e) => setNewCompany({ ...newCompany, rif: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo Contribuyente
                  </label>
                  <select
                    value={newCompany.taxpayerType}
                    onChange={(e) =>
                      setNewCompany({ ...newCompany, taxpayerType: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="ORDINARIO">ORDINARIO</option>
                    <option value="ESPECIAL">ESPECIAL</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dirección Fiscal
                </label>
                <input
                  type="text"
                  placeholder="Caracas, Venezuela"
                  value={newCompany.address}
                  onChange={(e) => setNewCompany({ ...newCompany, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewCompany(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
              >
                Crear Empresa
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
