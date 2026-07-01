import React from 'react';
import { Calendar, User, ShieldAlert, Award, Compass } from 'lucide-react';

export default function Header({ 
  activeTab, 
  setActiveTab, 
  drivers, 
  trips, 
  dbStatus 
}) {
  // Stats calculations
  const totalDrivers = drivers.length;
  const onDutyDrivers = drivers.filter(d => d.status === 'ON_DUTY').length;
  
  const totalDepartures = trips.filter(t => t.type === 'DEPARTURE').length;
  const totalTransfers = trips.filter(t => t.type === 'MD_TRANSFER' || t.type === 'STAFF_TRANSFER').length;
  const pendingTrips = trips.filter(t => !t.driverId).length;

  return (
    <header className="glass-panel border-b border-white/10 px-4 py-4 md:px-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-b-xl mb-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-gradient-to-tr from-emerald-500 to-blue-500 rounded-lg shadow-lg">
          <Compass className="h-6 w-6 text-white animate-spin-slow" />
        </div>
        <div>
          <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
            Samann Host Logistics
          </h1>
          <p className="text-xs text-slate-400 tracking-wider">PORT DEPARTURES & TRANSFER CONTROL SYSTEM</p>
        </div>
      </div>

      {/* Role Switcher */}
      <div className="flex bg-slate-900/80 p-1 rounded-lg border border-white/5 w-fit">
        <button
          onClick={() => setActiveTab('dispatcher')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
            activeTab === 'dispatcher'
              ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Award className="h-4 w-4" />
          Dispatcher Panel
        </button>
        <button
          onClick={() => setActiveTab('driver')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
            activeTab === 'driver'
              ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <User className="h-4 w-4" />
          Driver Dashboard
        </button>
      </div>

      {/* Connection Mode & Stats */}
      <div className="flex flex-wrap items-center gap-3 text-xs md:text-sm">
        {/* DB Connection Badge */}
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${
          dbStatus.connected 
            ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-400' 
            : 'bg-amber-950/60 border-amber-500/30 text-amber-400'
        }`}>
          <div className={`h-2 w-2 rounded-full ${dbStatus.connected ? 'bg-emerald-400 dot-pulse-green' : 'bg-amber-400 dot-pulse-orange'}`} />
          <span className="font-semibold">{dbStatus.mode}</span>
        </div>

        {/* Stats Pill */}
        <div className="flex bg-slate-950/40 border border-white/5 rounded-lg p-1 divide-x divide-white/5">
          <div className="px-2 md:px-3 text-center">
            <span className="block text-[10px] text-slate-500 font-medium uppercase">Drivers</span>
            <span className="text-sm font-bold text-white">{onDutyDrivers}/{totalDrivers}</span>
          </div>
          <div className="px-2 md:px-3 text-center">
            <span className="block text-[10px] text-slate-500 font-medium uppercase">Deps</span>
            <span className="text-sm font-bold text-emerald-400">{totalDepartures}</span>
          </div>
          <div className="px-2 md:px-3 text-center">
            <span className="block text-[10px] text-slate-500 font-medium uppercase">Transfers</span>
            <span className="text-sm font-bold text-blue-400">{totalTransfers}</span>
          </div>
          <div className="px-2 md:px-3 text-center text-amber-400">
            <span className="block text-[10px] text-slate-500 font-medium uppercase">Pending</span>
            <span className="text-sm font-bold">{pendingTrips}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
