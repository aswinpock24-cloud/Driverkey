import { NextResponse } from 'next/server';
import { getDrivers, getHotels, getTrips, upsertTrip } from '@/lib/dbHelper';
import { autoAssignTrips } from '@/lib/scheduler';

export async function POST() {
  try {
    const [drivers, hotels, trips] = await Promise.all([
      getDrivers(),
      getHotels(),
      getTrips()
    ]);

    // Run scheduling engine
    const scheduleResult = autoAssignTrips(drivers, hotels, trips);

    if (scheduleResult.success) {
      // Save all updated trips (assigned & unassigned) to database
      const allUpdatedTrips = [...scheduleResult.assigned, ...scheduleResult.unassigned];
      
      const savedTrips = [];
      for (const trip of allUpdatedTrips) {
        const saved = await upsertTrip(trip);
        savedTrips.push(saved);
      }

      return NextResponse.json({
        success: true,
        message: scheduleResult.message,
        trips: savedTrips
      });
    } else {
      return NextResponse.json({
        success: false,
        message: scheduleResult.message,
        trips: trips // return original unmodified
      });
    }
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
