import { NextResponse } from 'next/server';
import { getDrivers, upsertDriver } from '@/lib/dbHelper';

export async function GET() {
  try {
    const drivers = await getDrivers();
    return NextResponse.json(drivers);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const data = await request.json();
    const driver = await upsertDriver(data);
    return NextResponse.json(driver);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
