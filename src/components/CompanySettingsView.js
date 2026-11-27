'use client';

import { useState } from 'react';
import { Settings, CheckCircle2 } from 'lucide-react';

export default function CompanySettingsView({ company, onRefresh }) {
  const [form, setForm] = useState({
    name: company.name || '',
    rif: company.rif || '',
    taxpayerType: company.taxpayerType || 'ORDINARIO',
    address: company.address || '',
    phone: company.phone || '',
    email: company.email || '',
    previousIvaCredit: company.previousIvaCredit ?? 0,
    ivaGeneralRate: ((company.ivaGeneralRate ?? 0.16) * 100).toFixed(0),
    ivaReducedRate: ((company.ivaReducedRate ?? 0.08) * 100).toFixed(0),
    ivaAdditionalRate: ((company.ivaAdditionalRate ?? 0.22) * 100).toFixed(0),
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch('/api/companies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: company.id,
          name: form.name,
          rif: form.rif,
          taxpayerType: form.taxpayerType,
          address: form.address,
          phone: form.phone,
          email: form.email,
          previousIvaCredit: Number(form.previousIvaCredit || 0),
          ivaGeneralRate: Number(form.ivaGeneralRate || 16) / 100,
          ivaReducedRate: Number(form.ivaReducedRate || 8) / 100,
          ivaAdditionalRate: Number(form.ivaAdditionalRate || 22) / 100,
        }),
      });
      if (res.ok) {
        setSaved(true);
        onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Parámetros Fiscales Configurables
        </p>
        <h2 className="text-xl font-bold text-slate-900 mt-0.5 flex items-center gap-2">
          <Settings className="w-5 h-5 text-emerald-600" />
          Configuración de {company.name}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Si las alícuotas o el excedente de crédito fiscal cambian, puedes ajustarlos aquí sin modificar el historial.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Razón Social de la Empresa *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">RIF *</label>
            <input
              type="text"
              required
              value={form.rif}
              onChange={(e) => setForm({ ...form, rif: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipo de Contribuyente
            </label>
            <select
              value={form.taxpayerType}
              onChange={(e) => setForm({ ...form, taxpayerType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ORDINARIO">ORDINARIO</option>
              <option value="ESPECIAL">ESPECIAL</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Correo</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dirección Fiscal</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Parámetros de I.V.A. (Forma 30)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-emerald-700 mb-1">
                Excedente Crédito Fiscal Mes Anterior Bs.
              </label>
              <input
                type="number"
                step="0.01"
                value={form.previousIvaCredit}
                onChange={(e) => setForm({ ...form, previousIvaCredit: e.target.value })}
                className="w-full rounded-lg border border-emerald-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alícuota General (%)
              </label>
              <input
                type="number"
                step="1"
                value={form.ivaGeneralRate}
                onChange={(e) => setForm({ ...form, ivaGeneralRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alícuota Reducida (%)
              </label>
              <input
                type="number"
                step="1"
                value={form.ivaReducedRate}
                onChange={(e) => setForm({ ...form, ivaReducedRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Configuración guardada y aplicada al Resumen IVA.
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
          >
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}

