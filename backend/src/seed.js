import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';
import { Organization } from './models/Organization.js';
import { Donation } from './models/Donation.js';
import { Reservation } from './models/Reservation.js';
import { Report } from './models/Report.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/foodbridge';

async function seed() {
  await connectDB(MONGODB_URI);
  console.log('Connected to MongoDB for seeding...');

  await Promise.all([
    User.deleteMany({}),
    Organization.deleteMany({}),
    Donation.deleteMany({}),
    Reservation.deleteMany({}),
    Report.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Password@123', 10);

  const donorOrg = await Organization.create({
    name: 'Spice Garden Kitchen & Catering',
    type: 'donor',
    address: { street: '42 MG Road', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' },
    contactInfo: { email: 'donor@foodbridge.test', phone: '+91-9876543210' },
    location: { type: 'Point', coordinates: [77.6066, 12.9756], address: '42 MG Road, Bengaluru' },
    verificationStatus: 'verified',
  });

  const ngoOrg = await Organization.create({
    name: 'Asha Community Food Bank',
    type: 'ngo',
    registrationNumber: 'NGO-KA-2024-0891',
    address: { street: '18 Indiranagar 100ft Rd', city: 'Bengaluru', state: 'Karnataka', postalCode: '560038' },
    contactInfo: { email: 'ngo@foodbridge.test', phone: '+91-9876501234' },
    location: { type: 'Point', coordinates: [77.6408, 12.9784], address: '18 Indiranagar 100ft Rd, Bengaluru' },
    verificationStatus: 'verified',
  });

  const pendingNgoOrg = await Organization.create({
    name: 'Hope Meals Trust',
    type: 'ngo',
    registrationNumber: 'NGO-KA-2026-1122',
    address: { street: '9 Koramangala 4th Block', city: 'Bengaluru', state: 'Karnataka', postalCode: '560034' },
    contactInfo: { email: 'hopemeals@foodbridge.test', phone: '+91-9876599999' },
    location: { type: 'Point', coordinates: [77.6245, 12.9352], address: '9 Koramangala 4th Block, Bengaluru' },
    verificationStatus: 'pending',
  });

  // Verified Partner NGOs across major Indian cities (real coordinates)
  await Organization.create([
    {
      name: 'Seva Sahyog Food Relief — Pune',
      type: 'ngo',
      registrationNumber: 'NGO-MH-2023-1042',
      address: { street: '15 FC Road, Shivajinagar', city: 'Pune', state: 'Maharashtra', postalCode: '411004' },
      contactInfo: { email: 'pune@sevasahyog.org', phone: '+91-9822011223' },
      location: { type: 'Point', coordinates: [73.8415, 18.5284], address: '15 FC Road, Shivajinagar, Pune' },
      verificationStatus: 'verified',
    },
    {
      name: 'Annapurna Community Kitchen — Kothrud',
      type: 'ngo',
      registrationNumber: 'NGO-MH-2022-0774',
      address: { street: '82 Karve Road, Kothrud', city: 'Pune', state: 'Maharashtra', postalCode: '411038' },
      contactInfo: { email: 'kothrud@annapurnacare.org', phone: '+91-9823044556' },
      location: { type: 'Point', coordinates: [73.8077, 18.5074], address: '82 Karve Road, Kothrud, Pune' },
      verificationStatus: 'verified',
    },
    {
      name: 'Mumbai Hunger Relief Trust',
      type: 'ngo',
      registrationNumber: 'NGO-MH-2021-0519',
      address: { street: '24 Dadar West', city: 'Mumbai', state: 'Maharashtra', postalCode: '400028' },
      contactInfo: { email: 'help@mumbaihungerrelief.org', phone: '+91-9820012345' },
      location: { type: 'Point', coordinates: [72.8424, 19.0178], address: '24 Dadar West, Mumbai' },
      verificationStatus: 'verified',
    },
    {
      name: 'Bandra Care & Meal Foundation',
      type: 'ngo',
      registrationNumber: 'NGO-MH-2023-0881',
      address: { street: '11 Hill Road, Bandra West', city: 'Mumbai', state: 'Maharashtra', postalCode: '400050' },
      contactInfo: { email: 'contact@bandracare.org', phone: '+91-9820199887' },
      location: { type: 'Point', coordinates: [72.8300, 19.0544], address: '11 Hill Road, Bandra West, Mumbai' },
      verificationStatus: 'verified',
    },
    {
      name: 'Delhi Roti Bank Network',
      type: 'ngo',
      registrationNumber: 'NGO-DL-2022-0309',
      address: { street: '45 Connaught Place', city: 'New Delhi', state: 'Delhi', postalCode: '110001' },
      contactInfo: { email: 'dispatch@delhirotibank.org', phone: '+91-9811011223' },
      location: { type: 'Point', coordinates: [77.2167, 28.6315], address: '45 Connaught Place, New Delhi' },
      verificationStatus: 'verified',
    },
    {
      name: 'Sahyog Jan Seva Shelter',
      type: 'ngo',
      registrationNumber: 'NGO-DL-2024-0612',
      address: { street: '18 Lajpat Nagar II', city: 'New Delhi', state: 'Delhi', postalCode: '110024' },
      contactInfo: { email: 'care@sahyogjanseva.org', phone: '+91-9811233445' },
      location: { type: 'Point', coordinates: [77.2432, 28.5677], address: '18 Lajpat Nagar II, New Delhi' },
      verificationStatus: 'verified',
    },
    {
      name: 'Akshaya Annadanam Foundation',
      type: 'ngo',
      registrationNumber: 'NGO-KA-2023-0412',
      address: { street: '24 Jayanagar 4th Block', city: 'Bengaluru', state: 'Karnataka', postalCode: '560011' },
      contactInfo: { email: 'contact@akshayaannadanam.org', phone: '+91-9845011223' },
      location: { type: 'Point', coordinates: [77.5838, 12.9299], address: '24 Jayanagar 4th Block, Bengaluru' },
      verificationStatus: 'verified',
    },
    {
      name: 'Central Community Meals Trust',
      type: 'ngo',
      registrationNumber: 'NGO-KA-2022-0198',
      address: { street: '112 Richmond Road', city: 'Bengaluru', state: 'Karnataka', postalCode: '560025' },
      contactInfo: { email: 'blr.central@communitymeals.org', phone: '+91-9900123456' },
      location: { type: 'Point', coordinates: [77.6012, 12.9665], address: '112 Richmond Road, Bengaluru' },
      verificationStatus: 'verified',
    },
    {
      name: 'Hyderabad MealShare Collective',
      type: 'ngo',
      registrationNumber: 'NGO-TS-2023-0295',
      address: { street: '33 Banjara Hills Road No 12', city: 'Hyderabad', state: 'Telangana', postalCode: '500034' },
      contactInfo: { email: 'info@hydmealshare.org', phone: '+91-9849011223' },
      location: { type: 'Point', coordinates: [78.4346, 17.4156], address: '33 Banjara Hills, Hyderabad' },
      verificationStatus: 'verified',
    },
    {
      name: 'Madras Compassion Food Drive',
      type: 'ngo',
      registrationNumber: 'NGO-TN-2022-0718',
      address: { street: '90 T. Nagar North Usman Rd', city: 'Chennai', state: 'Tamil Nadu', postalCode: '600017' },
      contactInfo: { email: 'team@madrasfooddrive.org', phone: '+91-9840011223' },
      location: { type: 'Point', coordinates: [80.2337, 13.0418], address: '90 T. Nagar, Chennai' },
      verificationStatus: 'verified',
    },
    {
      name: 'Jaipur Ahaar Seva Kendra',
      type: 'ngo',
      registrationNumber: 'NGO-RJ-2023-0441',
      address: { street: '51 MI Road, C-Scheme', city: 'Jaipur', state: 'Rajasthan', postalCode: '302001' },
      contactInfo: { email: 'seva@jaipurahaar.org', phone: '+91-9829011223' },
      location: { type: 'Point', coordinates: [75.8022, 26.9124], address: '51 MI Road, Jaipur' },
      verificationStatus: 'verified',
    },
    {
      name: 'Kolkata Share-A-Meal Society',
      type: 'ngo',
      registrationNumber: 'NGO-WB-2022-0520',
      address: { street: '27 Park Street', city: 'Kolkata', state: 'West Bengal', postalCode: '700016' },
      contactInfo: { email: 'connect@kolkatameals.org', phone: '+91-9830011223' },
      location: { type: 'Point', coordinates: [88.3525, 22.5535], address: '27 Park Street, Kolkata' },
      verificationStatus: 'verified',
    },
    // Tier-2 / mid-size Indian cities. Coordinates are city-centre points resolved
    // live from the OpenStreetMap Nominatim API (nominatim.openstreetmap.org/search).
    {
      name: 'Orange City Annapurna Trust — Nagpur',
      type: 'ngo',
      registrationNumber: 'NGO-MH-2024-1201',
      address: { street: 'Sitabuldi Main Road', city: 'Nagpur', state: 'Maharashtra' },
      contactInfo: { email: 'nagpur@orangecityannapurna.org', phone: '+91-9822014567' },
      location: { type: 'Point', coordinates: [79.0820556, 21.1498134], address: 'Sitabuldi, Nagpur' },
      verificationStatus: 'verified',
    },
    {
      name: 'Indore Anna Seva Foundation',
      type: 'ngo',
      registrationNumber: 'NGO-MP-2024-1202',
      address: { street: 'Vijay Nagar Main Road', city: 'Indore', state: 'Madhya Pradesh' },
      contactInfo: { email: 'indore@annaseva.org', phone: '+91-9826014568' },
      location: { type: 'Point', coordinates: [75.8681996, 22.7203616], address: 'Vijay Nagar, Indore' },
      verificationStatus: 'verified',
    },
    {
      name: 'Surat Sneh Bhojan Kendra',
      type: 'ngo',
      registrationNumber: 'NGO-GJ-2024-1203',
      address: { street: 'Adajan Road', city: 'Surat', state: 'Gujarat' },
      contactInfo: { email: 'surat@snehbhojan.org', phone: '+91-9825014569' },
      location: { type: 'Point', coordinates: [72.8317058, 21.2094892], address: 'Adajan, Surat' },
      verificationStatus: 'verified',
    },
    {
      name: 'Kovai Community Kitchen Trust',
      type: 'ngo',
      registrationNumber: 'NGO-TN-2024-1204',
      address: { street: 'R.S. Puram West Road', city: 'Coimbatore', state: 'Tamil Nadu' },
      contactInfo: { email: 'coimbatore@kovaikitchen.org', phone: '+91-9843014570' },
      location: { type: 'Point', coordinates: [76.9628425, 11.0018115], address: 'R.S. Puram, Coimbatore' },
      verificationStatus: 'verified',
    },
    {
      name: 'Kochi Coastal MealShare',
      type: 'ngo',
      registrationNumber: 'NGO-KL-2024-1205',
      address: { street: 'Marine Drive Walkway', city: 'Kochi', state: 'Kerala' },
      contactInfo: { email: 'kochi@coastalmealshare.org', phone: '+91-9847014571' },
      location: { type: 'Point', coordinates: [76.2444378, 9.9679032], address: 'Marine Drive, Kochi' },
      verificationStatus: 'verified',
    },
    {
      name: 'Chandigarh Roti Sewa Society',
      type: 'ngo',
      registrationNumber: 'NGO-CH-2024-1206',
      address: { street: 'Sector 17 Plaza', city: 'Chandigarh', state: 'Chandigarh' },
      contactInfo: { email: 'chandigarh@rotisewa.org', phone: '+91-9815014572' },
      location: { type: 'Point', coordinates: [76.7797143, 30.7334421], address: 'Sector 17, Chandigarh' },
      verificationStatus: 'verified',
    },
    {
      name: 'Awadh Annapurna Seva Trust',
      type: 'ngo',
      registrationNumber: 'NGO-UP-2024-1207',
      address: { street: 'Hazratganj Main Market', city: 'Lucknow', state: 'Uttar Pradesh' },
      contactInfo: { email: 'lucknow@awadhannapurna.org', phone: '+91-9839014573' },
      location: { type: 'Point', coordinates: [80.9346001, 26.8381000], address: 'Hazratganj, Lucknow' },
      verificationStatus: 'verified',
    },
    {
      name: 'Bhopal Bhojan Daan Samiti',
      type: 'ngo',
      registrationNumber: 'NGO-MP-2024-1208',
      address: { street: 'M.P. Nagar Zone II', city: 'Bhopal', state: 'Madhya Pradesh' },
      contactInfo: { email: 'bhopal@bhojandaan.org', phone: '+91-9826014574' },
      location: { type: 'Point', coordinates: [77.4019890, 23.2584857], address: 'M.P. Nagar, Bhopal' },
      verificationStatus: 'verified',
    },
    {
      name: 'Vizag Coastal Food Relief',
      type: 'ngo',
      registrationNumber: 'NGO-AP-2024-1209',
      address: { street: 'MVP Colony Sector 3', city: 'Visakhapatnam', state: 'Andhra Pradesh' },
      contactInfo: { email: 'vizag@coastalfoodrelief.org', phone: '+91-9848014575' },
      location: { type: 'Point', coordinates: [83.2921297, 17.6935526], address: 'MVP Colony, Visakhapatnam' },
      verificationStatus: 'verified',
    },
    {
      name: 'Nashik Grape City Meal Bank',
      type: 'ngo',
      registrationNumber: 'NGO-MH-2024-1210',
      address: { street: 'College Road', city: 'Nashik', state: 'Maharashtra' },
      contactInfo: { email: 'nashik@mealbank.org', phone: '+91-9822014576' },
      location: { type: 'Point', coordinates: [73.7902364, 20.0112475], address: 'College Road, Nashik' },
      verificationStatus: 'verified',
    },
    {
      name: 'Patna Anna Daan Foundation',
      type: 'ngo',
      registrationNumber: 'NGO-BR-2024-1211',
      address: { street: 'Boring Road Crossing', city: 'Patna', state: 'Bihar' },
      contactInfo: { email: 'patna@annadaan.org', phone: '+91-9835014577' },
      location: { type: 'Point', coordinates: [85.1235252, 25.6093239], address: 'Boring Road, Patna' },
      verificationStatus: 'verified',
    },
    {
      name: 'Guwahati Brahmaputra Meal Trust',
      type: 'ngo',
      registrationNumber: 'NGO-AS-2024-1212',
      address: { street: 'G.S. Road, Dispur', city: 'Guwahati', state: 'Assam' },
      contactInfo: { email: 'guwahati@brahmaputrameals.org', phone: '+91-9864014578' },
      location: { type: 'Point', coordinates: [91.7539430, 26.1805978], address: 'G.S. Road, Guwahati' },
      verificationStatus: 'verified',
    },
  ]);

  const [donor, ngo, pendingNgo, admin] = await User.create([
    {
      name: 'Rajesh Sharma',
      email: 'donor@foodbridge.test',
      passwordHash,
      role: 'donor',
      phone: '+91-9876543210',
      organization: donorOrg._id,
      verificationStatus: 'verified',
      isEmailVerified: true,
    },
    {
      name: 'Meera Nair',
      email: 'ngo@foodbridge.test',
      passwordHash,
      role: 'ngo',
      phone: '+91-9876501234',
      organization: ngoOrg._id,
      verificationStatus: 'verified',
      isEmailVerified: true,
    },
    {
      name: 'Arjun Verma',
      email: 'pendingngo@foodbridge.test',
      passwordHash,
      role: 'ngo',
      phone: '+91-9876599999',
      organization: pendingNgoOrg._id,
      verificationStatus: 'pending',
      isEmailVerified: true,
    },
    {
      name: 'Platform Admin',
      email: 'admin@foodbridge.test',
      passwordHash,
      role: 'admin',
      phone: '+91-9000000001',
      verificationStatus: 'verified',
      isEmailVerified: true,
    },
  ]);

  const now = new Date();
  const hoursFromNow = (h) => new Date(now.getTime() + h * 60 * 60 * 1000);
  const hoursAgo = (h) => new Date(now.getTime() - h * 60 * 60 * 1000);

  const donations = await Donation.create([
    {
      donor: donor._id,
      title: 'Freshly Prepared Veg Pulao & Dal Tadka (60 Plates)',
      description: 'Hygienically packed surplus catering meal from corporate lunch event. Kept in insulated hot boxes.',
      category: 'cooked-meal',
      quantity: 60,
      unit: 'plate',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(1),
      collectBy: hoursFromNow(8),
      pickupAddress: '42 MG Road, Near Metro Station, Bengaluru 560001',
      location: { type: 'Point', coordinates: [77.6066, 12.9756], address: '42 MG Road, Bengaluru' },
      storageInfo: 'Insulated food-grade steel containers, keep warm',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'Assorted Whole Wheat Bread & Croissants',
      description: 'End-of-day bakery surplus, sealed in individual paper bags.',
      category: 'bakery',
      quantity: 15,
      unit: 'kg',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(2),
      collectBy: hoursFromNow(14),
      pickupAddress: '14 Church Street, Bengaluru 560001',
      location: { type: 'Point', coordinates: [77.6041, 12.9751], address: '14 Church Street, Bengaluru' },
      storageInfo: 'Room temperature, dry storage',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'Wedding Reception Veg Thali Trays (120 Plates)',
      description: 'Untouched banquet trays with paneer sabzi, jeera rice, dal makhani, and gulab jamun.',
      category: 'cooked-meal',
      quantity: 120,
      unit: 'plate',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(1),
      collectBy: hoursFromNow(6),
      pickupAddress: 'Grand Orchid Lawn, Baner Road, Pune 411045',
      location: { type: 'Point', coordinates: [73.7868, 18.5590], address: 'Baner Road, Pune' },
      storageInfo: 'Sealed chafing trays ready for immediate pickup',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'Engineering Hostel Dinner Surplus — Chapati & Sabzi',
      description: 'Fresh surplus meals from college hostel mess, hygienically packed.',
      category: 'cooked-meal',
      quantity: 45,
      unit: 'plate',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(1),
      collectBy: hoursFromNow(7),
      pickupAddress: 'Model Colony Hostel Block C, Shivajinagar, Pune 411016',
      location: { type: 'Point', coordinates: [73.8400, 18.5320], address: 'Shivajinagar, Pune' },
      storageInfo: 'Stainless steel containers, bring empty vessels',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'School Annual Day Snack Boxes (80 Packs)',
      description: 'Sealed juice packs, vegetable sandwiches, and fresh apples from school event.',
      category: 'bakery',
      quantity: 80,
      unit: 'pack',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(2),
      collectBy: hoursFromNow(18),
      pickupAddress: 'St. Xavier Campus, Dadar East, Mumbai 400014',
      location: { type: 'Point', coordinates: [72.8478, 19.0176], address: 'Dadar East, Mumbai' },
      storageInfo: 'Individually boxed, dry and cool',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'Chicken Biryani Family Packs',
      description: 'Unused banquet trays packed into 25 sealed meal boxes.',
      category: 'non-vegetarian',
      quantity: 25,
      unit: 'box',
      foodType: 'non-vegetarian',
      preparedAt: hoursAgo(1),
      collectBy: hoursFromNow(6),
      pickupAddress: '42 MG Road, Service Gate B, Bengaluru 560001',
      location: { type: 'Point', coordinates: [77.6070, 12.9759], address: '42 MG Road, Bengaluru' },
      storageInfo: 'Refrigerated below 5°C',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'Hotel Breakfast Buffet — Idli, Vada & Sambar',
      description: 'Fresh morning buffet surplus from business hotel kitchen.',
      category: 'cooked-meal',
      quantity: 50,
      unit: 'plate',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(2),
      collectBy: hoursFromNow(10),
      pickupAddress: 'CyberHub Hospitality Plaza, Connaught Place, New Delhi 110001',
      location: { type: 'Point', coordinates: [77.2195, 28.6328], address: 'Connaught Place, New Delhi' },
      storageInfo: 'Hot food crates',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'Fresh Milk & Curd Crates from Dairy Co-op',
      description: 'Unopened pasteurized milk pouches and curd cups nearing best-before date.',
      category: 'dairy',
      quantity: 35,
      unit: 'ltr',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(3),
      collectBy: hoursFromNow(16),
      pickupAddress: 'Banjara Hills Road No 3, Hyderabad 500034',
      location: { type: 'Point', coordinates: [78.4483, 17.4239], address: 'Banjara Hills, Hyderabad' },
      storageInfo: 'Chilled insulated crates',
      status: 'AVAILABLE',
    },
    {
      donor: donor._id,
      title: 'Fresh Seasonal Fruits & Tomatoes',
      description: 'Surplus farm produce crates from morning wholesale delivery.',
      category: 'produce',
      quantity: 30,
      unit: 'kg',
      foodType: 'vegetarian',
      preparedAt: hoursAgo(4),
      collectBy: hoursFromNow(24),
      pickupAddress: '88 Residency Road, Bengaluru 560025',
      storageInfo: 'Cool shaded area',
      status: 'COMPLETED',
      reservedBy: ngo._id,
    },
  ]);

  await Reservation.create({
    donation: donations[8]._id,
    requester: ngo._id,
    requestedQuantity: 30,
    status: 'COMPLETED',
    donorResponse: 'accepted',
    pickupConfirmedAt: hoursAgo(2),
    completedAt: hoursAgo(1),
    notes: 'Picked up by Asha Community Food Bank van.',
  });

  await Report.create({
    reporter: ngo._id,
    reportedType: 'donation',
    reportedId: donations[5]._id,
    reason: 'incorrect-info',
    description: 'Sample report for admin moderation queue demonstration.',
    status: 'PENDING',
  });

  console.log('Seed completed successfully! (25 verified NGOs across 20 Indian cities, 8 available donations)');
  console.log('Demo Accounts (password for all: Password@123):');
  console.log('  Donor:       donor@foodbridge.test');
  console.log('  Partner NGO: ngo@foodbridge.test');
  console.log('  Pending NGO: pendingngo@foodbridge.test');
  console.log('  Admin:       admin@foodbridge.test');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
