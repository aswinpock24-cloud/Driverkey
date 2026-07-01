import React from 'react';
import { Calendar, UserCheck, AlertTriangle, Play, Plus, Clock, MapPin, Navigation, Trash, Edit, RefreshCw } from 'lucide-react';
import { checkDriverConflict, getTravelTime } from '@/lib/scheduler';

export default function DispatcherDashboard({
  drivers,
  trips,
  hotels,
  onRunScheduler,
  onAddTripClick,
  onEditTripClick,
  onDeleteTripClick,
  onStatusChange,
  isScheduling
}) {
  const activeDrivers = drivers.filter(d => d.status === 'ON_DUTY');
  const offDutyDrivers = drivers.filter(d => d.status === 'OFF_DUTY');

  // Group trips by driverId
  const getDriverTrips = (driverId) => {
    return trips
      .filter(t => t.driverId === driverId)
      .sort((a, b) => new Date(a.pickupTime) - new Date(b.pickupTime));
  };

  const unassignedTrips = trips.filter(t => !t.driverId);

  // Scan all schedules to detect travel conflicts
  const getSchedulesConflicts = () => {
    const conflicts = [];
    activeDrivers.forEach(driver => {
      const driverTrips = getDriverTrips(driver.id);
      
      for (let i = 0; i < driverTrips.length - 1; i++) {
        const tripA = driverTrips[i];
        const tripB = driverTrips[i+1];

        const startA = new Date(tripA.pickupTime).getTime();
        const durationA = getTravelTime(tripA.fromHotel, tripA.toHotel, hotels) * 60 * 1000;
        const endA = startA + durationA;

        const startB = new Date(tripB.pickupTime).getTime();
        
        // Travel time from trip A's destination to trip B's pickup
        const transitTime = getTravelTime(tripA.toHotel, tripB.fromHotel, hotels) * 60 * 1000;
        const timeNeeded = endA + transitTime;

        if (startB < timeNeeded) {
          const overlapMins = Math.round((timeNeeded - startB) / (60 * 1000));
          const transitMins = getTravelTime(tripA.toHotel, tripB.fromHotel, hotels);
          conflicts.push({
            driverName: driver.name,
            tripAName: tripA.passengerName || 'Staff',
            tripBName: tripB.passengerName || 'Staff',
            timeA: new Date(tripA.pickupTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timeB: new Date(tripB.pickupTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            locA: `${tripA.fromHotel} → ${tripA.toHotel}`,
            locB: `${tripB.fromHotel} → ${tripB.toHotel}`,
            transitMins,
            overlapMins
          });
        }
      }
    });
    return conflicts;
  };

  const conflictsList = getSchedulesConflicts();

  // Helper for trip cards colors
  const getTripColors = (type) => {
    switch (type) {
      case 'DEPARTURE':
        return {
          border: 'border-emerald-500/30 hover:border-emerald-500/60',
          bg: 'bg-emerald-950/20',
          badge: 'bg-emerald-950/50 text-emerald-400 border-emerald-500/20',
          indicator: 'bg-emerald-400 dot-pulse-green'
        };
      case 'MD_TRANSFER':
        return {
          border: 'border-blue-500/30 hover:border-blue-500/60',
          bg: 'bg-blue-950/20',
          badge: 'bg-blue-950/50 text-blue-400 border-blue-500/20',
          indicator: 'bg-blue-400 dot-pulse-blue'
        };
      case 'STAFF_TRANSFER':
        return {
          border: 'border-amber-500/30 hover:border-amber-500/60',
          bg: 'bg-amber-950/20',
          badge: 'bg-amber-950/50 text-amber-400 border-amber-500/20',
          indicator: 'bg-amber-400 dot-pulse-orange'
        };
      default:
        return {
          border: 'border-slate-800 hover:border-slate-700',
          bg: 'bg-slate-900/40',
          badge: 'bg-slate-800 text-slate-300 border-slate-750',
          indicator: 'bg-slate-400'
        };
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ASSIGNED':
        return 'text-amber-400 bg-amber-950/30 border border-amber-500/20';
      case 'ON_THE_WAY':
        return 'text-blue-400 bg-blue-950/30 border border-blue-500/20 animate-pulse';
      case 'COMPLETED':
        return 'text-emerald-400 bg-emerald-950/30 border border-emerald-500/20';
      case 'CANCELLED':
        return 'text-red-400 bg-red-950/30 border border-red-500/20';
      default:
        return 'text-slate-400 bg-slate-800 border border-white/5';
    }
  };

  const formatTime = (isoString) => {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="space-y-6">
      
      {/* ACTIONS BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-emerald-400" />
            Today's Dispatch Board
          </h2>
          <p className="text-xs text-slate-400">Manage daily logistics, auto-assign trips, and resolve conflicts.</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRunScheduler}
            disabled={isScheduling}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white text-sm font-semibold rounded-lg shadow-lg hover:shadow-emerald-950/20 transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isScheduling ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Scheduling...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                Auto-Assign Drivers
              </>
            )}
          </button>
          
          <button
            onClick={onAddTripClick}
            className="px-4 py-2 border border-slate-700 bg-slate-900/60 text-slate-200 text-sm font-semibold rounded-lg hover:bg-slate-800 hover:text-white transition flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Manual / Emergency
          </button>
        </div>
      </div>

      {/* CONFLICTS WARNING BANNER */}
      {conflictsList.length > 0 && (
        <div className="bg-red-950/40 border border-red-500/30 rounded-xl p-4 space-y-2">
          <h4 className="text-red-400 font-semibold text-sm flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            Driver Transit Conflicts Detected ({conflictsList.length})
          </h4>
          <div className="max-h-24 overflow-y-auto space-y-1 text-xs text-red-300/90 pl-7">
            {conflictsList.map((conflict, i) => (
              <p key={i}>
                ⚠️ <strong>{conflict.driverName}</strong> is overbooked: Trip "{conflict.tripAName}" ({conflict.timeA}, {conflict.locA}) ends too close to "{conflict.tripBName}" ({conflict.timeB}, {conflict.locB}). Driver needs <strong>{conflict.transitMins}m</strong> travel time but overlaps by <strong>{conflict.overlapMins}m</strong>.
              </p>
            ))}
          </div>
        </div>
      )}

      {/* TIMELINE GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        
        {/* UNASSIGNED / PENDING COLUMN */}
        <div className="glass-panel p-4 rounded-xl flex flex-col min-h-[450px] border-amber-500/20 bg-amber-950/5">
          <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4">
            <div>
              <h3 className="font-bold text-amber-400 flex items-center gap-2 text-sm uppercase tracking-wider">
                <span className="h-2 w-2 rounded-full bg-amber-400 dot-pulse-orange" />
                Unassigned / Pending
              </h3>
              <p className="text-[10px] text-slate-400">Awaiting scheduling or manual drop</p>
            </div>
            <span className="text-xs bg-amber-950/80 border border-amber-500/20 text-amber-400 font-semibold px-2 py-0.5 rounded-full">
              {unassignedTrips.length}
            </span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[500px]">
            {unassignedTrips.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center border border-dashed border-white/5 rounded-lg">
                <UserCheck className="h-8 w-8 text-slate-600 mb-2" />
                <span className="text-xs text-slate-500">No pending assignments</span>
              </div>
            ) : (
              unassignedTrips.map(trip => {
                const colors = getTripColors(trip.type);
                return (
                  <div 
                    key={trip.id} 
                    className={`p-3 border rounded-lg ${colors.border} ${colors.bg} space-y-2 relative transition group`}
                  >
                    <div className="flex justify-between items-start">
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold border ${colors.badge}`}>
                        {trip.type === 'DEPARTURE' ? 'Departure' : trip.type === 'MD_TRANSFER' ? 'VIP MD' : 'Staff'}
                      </span>
                      <div className="flex gap-1.5 opacity-40 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => onEditTripClick(trip)} className="p-1 hover:text-white text-slate-400 hover:bg-slate-800 rounded transition cursor-pointer">
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => onDeleteTripClick(trip.id)} className="p-1 hover:text-red-400 text-slate-400 hover:bg-slate-800 rounded transition cursor-pointer">
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="text-slate-200">
                      <h5 className="font-bold text-sm truncate">{trip.passengerName}</h5>
                      <span className="text-slate-400 text-xs block font-medium">Pax: {trip.passengerCount}</span>
                    </div>

                    <div className="text-xs space-y-1 pt-1 text-slate-300 border-t border-white/5">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3 text-slate-500 shrink-0" />
                        <span>Pickup: <strong className="text-white">{formatTime(trip.pickupTime)}</strong></span>
                      </div>
                      <div className="flex items-start gap-1.5 truncate">
                        <MapPin className="h-3 w-3 text-slate-500 shrink-0 mt-0.5" />
                        <span className="truncate">{trip.fromHotel} → {trip.toHotel}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ACTIVE DRIVERS COLUMNS */}
        {activeDrivers.map(driver => {
          const driverTrips = getDriverTrips(driver.id);
          
          return (
            <div key={driver.id} className="glass-panel p-4 rounded-xl flex flex-col min-h-[450px]">
              {/* Driver info header */}
              <div className="border-b border-white/5 pb-3 mb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-slate-200 text-base leading-tight truncate">{driver.name}</h3>
                    <span className="text-[10px] text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/20 font-semibold inline-block mt-1">
                      {driver.vehicleType} • {driver.vehicleNumber}
                    </span>
                  </div>
                  <span className="text-xs bg-slate-800 border border-white/5 text-slate-300 font-semibold px-2 py-0.5 rounded-full">
                    {driverTrips.length} Trips
                  </span>
                </div>
                
                <div className="flex items-center justify-between text-slate-400 text-[10px] mt-2">
                  <span className="uppercase tracking-wider">Shift: <strong>{driver.shift}</strong></span>
                  <span className="truncate">Loc: <strong>{driver.currentLocation || 'HQ'}</strong></span>
                </div>
              </div>

              {/* Driver Trip Schedule timeline */}
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[500px] relative">
                {driverTrips.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-center border border-dashed border-white/5 rounded-lg">
                    <Navigation className="h-8 w-8 text-slate-600 mb-2" />
                    <span className="text-xs text-slate-500">No trips assigned today</span>
                  </div>
                ) : (
                  driverTrips.map((trip, idx) => {
                    const colors = getTripColors(trip.type);
                    return (
                      <div 
                        key={trip.id} 
                        className={`p-3 border rounded-lg ${colors.border} ${colors.bg} space-y-2 relative transition group`}
                      >
                        <div className="flex justify-between items-start">
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold border ${colors.badge}`}>
                            {trip.type === 'DEPARTURE' ? 'Departure' : trip.type === 'MD_TRANSFER' ? 'VIP MD' : 'Staff'}
                          </span>
                          
                          <div className="flex gap-1.5 opacity-40 group-hover:opacity-100 transition-opacity">
                            <select
                              value={trip.status}
                              onChange={(e) => onStatusChange(trip.id, e.target.value)}
                              className={`text-[9px] px-1 py-0.5 rounded font-bold cursor-pointer outline-none border ${getStatusBadge(trip.status)}`}
                            >
                              <option value="ASSIGNED">🟡 Assigned</option>
                              <option value="ON_THE_WAY">🚗 On Way</option>
                              <option value="COMPLETED">✅ Done</option>
                              <option value="CANCELLED">❌ Cancel</option>
                            </select>
                            
                            <button onClick={() => onEditTripClick(trip)} className="p-1 hover:text-white text-slate-400 hover:bg-slate-800 rounded transition cursor-pointer">
                              <Edit className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => onDeleteTripClick(trip.id)} className="p-1 hover:text-red-400 text-slate-400 hover:bg-slate-800 rounded transition cursor-pointer">
                              <Trash className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="text-slate-200">
                          <h5 className="font-bold text-sm truncate">{trip.passengerName}</h5>
                          <div className="flex items-center justify-between text-xs text-slate-400">
                            <span>Pax: {trip.passengerCount}</span>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-semibold border-white/5 ${
                              trip.status === 'COMPLETED' ? 'text-emerald-400 bg-emerald-950/20' : 
                              trip.status === 'ON_THE_WAY' ? 'text-blue-400 bg-blue-950/20 animate-pulse' :
                              trip.status === 'CANCELLED' ? 'text-red-400 bg-red-950/20' :
                              'text-amber-400 bg-amber-950/20'
                            }`}>
                              {trip.status}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs space-y-1 pt-1 text-slate-300 border-t border-white/5">
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3 text-slate-500 shrink-0" />
                            <span>Pickup: <strong className="text-white">{formatTime(trip.pickupTime)}</strong></span>
                          </div>
                          <div className="flex items-start gap-1.5 truncate">
                            <MapPin className="h-3 w-3 text-slate-500 shrink-0 mt-0.5" />
                            <span className="truncate">{trip.fromHotel} → {trip.toHotel}</span>
                          </div>
                        </div>

                        {trip.notes && (
                          <div className="text-[10px] text-slate-400 italic bg-slate-950/20 p-1.5 rounded border border-white/5 truncate max-w-full">
                            {trip.notes}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
