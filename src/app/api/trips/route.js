import { NextResponse } from 'next/server';
import { getTrips, upsertTrip, deleteTrip } from '@/lib/dbHelper';

export async function GET() {
  try {
    const trips = await getTrips();
    return NextResponse.json(trips);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const data = await request.json();
    
    // Support batch upsert or single upsert
    if (Array.isArray(data)) {
      const results = [];
      for (const trip of data) {
        const res = await upsertTrip(trip);
        results.push(res);
      }
      return NextResponse.json(results);
    }
    
    const trip = await upsertTrip(data);
    return NextResponse.json(trip);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ error: 'Missing trip ID' }, { status: 400 });
    }
    
    const success = await deleteTrip(id);
    return NextResponse.json({ success });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
