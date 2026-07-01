'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Header from '@/components/Header';
import UploadPanel from '@/components/UploadPanel';
import DispatcherDashboard from '@/components/DispatcherDashboard';
import DriverDashboard from '@/components/DriverDashboard';
import ManualEditModal from '@/components/ManualEditModal';
import { DEFAULT_DRIVERS, DEFAULT_HOTELS, DEFAULT_TRIPS } from '@/lib/mockData';
import { autoAssignTrips } from '@/lib/scheduler';
import { Users, Building, Calendar, RefreshCw, Plus, Zap } from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState('dispatcher');
  const [activeSubView, setActiveSubView] = useState('timeline');

  const [drivers, setDrivers] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [trips, setTrips] = useState([]);
  const [dbStatus, setDbStatus] = useState({ connected: false, mode: 'Detecting...' });
  const [loading, setLoading] = useState(true);
  const [isScheduling, setIsScheduling] = useState(false);
  const [newDriverAlert, setNewDriverAlert] = useState(false); // Alert when new driver added mid-day

  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);

  const [newDriver, setNewDriver] = useState({
    name: '', phone: '', vehicleNumber: '',
    vehicleType: 'Sedan (4 Seater)', status: 'ON_DUTY', shift: 'MORNING'
  });
  const [newHotel, setNewHotel] = useState({ name: '', group: 'Hotel Group A' });

  // ─── Init ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    async function initData() {
      setLoading(true);
      try {
        const [driversRes, tripsRes] = await Promise.all([
          fetch('/api/drivers'),
          fetch('/api/trips')
        ]);
        if (!driversRes.ok) throw new Error('API unreachable');
        const [driversData, tripsData] = await Promise.all([
          driversRes.json(),
          tripsRes.json()
        ]);
        setDrivers(driversData);
        setTrips(tripsData);
        setHotels(DEFAULT_HOTELS);
        setDbStatus({ connected: true, mode: 'SQLite Database' });
      } catch {
        setDbStatus({ connected: false, mode: 'Browser Sandbox' });
        if (!localStorage.getItem('samann_drivers')) {
          localStorage.setItem('samann_drivers', JSON.stringify(DEFAULT_DRIVERS));
          localStorage.setItem('samann_hotels', JSON.stringify(DEFAULT_HOTELS));
          localStorage.setItem('samann_trips', JSON.stringify(DEFAULT_TRIPS));
        }
        setDrivers(JSON.parse(localStorage.getItem('samann_drivers') || '[]'));
        setHotels(JSON.parse(localStorage.getItem('samann_hotels') || '[]'));
        setTrips(JSON.parse(localStorage.getItem('samann_trips') || '[]'));
      } finally {
        setLoading(false);
      }
    }
    initData();
  }, []);

  // ─── Persist helpers ───────────────────────────────────────────────────────
  const saveDriversList = useCallback((updated) => {
    setDrivers(updated);
    localStorage.setItem('samann_drivers', JSON.stringify(updated));
  }, []);

  const saveHotelsList = useCallback((updated) => {
    setHotels(updated);
    localStorage.setItem('samann_hotels', JSON.stringify(updated));
  }, []);

  const saveTripsList = useCallback((updated) => {
    setTrips(updated);
    localStorage.setItem('samann_trips', JSON.stringify(updated));
  }, []);

  // ─── Auto-Scheduler ────────────────────────────────────────────────────────
  const handleRunScheduler = useCallback(async (currentDrivers, currentTrips) => {
    const driversToUse = currentDrivers || drivers;
    const tripsToUse = currentTrips || trips;

    setIsScheduling(true);
    setNewDriverAlert(false);

    // Try server-side first
    if (dbStatus.connected) {
      try {
        const res = await fetch('/api/scheduler', { method: 'POST' });
        const result = await res.json();
        if (result.success) {
          saveTripsList(result.trips);
          setIsScheduling(false);
          return;
        }
      } catch (e) {
        console.warn('Server scheduler failed, using client fallback', e);
      }
    }

    // Client-side fallback scheduler
    setTimeout(() => {
      const activeDrivers = driversToUse.filter(d => d.status === 'ON_DUTY');
      if (activeDrivers.length === 0) {
        alert("No drivers are currently 'On Duty'. Please set at least one driver to On Duty.");
        setIsScheduling(false);
        return;
      }
      const result = autoAssignTrips(driversToUse, hotels, tripsToUse);
      saveTripsList([...result.assigned, ...result.unassigned]);
      setIsScheduling(false);
    }, 600);
  }, [drivers, trips, hotels, dbStatus.connected, saveTripsList]);

  // ─── Import parsed trips ───────────────────────────────────────────────────
  const handleTripsImported = useCallback(async (newTrips) => {
    const merged = [...trips];
    newTrips.forEach(t => {
      const idx = merged.findIndex(x => x.id === t.id);
      if (idx !== -1) merged[idx] = t;
      else merged.push(t);
    });
    saveTripsList(merged);

    if (dbStatus.connected) {
      try {
        await fetch('/api/trips', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newTrips)
        });
      } catch (e) { console.warn('DB sync failed', e); }
    }
  }, [trips, dbStatus.connected, saveTripsList]);

  // ─── Trip status change ────────────────────────────────────────────────────
  const handleTripStatusChange = useCallback(async (tripId, newStatus) => {
    const updated = trips.map(t => t.id === tripId ? { ...t, status: newStatus } : t);
    saveTripsList(updated);

    if (dbStatus.connected) {
      try {
        const trip = updated.find(t => t.id === tripId);
        await fetch('/api/trips', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(trip)
        });
      } catch (e) { console.warn('DB sync failed', e); }
    }
  }, [trips, dbStatus.connected, saveTripsList]);

  // ─── Save manual trip ──────────────────────────────────────────────────────
  const handleSaveManualTrip = useCallback(async (payload) => {
    if (!payload.id) payload.id = `t_manual_${Date.now()}`;
    if (payload.driverId) {
      const drv = drivers.find(d => d.id === payload.driverId);
      payload.driverName = drv ? drv.name : null;
    } else {
      payload.driverName = null;
      payload.driverId = null;
    }

    const updated = payload.id && trips.find(t => t.id === payload.id)
      ? trips.map(t => t.id === payload.id ? payload : t)
      : [...trips, payload];

    saveTripsList(updated);
    setShowEditModal(false);
    setSelectedTrip(null);

    if (dbStatus.connected) {
      try {
        await fetch('/api/trips', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (e) { console.warn('DB sync failed', e); }
    }
  }, [trips, drivers, dbStatus.connected, saveTripsList]);

  // ─── Delete trip ───────────────────────────────────────────────────────────
  const handleDeleteTrip = useCallback(async (tripId) => {
    if (!confirm('Delete this trip?')) return;
    const filtered = trips.filter(t => t.id !== tripId);
    saveTripsList(filtered);
    if (dbStatus.connected) {
      try { await fetch(`/api/trips?id=${tripId}`, { method: 'DELETE' }); }
      catch (e) { console.warn('DB sync failed', e); }
    }
  }, [trips, dbStatus.connected, saveTripsList]);

  // ─── Add driver (with sudden-driver coordination) ──────────────────────────
  const handleAddDriver = useCallback(async (e) => {
    e.preventDefault();
    if (!newDriver.name.trim()) return;

    const driverPayload = { ...newDriver, id: `d_${Date.now()}`, currentLocation: 'HQ' };
    const updatedDrivers = [...drivers, driverPayload];
    saveDriversList(updatedDrivers);
    setNewDriver({ name: '', phone: '', vehicleNumber: '', vehicleType: 'Sedan (4 Seater)', status: 'ON_DUTY', shift: 'MORNING' });

    // If new driver is ON_DUTY and there are unassigned trips → trigger alert + auto-schedule
    if (driverPayload.status === 'ON_DUTY') {
      const unassigned = trips.filter(t => !t.driverId);
      if (unassigned.length > 0) {
        setNewDriverAlert(true); // Show banner
        // Auto-run scheduler with updated driver list immediately
        setTimeout(() => handleRunScheduler(updatedDrivers, trips), 300);
      }
    }

    if (dbStatus.connected) {
      try {
        await fetch('/api/drivers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(driverPayload)
        });
      } catch (e) { console.warn('DB sync failed', e); }
    }
  }, [drivers, trips, newDriver, dbStatus.connected, saveDriversList, handleRunScheduler]);

  // ─── Toggle driver duty ────────────────────────────────────────────────────
  const handleToggleDriverStatus = useCallback(async (driverId) => {
    const updated = drivers.map(d =>
      d.id === driverId
        ? { ...d, status: d.status === 'ON_DUTY' ? 'OFF_DUTY' : 'ON_DUTY' }
        : d
    );
    saveDriversList(updated);

    // If toggled to ON_DUTY and unassigned trips exist → auto-reschedule
    const changedDriver = updated.find(d => d.id === driverId);
    if (changedDriver?.status === 'ON_DUTY') {
      const unassigned = trips.filter(t => !t.driverId);
      if (unassigned.length > 0) {
        setNewDriverAlert(true);
        setTimeout(() => handleRunScheduler(updated, trips), 300);
      }
    }

    if (dbStatus.connected) {
      try {
        const drv = updated.find(d => d.id === driverId);
        await fetch('/api/drivers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(drv)
        });
      } catch (e) { console.warn('DB sync failed', e); }
    }
  }, [drivers, trips, dbStatus.connected, saveDriversList, handleRunScheduler]);

  // ─── Toggle shift ──────────────────────────────────────────────────────────
  const handleToggleDriverShift = useCallback(async (driverId, newShift) => {
    const updated = drivers.map(d => d.id === driverId ? { ...d, shift: newShift } : d);
    saveDriversList(updated);
    if (dbStatus.connected) {
      try {
        const drv = updated.find(d => d.id === driverId);
        await fetch('/api/drivers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(drv)
        });
      } catch (e) { console.warn('DB sync failed', e); }
    }
  }, [drivers, dbStatus.connected, saveDriversList]);

  // ─── Add hotel ─────────────────────────────────────────────────────────────
  const handleAddHotel = useCallback(async (e) => {
    e.preventDefault();
    if (!newHotel.name.trim()) return;
    const h = { ...newHotel, id: `h_${Date.now()}` };
    saveHotelsList([...hotels, h]);
    setNewHotel({ name: '', group: 'Hotel Group A' });
  }, [hotels, newHotel, saveHotelsList]);

  // ─── Reset sandbox ─────────────────────────────────────────────────────────
  const handleResetSandbox = useCallback(() => {
    if (!confirm('Reset all data to demo defaults?')) return;
    localStorage.removeItem('samann_drivers');
    localStorage.removeItem('samann_hotels');
    localStorage.removeItem('samann_trips');
    setDrivers(DEFAULT_DRIVERS);
    setHotels(DEFAULT_HOTELS);
    setTrips(DEFAULT_TRIPS);
    setNewDriverAlert(false);
  }, []);

  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col pb-12">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        drivers={drivers}
        trips={trips}
        dbStatus={dbStatus}
      />

      <main className="flex-1 px-4 md:px-8 max-w-[1600px] mx-auto w-full">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-96 gap-3 text-slate-400">
            <RefreshCw className="h-8 w-8 animate-spin text-emerald-500" />
            <span className="text-sm font-semibold">Initialising dispatch system...</span>
          </div>
        ) : activeTab === 'dispatcher' ? (

          <div className="space-y-6">

            {/* ── New Driver Alert Banner ── */}
            {newDriverAlert && (
              <div className="flex items-center justify-between gap-4 bg-blue-950/60 border border-blue-500/40 rounded-xl px-5 py-4 text-blue-300 text-sm">
                <div className="flex items-center gap-3">
                  <Zap className="h-5 w-5 text-blue-400 shrink-0" />
                  <div>
                    <p className="font-bold text-blue-200">New driver added & auto-coordinated!</p>
                    <p className="text-xs text-blue-400 mt-0.5">Unassigned trips have been redistributed to the newly available driver. Review the timeline below.</p>
                  </div>
                </div>
                <button
                  onClick={() => setNewDriverAlert(false)}
                  className="shrink-0 px-3 py-1.5 bg-blue-900/60 hover:bg-blue-800/60 border border-blue-500/30 rounded-lg text-xs font-semibold transition cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            <UploadPanel onTripsImported={handleTripsImported} />

            {/* Sub-tab nav */}
            <div className="flex flex-wrap border-b border-white/5 pb-0 gap-1">
              {[
                { key: 'timeline', label: 'Schedule Timeline', icon: <Calendar className="h-4 w-4" /> },
                { key: 'drivers',  label: `Driver Registry (${drivers.length})`, icon: <Users className="h-4 w-4" /> },
                { key: 'hotels',   label: 'Hotel Zones',  icon: <Building className="h-4 w-4" /> },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveSubView(tab.key)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition cursor-pointer whitespace-nowrap ${
                    activeSubView === tab.key
                      ? 'border-emerald-500 text-emerald-400'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.icon}{tab.label}
                </button>
              ))}
            </div>

            {/* ── Schedule Timeline ── */}
            {activeSubView === 'timeline' && (
              <DispatcherDashboard
                drivers={drivers}
                trips={trips}
                hotels={hotels}
                onRunScheduler={() => handleRunScheduler()}
                onAddTripClick={() => { setSelectedTrip(null); setShowEditModal(true); }}
                onEditTripClick={(trip) => { setSelectedTrip(trip); setShowEditModal(true); }}
                onDeleteTripClick={handleDeleteTrip}
                onStatusChange={handleTripStatusChange}
                isScheduling={isScheduling}
              />
            )}

            {/* ── Driver Registry ── */}
            {activeSubView === 'drivers' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="glass-panel p-5 rounded-xl border border-white/5 h-fit">
                  <h4 className="font-bold text-slate-200 mb-4 flex items-center gap-2 text-base">
                    <Plus className="h-5 w-5 text-emerald-400" />
                    Register Driver
                  </h4>
                  <form onSubmit={handleAddDriver} className="space-y-3 text-xs">
                    {[
                      { label:'Driver Name', key:'name', placeholder:'e.g. Ahmed', required:true },
                      { label:'Phone Number', key:'phone', placeholder:'+971 50 000 0000' },
                      { label:'Vehicle / Plate No', key:'vehicleNumber', placeholder:'e.g. DXB 101 A' },
                    ].map(f => (
                      <div key={f.key}>
                        <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wide text-[10px]">{f.label}</label>
                        <input
                          type="text"
                          value={newDriver[f.key]}
                          onChange={e => setNewDriver(p => ({ ...p, [f.key]: e.target.value }))}
                          placeholder={f.placeholder}
                          className="w-full px-3 py-2 glass-input text-sm"
                          required={f.required}
                        />
                      </div>
                    ))}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wide text-[10px]">Vehicle Type</label>
                        <select value={newDriver.vehicleType} onChange={e => setNewDriver(p => ({ ...p, vehicleType: e.target.value }))} className="w-full px-3 py-2 glass-input text-sm">
                          <option>Sedan (4 Seater)</option>
                          <option>Van (8 Seater)</option>
                          <option>SUV (7 Seater)</option>
                          <option>Lexus Sedan</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wide text-[10px]">Shift</label>
                        <select value={newDriver.shift} onChange={e => setNewDriver(p => ({ ...p, shift: e.target.value }))} className="w-full px-3 py-2 glass-input text-sm">
                          <option value="MORNING">Morning</option>
                          <option value="EVENING">Evening</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wide text-[10px]">Duty Status</label>
                      <select value={newDriver.status} onChange={e => setNewDriver(p => ({ ...p, status: e.target.value }))} className="w-full px-3 py-2 glass-input text-sm">
                        <option value="ON_DUTY">🟢 On Duty</option>
                        <option value="OFF_DUTY">⚪ Off Duty</option>
                      </select>
                    </div>
                    <button type="submit" className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow transition cursor-pointer text-sm mt-1">
                      Add Driver → Auto-Coordinate
                    </button>
                    <p className="text-[10px] text-slate-500 text-center">If driver is On Duty, unassigned trips are automatically redistributed.</p>
                  </form>
                </div>

                <div className="glass-panel p-5 rounded-xl border border-white/5 lg:col-span-2 overflow-x-auto">
                  <h4 className="font-bold text-slate-200 mb-4 text-base">Registered Fleet ({drivers.length} drivers)</h4>
                  <table className="w-full text-left text-xs text-slate-300 min-w-[500px]">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] text-slate-400 uppercase tracking-widest">
                        <th className="py-2.5 pr-3">Driver</th>
                        <th className="py-2.5 pr-3">Vehicle</th>
                        <th className="py-2.5 pr-3">Shift</th>
                        <th className="py-2.5 pr-3">Trips Today</th>
                        <th className="py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {drivers.map(driver => (
                        <tr key={driver.id} className="hover:bg-white/[0.02] transition">
                          <td className="py-3 pr-3">
                            <span className="font-semibold text-slate-100 block">{driver.name}</span>
                            <span className="text-[10px] text-slate-500">{driver.phone || '—'}</span>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="block">{driver.vehicleType}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{driver.vehicleNumber || '—'}</span>
                          </td>
                          <td className="py-3 pr-3">
                            <select value={driver.shift} onChange={e => handleToggleDriverShift(driver.id, e.target.value)}
                              className="bg-slate-900 border border-white/10 text-[11px] rounded px-2 py-1 cursor-pointer text-slate-300 outline-none">
                              <option value="MORNING">Morning</option>
                              <option value="EVENING">Evening</option>
                            </select>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="font-bold text-slate-200">{trips.filter(t => t.driverId === driver.id).length}</span>
                            <span className="text-slate-500 ml-1">trips</span>
                          </td>
                          <td className="py-3 text-right">
                            <button onClick={() => handleToggleDriverStatus(driver.id)}
                              className={`px-3 py-1 rounded-full font-bold border transition text-[10px] cursor-pointer ${
                                driver.status === 'ON_DUTY'
                                  ? 'bg-emerald-950/60 border-emerald-500/20 text-emerald-400 hover:bg-emerald-900'
                                  : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:bg-slate-800'
                              }`}>
                              {driver.status === 'ON_DUTY' ? '🟢 On Duty' : '⚪ Off Duty'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ── Hotel Zones ── */}
            {activeSubView === 'hotels' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="glass-panel p-5 rounded-xl border border-white/5 h-fit space-y-3">
                  <h4 className="font-bold text-slate-200 text-base flex items-center gap-2">
                    <Plus className="h-5 w-5 text-emerald-400" />Add Property
                  </h4>
                  <form onSubmit={handleAddHotel} className="space-y-3 text-xs">
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wide text-[10px]">Property Name</label>
                      <input type="text" value={newHotel.name} onChange={e => setNewHotel(p => ({ ...p, name: e.target.value }))}
                        placeholder="e.g. Hotel A" className="w-full px-3 py-2 glass-input text-sm" required />
                    </div>
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wide text-[10px]">Zone / Group</label>
                      <select value={newHotel.group} onChange={e => setNewHotel(p => ({ ...p, group: e.target.value }))} className="w-full px-3 py-2 glass-input text-sm">
                        <option value="Hotel Group A">Hotel Group A (Same Area)</option>
                        <option value="Hotel Group B">Hotel Group B</option>
                        <option value="Hotel Group C">Hotel Group C</option>
                      </select>
                    </div>
                    <button type="submit" className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-sm cursor-pointer transition">Add Location</button>
                  </form>
                  <div className="border-t border-white/5 pt-4 space-y-2">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold">Sandbox Controls</p>
                    <button onClick={handleResetSandbox}
                      className="w-full py-1.5 bg-red-950/40 border border-red-500/20 hover:bg-red-900/40 text-red-400 text-[11px] font-semibold rounded-lg cursor-pointer transition">
                      Reset to Demo Defaults
                    </button>
                  </div>
                </div>

                <div className="glass-panel p-5 rounded-xl border border-white/5 lg:col-span-2">
                  <h4 className="font-bold text-slate-200 mb-4 text-base">Hotel Zones ({hotels.length} properties)</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {Array.from(new Set(hotels.map(h => h.group))).map(group => (
                      <div key={group} className="bg-slate-900/40 border border-white/5 p-4 rounded-lg">
                        <h5 className="font-bold text-emerald-400 text-xs border-b border-white/5 pb-1.5 mb-2.5 uppercase tracking-wider flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 bg-emerald-400 rounded-full" />{group}
                          <span className="text-slate-500 font-normal normal-case ml-auto">
                            Travel between: ~10 mins
                          </span>
                        </h5>
                        <ul className="space-y-1.5 text-xs">
                          {hotels.filter(h => h.group === group).map(h => (
                            <li key={h.id} className="flex items-center justify-between py-1.5 px-2.5 bg-slate-950/20 rounded border border-white/5">
                              <span className="text-slate-200 font-medium">{h.name}</span>
                              <span className="text-[9px] text-slate-500 font-mono">ID:{h.id.slice(-4)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

          </div>
        ) : (
          /* ── Driver View ── */
          <DriverDashboard drivers={drivers} trips={trips} onStatusChange={handleTripStatusChange} />
        )}
      </main>

      {showEditModal && (
        <ManualEditModal
          trip={selectedTrip}
          drivers={drivers}
          hotels={hotels}
          onClose={() => { setShowEditModal(false); setSelectedTrip(null); }}
          onSave={handleSaveManualTrip}
        />
      )}
    </div>
  );
}
