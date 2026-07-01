export const DEFAULT_DRIVERS = [
  {
    id: "d1",
    name: "Ahmed",
    phone: "+971 50 123 4567",
    vehicleNumber: "DXB 101 A",
    vehicleType: "Sedan (4 Seater)",
    status: "ON_DUTY",
    shift: "MORNING",
    currentLocation: "Hotel A"
  },
  {
    id: "d2",
    name: "Ibrahim",
    phone: "+971 50 765 4321",
    vehicleNumber: "DXB 202 B",
    vehicleType: "Van (8 Seater)",
    status: "ON_DUTY",
    shift: "MORNING",
    currentLocation: "Hotel D"
  },
  {
    id: "d3",
    name: "Ali",
    phone: "+971 50 111 2222",
    vehicleNumber: "DXB 303 C",
    vehicleType: "Lexus Sedan (4 Seater)",
    status: "OFF_DUTY",
    shift: "EVENING",
    currentLocation: "HQ"
  },
  {
    id: "d4",
    name: "Yousef",
    phone: "+971 50 444 5555",
    vehicleNumber: "DXB 404 D",
    vehicleType: "SUV (7 Seater)",
    status: "ON_DUTY",
    shift: "MORNING",
    currentLocation: "Hotel B"
  }
];

export const DEFAULT_HOTELS = [
  { id: "h1", name: "Hotel A", group: "Hotel Group A" },
  { id: "h2", name: "Hotel B", group: "Hotel Group A" },
  { id: "h3", name: "Hotel C", group: "Hotel Group A" },
  { id: "h4", name: "Hotel D", group: "Hotel Group B" }
];

export const DEFAULT_TRIPS = [
  {
    id: "t1",
    type: "DEPARTURE",
    passengerName: "John Doe",
    passengerCount: 2,
    fromHotel: "Hotel A",
    toHotel: "Airport",
    pickupTime: new Date(new Date().setHours(6, 30, 0, 0)).toISOString(),
    flightTime: new Date(new Date().setHours(10, 0, 0, 0)).toISOString(),
    status: "ASSIGNED",
    driverId: "d1",
    driverName: "Ahmed",
    notes: "Requires child seat. Flight EK301."
  },
  {
    id: "t2",
    type: "DEPARTURE",
    passengerName: "David Smith",
    passengerCount: 1,
    fromHotel: "Hotel B",
    toHotel: "Airport",
    pickupTime: new Date(new Date().setHours(6, 35, 0, 0)).toISOString(),
    flightTime: new Date(new Date().setHours(10, 15, 0, 0)).toISOString(),
    status: "ASSIGNED",
    driverId: "d1",
    driverName: "Ahmed",
    notes: "Flight QR204."
  },
  {
    id: "t3",
    type: "DEPARTURE",
    passengerName: "Sarah Williams",
    passengerCount: 1,
    fromHotel: "Hotel C",
    toHotel: "Airport",
    pickupTime: new Date(new Date().setHours(6, 40, 0, 0)).toISOString(),
    flightTime: new Date(new Date().setHours(10, 20, 0, 0)).toISOString(),
    status: "ASSIGNED",
    driverId: "d1",
    driverName: "Ahmed",
    notes: "Flight BA107."
  },
  {
    id: "t4",
    type: "DEPARTURE",
    passengerName: "Alex Mercer",
    passengerCount: 3,
    fromHotel: "Hotel D",
    toHotel: "Airport",
    pickupTime: new Date(new Date().setHours(8, 0, 0, 0)).toISOString(),
    flightTime: new Date(new Date().setHours(11, 30, 0, 0)).toISOString(),
    status: "ASSIGNED",
    driverId: "d2",
    driverName: "Ibrahim",
    notes: "Flight LH430. Lots of luggage."
  },
  {
    id: "t5",
    type: "MD_TRANSFER",
    passengerName: "Mr. John (MD)",
    passengerCount: 1,
    fromHotel: "Hotel A",
    toHotel: "Hotel D",
    pickupTime: new Date(new Date().setHours(10, 30, 0, 0)).toISOString(),
    status: "ASSIGNED",
    driverId: "d1",
    driverName: "Ahmed",
    notes: "VIP Transfer. Keep vehicle pristine."
  },
  {
    id: "t6",
    type: "STAFF_TRANSFER",
    passengerName: "Staff 1",
    passengerCount: 2,
    fromHotel: "Hotel C",
    toHotel: "Hotel A",
    pickupTime: new Date(new Date().setHours(14, 0, 0, 0)).toISOString(),
    status: "ASSIGNED",
    driverId: "d2",
    driverName: "Ibrahim",
    notes: "Internal staff transfer."
  }
];
