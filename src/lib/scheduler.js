/**
 * Smart Scheduler Engine
 * Handles travel time, conflict detection, and automatic assignment
 */

// Travel times in minutes
const TRAVEL_TIMES = {
  SAME_HOTEL: 0,
  SAME_ZONE: 10,       // Hotels in the same group
  DIFFERENT_ZONE: 30,  // Hotels in different groups
  ZONE_A_TO_AIRPORT: 45,
  ZONE_B_TO_AIRPORT: 40,
  DEFAULT_AIRPORT: 45
};

/**
 * Get travel time between two locations in minutes
 */
export function getTravelTime(fromName, toName, hotels = []) {
  const fromClean = fromName.trim().toLowerCase();
  const toClean = toName.trim().toLowerCase();

  if (fromClean === toClean) return TRAVEL_TIMES.SAME_HOTEL;

  const isFromAirport = fromClean.includes('airport');
  const isToAirport = toClean.includes('airport');

  // Find hotel objects
  const hotelFrom = hotels.find(h => h.name.toLowerCase() === fromClean);
  const hotelTo = hotels.find(h => h.name.toLowerCase() === toClean);

  if (isFromAirport || isToAirport) {
    const hotel = isFromAirport ? hotelTo : hotelFrom;
    if (!hotel) return TRAVEL_TIMES.DEFAULT_AIRPORT;
    return hotel.group === 'Hotel Group B' || hotel.group === 'Group B'
      ? TRAVEL_TIMES.ZONE_B_TO_AIRPORT
      : TRAVEL_TIMES.ZONE_A_TO_AIRPORT;
  }

  if (hotelFrom && hotelTo) {
    return hotelFrom.group === hotelTo.group
      ? TRAVEL_TIMES.SAME_ZONE
      : TRAVEL_TIMES.DIFFERENT_ZONE;
  }

  // Fallback if hotels are not fully defined in DB
  return TRAVEL_TIMES.DIFFERENT_ZONE;
}

/**
 * Check if a new trip can be inserted into a driver's existing schedule without conflict
 * Takes into account travel time to the pickup and from the dropoff to the next pickup
 */
export function checkDriverConflict(driverTrips, newTrip, hotels = []) {
  if (!driverTrips || driverTrips.length === 0) return { conflict: false };

  const newStart = new Date(newTrip.pickupTime).getTime();
  const travelDuration = getTravelTime(newTrip.fromHotel, newTrip.toHotel, hotels) * 60 * 1000;
  const newEnd = newStart + travelDuration;

  for (const trip of driverTrips) {
    const tripStart = new Date(trip.pickupTime).getTime();
    const tripDuration = getTravelTime(trip.fromHotel, trip.toHotel, hotels) * 60 * 1000;
    const tripEnd = tripStart + tripDuration;

    // Check overlap: trip 1 starts before trip 2 ends, and trip 2 starts before trip 1 ends
    // But we also must add the transit time from trip 1's destination to trip 2's start
    if (newStart < tripEnd) {
      // New trip starts before existing trip ends
      // Check travel time from existing trip dropoff to new trip pickup
      const transitToNew = getTravelTime(trip.toHotel, newTrip.fromHotel, hotels) * 60 * 1000;
      if (newStart < tripEnd + transitToNew) {
        return {
          conflict: true,
          reason: `Conflicts with existing trip: "${trip.passengerName || 'Staff'}" (${trip.fromHotel} → ${trip.toHotel}). Driver needs ${getTravelTime(trip.toHotel, newTrip.fromHotel, hotels)} mins to drive between tasks.`
        };
      }
    } else {
      // New trip starts after existing trip ends
      // Check travel time from new trip dropoff to existing trip pickup
      const transitFromNew = getTravelTime(newTrip.toHotel, trip.fromHotel, hotels) * 60 * 1000;
      if (tripStart < newEnd + transitFromNew) {
        return {
          conflict: true,
          reason: `Conflicts with upcoming trip: "${trip.passengerName || 'Staff'}" (${trip.fromHotel} → ${trip.toHotel}). Driver needs ${getTravelTime(newTrip.toHotel, trip.fromHotel, hotels)} mins to drive between tasks.`
        };
      }
    }
  }

  return { conflict: false };
}

/**
 * Group departures by Area and close Pickup Times
 * Pickups within 30 minutes in the same hotel group are combined
 */
export function groupDepartures(departures, hotels = []) {
  const groups = [];
  const processedIds = new Set();

  // Sort departures by pickup time
  const sortedDeps = [...departures].sort((a, b) => new Date(a.pickupTime) - new Date(b.pickupTime));

  for (let i = 0; i < sortedDeps.length; i++) {
    const dep = sortedDeps[i];
    if (processedIds.has(dep.id)) continue;

    // Find hotel group/zone
    const hotelObj = hotels.find(h => h.name.toLowerCase() === dep.fromHotel.toLowerCase());
    const groupName = hotelObj ? hotelObj.group : 'Unknown';

    // Start a new combined pickup group
    const currentGroup = {
      groupName,
      baseTime: new Date(dep.pickupTime),
      trips: [dep],
      passengers: dep.passengerCount || 1
    };

    processedIds.add(dep.id);

    // Look for other departures from same area within 30 mins
    for (let j = i + 1; j < sortedDeps.length; j++) {
      const otherDep = sortedDeps[j];
      if (processedIds.has(otherDep.id)) continue;

      const otherHotel = hotels.find(h => h.name.toLowerCase() === otherDep.fromHotel.toLowerCase());
      const otherGroupName = otherHotel ? otherHotel.group : 'Unknown';

      if (groupName !== 'Unknown' && groupName === otherGroupName) {
        const timeDiff = Math.abs(new Date(otherDep.pickupTime) - currentGroup.baseTime) / (60 * 1000);
        
        // Combine if within 30 minutes and passenger limit is respected (max 4 per standard car)
        if (timeDiff <= 30 && (currentGroup.passengers + (otherDep.passengerCount || 1) <= 4)) {
          currentGroup.trips.push(otherDep);
          currentGroup.passengers += otherDep.passengerCount || 1;
          processedIds.add(otherDep.id);
        }
      }
    }

    groups.push(currentGroup);
  }

  return groups;
}

