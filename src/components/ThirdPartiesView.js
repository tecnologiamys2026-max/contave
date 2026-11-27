'use client';

import { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';

export default function ThirdPartiesView({ company, thirdParties, onRefresh }) {
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('ALL');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    type: 'PROVEEDOR',
    personType: 'PJ',
    name: '',
    rif: '',
    phone: '',
    address: '',
  });

  const filtered = thirdParties.filter((tp) =>
    filter === 'ALL' ? true : tp.type === filter || tp.type === 'AMBOS'
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/third-parties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId: company.id, ...form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando registro');
      setShowForm(false);
      setForm({
        type: 'PROVEEDOR',
        personType: 'PJ',
        name: '',
        rif: '',
        phone: '',
        address: '',
      });
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm('¿Eliminar este proveedor/cliente del catálogo?')) return;
    await fetch(`/api/third-parties?id=${id}`, { method: 'DELETE' });
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Directorio Fiscal — Autocompletado en Libros
          </p>
          <h2 className="text-xl font-bold text-slate-900 mt-0.5">
            Proveedores y Clientes — {company.name}
          </h2>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Proveedor / Cliente
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm"
        >
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600" />
            Registrar Proveedor o Cliente
          </h3>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Relación</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="PROVEEDOR">PROVEEDOR</option>
                <option value="CLIENTE">CLIENTE</option>
                <option value="AMBOS">AMBOS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo Persona</label>
              <select
                value={form.personType}
                onChange={(e) => setForm({ ...form, personType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="PJ">PJ (Persona Jurídica)</option>
                <option value="PN">PN (Persona Natural)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">RIF / Cédula *</label>
              <input
                type="text"
                required
                placeholder="J-12345678-9"
                value={form.rif}
                onChange={(e) => setForm({ ...form, rif: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono</label>
              <input
                type="text"
                placeholder="0414-0000000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre o Razón Social *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. DISTRIBUIDORA CENTRAL, C.A."
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dirección</label>
              <input
                type="text"
                placeholder="Opcional"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar Registro'}
            </button>
          </div>
        </form>
      )}

      <div className="flex gap-2">
        {[
          { id: 'ALL', label: `Todos (${thirdParties.length})` },
          { id: 'PROVEEDOR', label: 'Proveedores' },
          { id: 'CLIENTE', label: 'Clientes' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filter === f.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-900 text-slate-100 uppercase">
            <tr>
              <th className="px-4 py-2.5">RIF / Cédula</th>
              <th className="px-4 py-2.5">Nombre / Razón Social</th>
              <th className="px-4 py-2.5">Relación</th>
              <th className="px-4 py-2.5">Tipo</th>
              <th className="px-4 py-2.5">Teléfono</th>
              <th className="px-4 py-2.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No hay registros. Al cargar facturas en Compras o Ventas se guardan aquí automáticamente.
                </td>
              </tr>
            ) : (
              filtered.map((tp) => (
                <tr key={tp.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">{tp.rif}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{tp.name}</td>
                  <td className="px-4 py-2.5">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      {tp.type}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-500">{tp.personType}</td>
                  <td className="px-4 py-2.5 text-slate-500">{tp.phone || '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => handleDelete(tp.id)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

