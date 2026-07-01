import prisma, { testDbConnection } from './prisma';
import { DEFAULT_DRIVERS, DEFAULT_HOTELS, DEFAULT_TRIPS } from './mockData';

// In-memory store fallback for environments where SQLite is read-only or database is unavailable (e.g., direct Vercel demo)
let inMemoryDrivers = [...DEFAULT_DRIVERS];
let inMemoryHotels = [...DEFAULT_HOTELS];
let inMemoryTrips = [...DEFAULT_TRIPS];

let dbAvailable = null;

async function checkDb() {
  if (dbAvailable === null) {
    dbAvailable = await testDbConnection();
    if (dbAvailable) {
      try {
        await seedDatabaseIfEmpty();
      } catch (err) {
        console.error('Seeding failed:', err);
      }
    }
  }
  return dbAvailable;
}

async function seedDatabaseIfEmpty() {
  const driverCount = await prisma.driver.count();
  if (driverCount === 0) {
    console.log('Seeding drivers...');
    for (const d of DEFAULT_DRIVERS) {
      await prisma.driver.create({
        data: {
          id: d.id,
          name: d.name,
          phone: d.phone,
          vehicleNumber: d.vehicleNumber,
          vehicleType: d.vehicleType,
          status: d.status,
          shift: d.shift,
          currentLocation: d.currentLocation
        }
      });
    }
  }

  const hotelCount = await prisma.hotel.count();
  if (hotelCount === 0) {
    console.log('Seeding hotels...');
    for (const h of DEFAULT_HOTELS) {
      await prisma.hotel.create({
        data: {
          id: h.id,
          name: h.name,
          group: h.group
        }
      });
    }
  }

  const tripCount = await prisma.trip.count();
  if (tripCount === 0) {
    console.log('Seeding trips...');
    for (const t of DEFAULT_TRIPS) {
      await prisma.trip.create({
        data: {
          id: t.id,
          type: t.type,
          passengerName: t.passengerName,
          passengerCount: t.passengerCount,
          fromHotel: t.fromHotel,
          toHotel: t.toHotel,
          pickupTime: new Date(t.pickupTime),
          flightTime: t.flightTime ? new Date(t.flightTime) : null,
          status: t.status,
          driverId: t.driverId,
          notes: t.notes
        }
      });
    }
  }
}

// DRIVERS SERVICES
export async function getDrivers() {
  const isDb = await checkDb();
  if (isDb) {
    try {
      return await prisma.driver.findMany({
        orderBy: { name: 'asc' }
      });
    } catch (e) {
      console.warn('Prisma getDrivers failed, using fallback', e.message);
    }
  }
  return inMemoryDrivers;
}

export async function upsertDriver(driverData) {
  const isDb = await checkDb();
  const id = driverData.id || `d_${Date.now()}`;
  
  const payload = {
    name: driverData.name,
    phone: driverData.phone,
    vehicleNumber: driverData.vehicleNumber,
    vehicleType: driverData.vehicleType,
    status: driverData.status || 'OFF_DUTY',
    shift: driverData.shift || 'MORNING',
    currentLocation: driverData.currentLocation || 'HQ'
  };

  if (isDb) {
    try {
      if (driverData.id) {
        return await prisma.driver.update({
          where: { id: driverData.id },
          data: payload
        });
      } else {
        return await prisma.driver.create({
          data: { ...payload, id }
        });
      }
    } catch (e) {
      console.warn('Prisma upsertDriver failed, using fallback', e.message);
    }
  }

  // Fallback
  if (driverData.id) {
    const idx = inMemoryDrivers.findIndex(d => d.id === driverData.id);
    if (idx !== -1) {
      inMemoryDrivers[idx] = { ...inMemoryDrivers[idx], ...payload };
      return inMemoryDrivers[idx];
    }
  }
  const newDriver = { ...payload, id };
  inMemoryDrivers.push(newDriver);
  return newDriver;
}

// HOTELS SERVICES
export async function getHotels() {
  const isDb = await checkDb();
  if (isDb) {
    try {
      return await prisma.hotel.findMany({
        orderBy: { name: 'asc' }
      });
    } catch (e) {
      console.warn('Prisma getHotels failed, using fallback', e.message);
    }
  }
  return inMemoryHotels;
}