/**
 * Automatically assigns all trips to drivers
 */
export function autoAssignTrips(drivers, hotels, trips) {
  // Reset all assignments first (to run a fresh optimization)
  const assignedTrips = [];
  const unassignedTrips = [];

  // Filter on duty drivers
  const activeDrivers = drivers.filter(d => d.status === 'ON_DUTY');
  
  if (activeDrivers.length === 0) {
    return {
      success: false,
      message: "No drivers are currently marked as 'On Duty'. Please set driver status to On Duty to run scheduler.",
      assigned: [],
      unassigned: trips.map(t => ({ ...t, driverId: null, driverName: null }))
    };
  }

  // Separate departures from transfers
  const departures = trips.filter(t => t.type === 'DEPARTURE');
  const transfers = trips.filter(t => t.type === 'MD_TRANSFER' || t.type === 'STAFF_TRANSFER');

  // We initialize driver schedules: { driverId: [trips] }
  const driverSchedules = {};
  activeDrivers.forEach(d => {
    driverSchedules[d.id] = [];
  });

  // Step 1: Assign Departures by grouping them
  const depGroups = groupDepartures(departures, hotels);

  for (const group of depGroups) {
    // Sort drivers by current workload (fewer trips first) to balance work
    const sortedDrivers = [...activeDrivers].sort((a, b) => {
      const aCount = driverSchedules[a.id].length;
      const bCount = driverSchedules[b.id].length;
      return aCount - bCount;
    });

    let assigned = false;

    for (const driver of sortedDrivers) {
      // Check if we can assign all trips in this group to the driver
      let hasConflict = false;
      const tempTrips = [...driverSchedules[driver.id]];

      for (const trip of group.trips) {
        const check = checkDriverConflict(tempTrips, trip, hotels);
        if (check.conflict) {
          hasConflict = true;
          break;
        }
        // Temporarily add to check sequence
        tempTrips.push(trip);
      }

      if (!hasConflict) {
        // Assign group to driver
        group.trips.forEach(trip => {
          const updatedTrip = { ...trip, driverId: driver.id, driverName: driver.name };
          driverSchedules[driver.id].push(updatedTrip);
          assignedTrips.push(updatedTrip);
        });
        assigned = true;
        break;
      }
    }

    if (!assigned) {
      // Could not assign to any driver due to timing conflicts, mark as unassigned
      group.trips.forEach(trip => {
        unassignedTrips.push({ ...trip, driverId: null, driverName: null });
      });
    }
  }

  // Step 2: Assign Transfers (MD Transfers have priority over Staff Transfers)
  const sortedTransfers = [...transfers].sort((a, b) => {
    // MD_TRANSFER first, then STAFF_TRANSFER, then by time
    if (a.type === 'MD_TRANSFER' && b.type !== 'MD_TRANSFER') return -1;
    if (a.type !== 'MD_TRANSFER' && b.type === 'MD_TRANSFER') return 1;
    return new Date(a.pickupTime) - new Date(b.pickupTime);
  });

  for (const transfer of sortedTransfers) {
    // Prioritize drivers:
    // 1. No conflicts
    // 2. Workload balance
    // 3. Proximity (minimizing empty travel time to pickup location)
    const candidates = [];

    for (const driver of activeDrivers) {
      const schedule = driverSchedules[driver.id];
      const check = checkDriverConflict(schedule, transfer, hotels);

      if (!check.conflict) {
        // Calculate proximity metric
        let proximityScore = 100; // default large score

        if (schedule.length > 0) {
          // Sort schedule chronologically to find the trip right before this transfer
          const sortedSched = [...schedule].sort((a, b) => new Date(a.pickupTime) - new Date(b.pickupTime));
          
          let prevTrip = null;
          for (const t of sortedSched) {
            if (new Date(t.pickupTime) < new Date(transfer.pickupTime)) {
              prevTrip = t;
            } else {
              break;
            }
          }

          if (prevTrip) {
            // Distance from previous dropoff to transfer pickup
            proximityScore = getTravelTime(prevTrip.toHotel, transfer.fromHotel, hotels);
          }
        }

        candidates.push({
          driver,
          workload: schedule.length,
          proximityScore
        });
      }
    }

    if (candidates.length > 0) {
      // Sort candidates:
      // - First by proximity (if close, e.g. difference is within 15 mins travel)
      // - Second by workload (to balance tasks)
      candidates.sort((a, b) => {
        if (Math.abs(a.proximityScore - b.proximityScore) <= 15) {
          return a.workload - b.workload;
        }
        return a.proximityScore - b.proximityScore;
      });

      const bestDriver = candidates[0].driver;
      const updatedTransfer = { ...transfer, driverId: bestDriver.id, driverName: bestDriver.name };
      driverSchedules[bestDriver.id].push(updatedTransfer);
      assignedTrips.push(updatedTransfer);
    } else {
      unassignedTrips.push({ ...transfer, driverId: null, driverName: null });
    }
  }

  return {
    success: true,
    message: `Scheduled ${assignedTrips.length} trips, ${unassignedTrips.length} pending manual review.`,
    assigned: assignedTrips,
    unassigned: unassignedTrips
  };
}
