import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';

export default function ManualEditModal({ 
  trip, 
  drivers, 
  hotels, 
  onClose, 
  onSave 
}) {
  const [formData, setFormData] = useState({
    id: '',
    type: 'DEPARTURE',
    passengerName: '',
    passengerCount: 1,
    fromHotel: 'Hotel A',
    toHotel: 'Airport',
    pickupTime: '',
    flightTime: '',
    status: 'ASSIGNED',
    driverId: '',
    notes: ''
  });

  const [error, setError] = useState('');

  useEffect(() => {
    if (trip) {
      // Edit mode: populate form
      const formatDateForInput = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        // Correct timezone offsetting for local datetime-local input
        const pad = (n) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      };

      setFormData({
        id: trip.id || '',
        type: trip.type || 'DEPARTURE',
        passengerName: trip.passengerName || '',
        passengerCount: trip.passengerCount || 1,
        fromHotel: trip.fromHotel || 'Hotel A',
        toHotel: trip.toHotel || 'Airport',
        pickupTime: formatDateForInput(trip.pickupTime),
        flightTime: formatDateForInput(trip.flightTime),
        status: trip.status || 'ASSIGNED',
        driverId: trip.driverId || '',
        notes: trip.notes || ''
      });
    } else {
      // Create mode: pre-fill reasonable defaults
      const now = new Date();
      const pad = (n) => n.toString().padStart(2, '0');
      const defaultTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T10:00`;
      
      setFormData({
        id: '',
        type: 'DEPARTURE',
        passengerName: '',
        passengerCount: 1,
        fromHotel: 'Hotel A',
        toHotel: 'Airport',
        pickupTime: defaultTime,
        flightTime: '',
        status: 'ASSIGNED',
        driverId: '',
        notes: ''
      });
    }
  }, [trip]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!formData.passengerName.trim()) {
      setError('Passenger/Staff name is required');
      return;
    }
    if (!formData.pickupTime) {
      setError('Pickup time is required');
      return;
    }

    const payload = {
      ...formData,
      pickupTime: new Date(formData.pickupTime).toISOString(),
      flightTime: formData.flightTime ? new Date(formData.flightTime).toISOString() : null,
      passengerCount: parseInt(formData.passengerCount, 10) || 1,
      driverId: formData.driverId === '' ? null : formData.driverId
    };

    onSave(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-lg rounded-xl overflow-hidden shadow-2xl border border-white/10 flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-slate-900/80">
          <h3 className="text-lg font-bold bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
            {formData.id ? 'Modify Assignment' : 'Add Emergency Booking / Transfer'}
          </h3>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm text-slate-200">
          {error && (
            <div className="bg-red-950/40 border border-red-500/30 text-red-300 p-3 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Type Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1.5">Booking Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { type: 'DEPARTURE', label: 'Departure', style: 'border-emerald-500/20 active:bg-emerald-950/20 text-emerald-400 hover:bg-emerald-950/10' },
                { type: 'MD_TRANSFER', label: 'VIP MD', style: 'border-blue-500/20 active:bg-blue-950/20 text-blue-400 hover:bg-blue-950/10' },
                { type: 'STAFF_TRANSFER', label: 'Staff Transfer', style: 'border-amber-500/20 active:bg-amber-950/20 text-amber-400 hover:bg-amber-950/10' }
              ].map(item => (
                <button
                  type="button"
                  key={item.type}
                  onClick={() => setFormData(prev => ({ ...prev, type: item.type }))}
                  className={`py-2 px-3 border rounded-lg text-center font-medium transition cursor-pointer ${
                    formData.type === item.type 
                      ? 'bg-slate-850 border-white/30 text-white ring-2 ring-emerald-500/50 shadow' 
                      : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Passenger Name */}
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">
                {formData.type === 'STAFF_TRANSFER' ? 'Staff Name' : 'Guest Name'}
              </label>
              <input
                type="text"
                name="passengerName"
                value={formData.passengerName}
                onChange={handleChange}
                placeholder="e.g. John Doe"
                className="w-full px-3 py-2 glass-input"
                required
              />
            </div>

            {/* Passenger Count */}
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Pax Count</label>
              <input
                type="number"
                name="passengerCount"
                value={formData.passengerCount}
                onChange={handleChange}
                min="1"
                max="30"
                className="w-full px-3 py-2 glass-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* From Hotel */}
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">From Location</label>
              <select
                name="fromHotel"
                value={formData.fromHotel}
                onChange={handleChange}
                className="w-full px-3 py-2 glass-input"
              >
                <option value="Samann Host">Samann Host (Default)</option>
                {hotels.map(h => (
                  <option key={h.id} value={h.name}>{h.name}</option>
                ))}
              </select>
            </div>

            {/* To Hotel */}
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Destination Location</label>
              {formData.type === 'DEPARTURE' ? (
                <input
                  type="text"
                  name="toHotel"
                  value={formData.toHotel}
                  onChange={handleChange}
                  placeholder="e.g. Airport, flight number"
                  className="w-full px-3 py-2 glass-input"
                />
              ) : (
                <select
                  name="toHotel"
                  value={formData.toHotel}
                  onChange={handleChange}
                  className="w-full px-3 py-2 glass-input"
                >
                  <option value="Airport">Airport</option>
                  <option value="Samann Host">Samann Host</option>
                  {hotels.map(h => (
                    <option key={h.id} value={h.name}>{h.name}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Pickup Time */}
            <div className={formData.type === 'DEPARTURE' ? 'col-span-1' : 'col-span-2'}>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Pickup Date & Time</label>
              <input
                type="datetime-local"
                name="pickupTime"
                value={formData.pickupTime}
                onChange={handleChange}
                className="w-full px-3 py-2 glass-input"
                required
              />
            </div>

            {/* Flight Time (Only for departures) */}
            {formData.type === 'DEPARTURE' && (
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Flight Time</label>
                <input
                  type="datetime-local"
                  name="flightTime"
                  value={formData.flightTime}
                  onChange={handleChange}
                  className="w-full px-3 py-2 glass-input"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Driver Assignment */}
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Assign Driver</label>
              <select
                name="driverId"
                value={formData.driverId}
                onChange={handleChange}
                className="w-full px-3 py-2 glass-input"
              >
                <option value="">-- Unassigned / Pending --</option>
                {drivers
                  .filter(d => d.status === 'ON_DUTY')
                  .map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.shift} - {d.vehicleNumber})
                    </option>
                  ))
                }
              </select>
            </div>

            {/* Trip Status */}
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Trip Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 glass-input"
              >
                <option value="ASSIGNED">🟡 Assigned</option>
                <option value="ON_THE_WAY">🚗 On the Way</option>
                <option value="COMPLETED">✅ Completed</option>
                <option value="CANCELLED">❌ Cancelled</option>
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Remarks / Flight Details</label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              rows="3"
              placeholder="e.g. Flight EK301. Heavy luggage. Special request."
              className="w-full px-3 py-2 glass-input resize-none"
            />
          </div>

          {/* Modal Footer Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-700 bg-slate-950/20 text-slate-300 font-medium rounded-lg hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-medium rounded-lg shadow-lg hover:shadow-emerald-950/20 transition flex items-center gap-2 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Record
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