export async function addHotel(hotelData) {
  const isDb = await checkDb();
  const id = hotelData.id || `h_${Date.now()}`;
  const payload = {
    name: hotelData.name,
    group: hotelData.group
  };

  if (isDb) {
    try {
      return await prisma.hotel.create({
        data: { ...payload, id }
      });
    } catch (e) {
      console.warn('Prisma addHotel failed, using fallback', e.message);
    }
  }

  // Fallback
  const newHotel = { ...payload, id };
  inMemoryHotels.push(newHotel);
  return newHotel;
}

// TRIPS SERVICES
export async function getTrips() {
  const isDb = await checkDb();
  if (isDb) {
    try {
      const trips = await prisma.trip.findMany({
        orderBy: { pickupTime: 'asc' },
        include: { driver: true }
      });
      // Flatten driverName into trip for easier consumer access
      return trips.map(t => ({
        ...t,
        driverName: t.driver ? t.driver.name : null
      }));
    } catch (e) {
      console.warn('Prisma getTrips failed, using fallback', e.message);
    }
  }
  return inMemoryTrips;
}

export async function upsertTrip(tripData) {
  const isDb = await checkDb();
  const id = tripData.id || `t_${Date.now()}`;
  
  const payload = {
    type: tripData.type,
    passengerName: tripData.passengerName,
    passengerCount: parseInt(tripData.passengerCount || 1, 10),
    fromHotel: tripData.fromHotel,
    toHotel: tripData.toHotel,
    pickupTime: new Date(tripData.pickupTime),
    flightTime: tripData.flightTime ? new Date(tripData.flightTime) : null,
    status: tripData.status || 'ASSIGNED',
    driverId: tripData.driverId || null,
    notes: tripData.notes || ''
  };

  if (isDb) {
    try {
      let result;
      if (tripData.id) {
        result = await prisma.trip.update({
          where: { id: tripData.id },
          data: payload,
          include: { driver: true }
        });
      } else {
        result = await prisma.trip.create({
          data: { ...payload, id },
          include: { driver: true }
        });
      }
      return {
        ...result,
        driverName: result.driver ? result.driver.name : null
      };
    } catch (e) {
      console.warn('Prisma upsertTrip failed, using fallback', e.message);
    }
  }

  // Fallback
  const driverName = payload.driverId 
    ? (inMemoryDrivers.find(d => d.id === payload.driverId)?.name || null) 
    : null;

  const newTripObj = {
    ...payload,
    id,
    pickupTime: payload.pickupTime.toISOString(),
    flightTime: payload.flightTime ? payload.flightTime.toISOString() : null,
    driverName
  };

  if (tripData.id) {
    const idx = inMemoryTrips.findIndex(t => t.id === tripData.id);
    if (idx !== -1) {
      inMemoryTrips[idx] = { ...inMemoryTrips[idx], ...newTripObj };
      return inMemoryTrips[idx];
    }
  }
  inMemoryTrips.push(newTripObj);
  return newTripObj;
}

export async function updateTripsBatch(tripsList) {
  const isDb = await checkDb();
  const updatedTrips = [];

  for (const t of tripsList) {
    const updated = await upsertTrip(t);
    updatedTrips.push(updated);
  }

  return updatedTrips;
}

export async function deleteTrip(tripId) {
  const isDb = await checkDb();
  if (isDb) {
    try {
      await prisma.trip.delete({
        where: { id: tripId }
      });
      return true;
    } catch (e) {
      console.warn('Prisma deleteTrip failed, using fallback', e.message);
    }
  }

  const idx = inMemoryTrips.findIndex(t => t.id === tripId);
  if (idx !== -1) {
    inMemoryTrips.splice(idx, 1);
    return true;
  }
  return false;
}

export async function getDbStatus() {
  const isDb = await checkDb();
  return {
    connected: isDb,
    mode: isDb ? "SQLite Database" : "Client-Side Sandbox (Fallback)"
  };
}
