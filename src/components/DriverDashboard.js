import React, { useState } from 'react';
import { User, Phone, MapPin, Clock, ArrowRight, ShieldCheck, CheckCircle2, ChevronRight } from 'lucide-react';

export default function DriverDashboard({
  drivers,
  trips,
  onStatusChange
}) {
  const [selectedDriverId, setSelectedDriverId] = useState(drivers[0]?.id || '');

  const activeDriver = drivers.find(d => d.id === selectedDriverId);
  
  const driverTrips = trips
    .filter(t => t.driverId === selectedDriverId)
    .sort((a, b) => new Date(a.pickupTime) - new Date(b.pickupTime));

  const handleStartTrip = (tripId) => {
    onStatusChange(tripId, 'ON_THE_WAY');
  };

  const handleCompleteTrip = (tripId) => {
    onStatusChange(tripId, 'COMPLETED');
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ASSIGNED':
        return 'border-amber-500/20 bg-amber-950/20 text-amber-400';
      case 'ON_THE_WAY':
        return 'border-blue-500/20 bg-blue-950/20 text-blue-400 animate-pulse';
      case 'COMPLETED':
        return 'border-emerald-500/20 bg-emerald-950/20 text-emerald-400';
      case 'CANCELLED':
        return 'border-red-500/20 bg-red-950/20 text-red-400';
      default:
        return 'border-slate-800 bg-slate-900 text-slate-400';
    }
  };

  return (
    <div className="max-w-md mx-auto">
      
      {/* SIMULATOR SELECTOR HEADER */}
      <div className="glass-panel p-4 rounded-xl border border-white/10 mb-6">
        <label className="block text-xs font-semibold uppercase text-slate-400 mb-2">
          Select Driver to Simulate Mobile Dashboard
        </label>
        <div className="flex gap-2">
          <select
            value={selectedDriverId}
            onChange={(e) => setSelectedDriverId(e.target.value)}
            className="flex-1 px-3 py-2 glass-input font-medium"
          >
            {drivers.map(d => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.status === 'ON_DUTY' ? '🟢 On Duty' : '🔴 Off Duty'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* MOBILE DEVICE CONTROLLER SIMULATOR */}
      {activeDriver ? (
        <div className="border border-slate-800 rounded-[2.5rem] p-3.5 bg-slate-950 shadow-2xl relative">
          
          {/* Mobile Speaker & Camera Notch */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 h-5 w-32 bg-slate-950 rounded-b-xl z-20 flex items-center justify-center">
            <div className="h-1 w-12 bg-slate-800 rounded-full" />
          </div>

          <div className="bg-slate-900 rounded-[2.2rem] px-4 py-6 overflow-hidden border border-white/5 min-h-[550px] flex flex-col">
            
            {/* Simulation Header */}
            <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4 mt-1">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-full bg-slate-800 flex items-center justify-center border border-white/10">
                  <User className="h-4.5 w-4.5 text-blue-400" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-200 text-sm leading-tight">{activeDriver.name}</h4>
                  <span className="text-[10px] text-slate-400">{activeDriver.vehicleNumber}</span>
                </div>
              </div>
              <div className="text-right">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                  activeDriver.status === 'ON_DUTY' 
                    ? 'bg-emerald-950 text-emerald-400 border-emerald-500/20' 
                    : 'bg-red-950 text-red-400 border-red-500/20'
                }`}>
                  {activeDriver.status === 'ON_DUTY' ? 'ON DUTY' : 'OFF DUTY'}
                </span>
                <span className="block text-[8px] text-slate-500 uppercase mt-1">Shift: {activeDriver.shift}</span>
              </div>
            </div>

            {/* Simulated Active Schedule */}
            <div className="flex-1 flex flex-col justify-between">
              
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Assigned Runs ({driverTrips.length})</h3>
                
                <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                  {driverTrips.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-white/5 rounded-2xl">
                      <ShieldCheck className="h-10 w-10 text-slate-700 mb-2" />
                      <span className="text-sm text-slate-300 font-medium">All Clean!</span>
                      <span className="text-xs text-slate-500 mt-0.5">No pickups assigned to you.</span>
                    </div>
                  ) : (
                    driverTrips.map((trip, index) => (
                      <div 
                        key={trip.id}
                        className={`p-4 border rounded-xl glass-panel relative ${
                          trip.status === 'ON_THE_WAY' 
                            ? 'ring-2 ring-blue-500/40 border-blue-500/30' 
                            : 'border-white/5'
                        }`}
                      >
                        {/* Time & Type Tag */}
                        <div className="flex justify-between items-center mb-2.5">
                          <span className="text-xs font-bold text-white flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-blue-400" />
                            {new Date(trip.pickupTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className={`text-[9px] px-2 py-0.5 rounded font-bold border uppercase ${
                            trip.type === 'DEPARTURE' 
                              ? 'bg-emerald-950 text-emerald-400 border-emerald-500/20' 
                              : trip.type === 'MD_TRANSFER'
                              ? 'bg-blue-950 text-blue-400 border-blue-500/20'
                              : 'bg-amber-950 text-amber-400 border-amber-500/20'
                          }`}>
                            {trip.type === 'DEPARTURE' ? 'Departure' : trip.type === 'MD_TRANSFER' ? 'VIP MD' : 'Staff'}
                          </span>
                        </div>

                        {/* Passenger Details & Click-to-Call */}
                        <div className="flex justify-between items-start mb-3 bg-slate-950/20 p-2.5 rounded-lg border border-white/5">
                          <div>
                            <h5 className="font-bold text-sm text-slate-100">{trip.passengerName}</h5>
                            <span className="text-[10px] text-slate-400">Pax count: {trip.passengerCount}</span>
                          </div>
                          {activeDriver.phone && (
                            <a 
                              href={`tel:${activeDriver.phone}`} 
                              className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-md transition cursor-pointer"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>

                        {/* Route Locations */}
                        <div className="text-xs text-slate-300 space-y-2 mb-4 bg-slate-950/40 p-2.5 rounded-lg">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3.5 w-3.5 text-red-400 shrink-0" />
                            <span>Pickup: <strong className="text-white">{trip.fromHotel}</strong></span>
                          </div>
                          
                          <div className="h-3 border-l border-dashed border-slate-600 ml-1.5 flex items-center">
                            <ChevronRight className="h-3 w-3 text-slate-600 rotate-90" />
                          </div>

                          <div className="flex items-center gap-2">
                            <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            <span>Drop: <strong className="text-white">{trip.toHotel}</strong></span>
                          </div>
                        </div>

                        {/* Trip Remarks */}
                        {trip.notes && (
                          <div className="text-[10px] text-slate-400 bg-slate-950/30 p-2 rounded mb-4 border border-white/5">
                            <strong>Note:</strong> {trip.notes}
                          </div>
                        )}

                        {/* LARGE ACTION STATUS BUTTONS */}
                        {trip.status === 'ASSIGNED' && (
                          <button
                            onClick={() => handleStartTrip(trip.id)}
                            className="w-full py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-lg shadow transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            🚗 Start Driving (On the Way)
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {trip.status === 'ON_THE_WAY' && (
                          <button
                            onClick={() => handleCompleteTrip(trip.id)}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirm Completed Pickup
                          </button>
                        )}

                        {trip.status === 'COMPLETED' && (
                          <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-950/20 border border-emerald-500/20 py-2 rounded-lg">
                            <CheckCircle2 className="h-4 w-4" />
                            Completed & Logged
                          </div>
                        )}

                        {trip.status === 'CANCELLED' && (
                          <div className="flex items-center justify-center gap-1.5 text-xs text-red-400 font-semibold bg-red-950/20 border border-red-500/20 py-2 rounded-lg">
                            Trip Cancelled
                          </div>
                        )}

                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Mobile Home Bar */}
              <div className="w-28 h-1.5 bg-slate-800 rounded-full mx-auto mt-6 shrink-0" />

            </div>
          </div>
        </div>
      ) : (
        <p className="text-center text-slate-400">Please seed database to view simulated drivers.</p>
      )}

    </div>
  );
}
