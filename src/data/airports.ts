export interface Airport {
  /** IATA location code, e.g. MAA */
  iata: string;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
}

export const AIRPORTS: Airport[] = [
  // ── India ──────────────────────────────────────────────────────────────────
  { iata: 'MAA', name: 'Chennai International Airport', city: 'Chennai', country: 'India', countryCode: 'IN', lat: 12.9941, lon: 80.1709 },
  { iata: 'BOM', name: 'Chhatrapati Shivaji Maharaj International Airport', city: 'Mumbai', country: 'India', countryCode: 'IN', lat: 19.0896, lon: 72.8656 },
  { iata: 'DEL', name: 'Indira Gandhi International Airport', city: 'New Delhi', country: 'India', countryCode: 'IN', lat: 28.5562, lon: 77.1 },
  { iata: 'BLR', name: 'Kempegowda International Airport', city: 'Bengaluru', country: 'India', countryCode: 'IN', lat: 13.1986, lon: 77.7066 },
  { iata: 'HYD', name: 'Rajiv Gandhi International Airport', city: 'Hyderabad', country: 'India', countryCode: 'IN', lat: 17.2403, lon: 78.4294 },
  { iata: 'CCU', name: 'Netaji Subhas Chandra Bose International Airport', city: 'Kolkata', country: 'India', countryCode: 'IN', lat: 22.6547, lon: 88.4467 },
  { iata: 'COK', name: 'Cochin International Airport', city: 'Kochi', country: 'India', countryCode: 'IN', lat: 10.152, lon: 76.4019 },
  { iata: 'GOI', name: 'Goa International Airport (Dabolim)', city: 'Goa', country: 'India', countryCode: 'IN', lat: 15.3808, lon: 73.8314 },
  { iata: 'PNQ', name: 'Pune Airport', city: 'Pune', country: 'India', countryCode: 'IN', lat: 18.5821, lon: 73.9197 },
  { iata: 'AMD', name: 'Sardar Vallabhbhai Patel International Airport', city: 'Ahmedabad', country: 'India', countryCode: 'IN', lat: 23.0713, lon: 72.6347 },
  { iata: 'TRV', name: 'Trivandrum International Airport', city: 'Thiruvananthapuram', country: 'India', countryCode: 'IN', lat: 8.4821, lon: 76.92 },
  { iata: 'JAI', name: 'Jaipur International Airport', city: 'Jaipur', country: 'India', countryCode: 'IN', lat: 26.8242, lon: 75.8122 },
  { iata: 'LKO', name: 'Chaudhary Charan Singh International Airport', city: 'Lucknow', country: 'India', countryCode: 'IN', lat: 26.7606, lon: 80.8893 },
  { iata: 'IXC', name: 'Shaheed Bhagat Singh International Airport', city: 'Chandigarh', country: 'India', countryCode: 'IN', lat: 30.6735, lon: 76.7885 },
  { iata: 'ATQ', name: 'Sri Guru Ram Dass Jee International Airport', city: 'Amritsar', country: 'India', countryCode: 'IN', lat: 31.7096, lon: 74.7973 },
  { iata: 'SXR', name: 'Sheikh ul-Alam International Airport', city: 'Srinagar', country: 'India', countryCode: 'IN', lat: 33.9871, lon: 74.7742 },
  { iata: 'VNS', name: 'Lal Bahadur Shastri International Airport', city: 'Varanasi', country: 'India', countryCode: 'IN', lat: 25.4524, lon: 82.8593 },
  { iata: 'UDR', name: 'Maharana Pratap Airport', city: 'Udaipur', country: 'India', countryCode: 'IN', lat: 24.6177, lon: 73.8961 },
  { iata: 'CJB', name: 'Coimbatore International Airport', city: 'Coimbatore', country: 'India', countryCode: 'IN', lat: 11.03, lon: 77.0435 },
  { iata: 'IXM', name: 'Madurai International Airport', city: 'Madurai', country: 'India', countryCode: 'IN', lat: 9.8345, lon: 78.0934 },
  { iata: 'NAG', name: 'Dr. Babasaheb Ambedkar International Airport', city: 'Nagpur', country: 'India', countryCode: 'IN', lat: 21.0922, lon: 79.0533 },
  { iata: 'PAT', name: 'Jay Prakash Narayan International Airport', city: 'Patna', country: 'India', countryCode: 'IN', lat: 25.5913, lon: 85.088 },
  { iata: 'GAU', name: 'Lokpriya Gopinath Bordoloi International Airport', city: 'Guwahati', country: 'India', countryCode: 'IN', lat: 26.1061, lon: 91.5859 },
  { iata: 'BBI', name: 'Biju Patnaik International Airport', city: 'Bhubaneswar', country: 'India', countryCode: 'IN', lat: 20.2444, lon: 85.8178 },
  { iata: 'VTZ', name: 'Visakhapatnam International Airport', city: 'Visakhapatnam', country: 'India', countryCode: 'IN', lat: 17.7212, lon: 83.2245 },
  { iata: 'IDR', name: 'Devi Ahilya Bai Holkar Airport', city: 'Indore', country: 'India', countryCode: 'IN', lat: 22.7238, lon: 75.8011 },
  { iata: 'IXL', name: 'Kushok Bakula Rimpochee Airport', city: 'Leh', country: 'India', countryCode: 'IN', lat: 34.1359, lon: 77.5465 },
  { iata: 'IXZ', name: 'Veer Savarkar International Airport', city: 'Port Blair', country: 'India', countryCode: 'IN', lat: 11.6412, lon: 92.7297 },

  // ── Middle East ────────────────────────────────────────────────────────────
  { iata: 'DXB', name: 'Dubai International Airport', city: 'Dubai', country: 'United Arab Emirates', countryCode: 'AE', lat: 25.2532, lon: 55.3657 },
  { iata: 'DWC', name: 'Al Maktoum International Airport', city: 'Dubai', country: 'United Arab Emirates', countryCode: 'AE', lat: 24.8964, lon: 55.1614 },
  { iata: 'AUH', name: 'Zayed International Airport', city: 'Abu Dhabi', country: 'United Arab Emirates', countryCode: 'AE', lat: 24.433, lon: 54.6511 },
  { iata: 'SHJ', name: 'Sharjah International Airport', city: 'Sharjah', country: 'United Arab Emirates', countryCode: 'AE', lat: 25.3286, lon: 55.5172 },
  { iata: 'DOH', name: 'Hamad International Airport', city: 'Doha', country: 'Qatar', countryCode: 'QA', lat: 25.2731, lon: 51.6081 },
  { iata: 'RUH', name: 'King Khalid International Airport', city: 'Riyadh', country: 'Saudi Arabia', countryCode: 'SA', lat: 24.9576, lon: 46.6988 },
  { iata: 'JED', name: 'King Abdulaziz International Airport', city: 'Jeddah', country: 'Saudi Arabia', countryCode: 'SA', lat: 21.6796, lon: 39.1565 },
  { iata: 'DMM', name: 'King Fahd International Airport', city: 'Dammam', country: 'Saudi Arabia', countryCode: 'SA', lat: 26.4712, lon: 49.7979 },
  { iata: 'KWI', name: 'Kuwait International Airport', city: 'Kuwait City', country: 'Kuwait', countryCode: 'KW', lat: 29.2266, lon: 47.9689 },
  { iata: 'BAH', name: 'Bahrain International Airport', city: 'Manama', country: 'Bahrain', countryCode: 'BH', lat: 26.2708, lon: 50.6336 },
  { iata: 'MCT', name: 'Muscat International Airport', city: 'Muscat', country: 'Oman', countryCode: 'OM', lat: 23.5933, lon: 58.2844 },
  { iata: 'TLV', name: 'Ben Gurion Airport', city: 'Tel Aviv', country: 'Israel', countryCode: 'IL', lat: 32.0055, lon: 34.8854 },
  { iata: 'AMM', name: 'Queen Alia International Airport', city: 'Amman', country: 'Jordan', countryCode: 'JO', lat: 31.7226, lon: 35.9932 },
  { iata: 'BGW', name: 'Baghdad International Airport', city: 'Baghdad', country: 'Iraq', countryCode: 'IQ', lat: 33.2625, lon: 44.2346 },
  { iata: 'IKA', name: 'Imam Khomeini International Airport', city: 'Tehran', country: 'Iran', countryCode: 'IR', lat: 35.4161, lon: 51.1522 },

  // ── Europe ─────────────────────────────────────────────────────────────────
  { iata: 'LHR', name: 'Heathrow Airport', city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.47, lon: -0.4543 },
  { iata: 'LGW', name: 'Gatwick Airport', city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.1537, lon: -0.1821 },
  { iata: 'STN', name: 'Stansted Airport', city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.885, lon: 0.235 },
  { iata: 'LTN', name: 'Luton Airport', city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.8747, lon: -0.3683 },
  { iata: 'LCY', name: 'London City Airport', city: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.5053, lon: 0.0553 },
  { iata: 'MAN', name: 'Manchester Airport', city: 'Manchester', country: 'United Kingdom', countryCode: 'GB', lat: 53.3537, lon: -2.275 },
  { iata: 'EDI', name: 'Edinburgh Airport', city: 'Edinburgh', country: 'United Kingdom', countryCode: 'GB', lat: 55.95, lon: -3.3725 },
  { iata: 'DUB', name: 'Dublin Airport', city: 'Dublin', country: 'Ireland', countryCode: 'IE', lat: 53.4213, lon: -6.2701 },
  { iata: 'CDG', name: 'Charles de Gaulle Airport', city: 'Paris', country: 'France', countryCode: 'FR', lat: 49.0097, lon: 2.5479 },
  { iata: 'ORY', name: 'Orly Airport', city: 'Paris', country: 'France', countryCode: 'FR', lat: 48.7262, lon: 2.3652 },
  { iata: 'AMS', name: 'Amsterdam Airport Schiphol', city: 'Amsterdam', country: 'Netherlands', countryCode: 'NL', lat: 52.3105, lon: 4.7683 },
  { iata: 'FRA', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Germany', countryCode: 'DE', lat: 50.0379, lon: 8.5622 },
  { iata: 'MUC', name: 'Munich Airport', city: 'Munich', country: 'Germany', countryCode: 'DE', lat: 48.3537, lon: 11.775 },
  { iata: 'BER', name: 'Berlin Brandenburg Airport', city: 'Berlin', country: 'Germany', countryCode: 'DE', lat: 52.3667, lon: 13.5033 },
  { iata: 'ZRH', name: 'Zurich Airport', city: 'Zurich', country: 'Switzerland', countryCode: 'CH', lat: 47.4647, lon: 8.5492 },
  { iata: 'GVA', name: 'Geneva Airport', city: 'Geneva', country: 'Switzerland', countryCode: 'CH', lat: 46.2381, lon: 6.1089 },
  { iata: 'VIE', name: 'Vienna International Airport', city: 'Vienna', country: 'Austria', countryCode: 'AT', lat: 48.1103, lon: 16.5697 },
  { iata: 'BRU', name: 'Brussels Airport', city: 'Brussels', country: 'Belgium', countryCode: 'BE', lat: 50.901, lon: 4.4844 },
  { iata: 'MAD', name: 'Adolfo Suarez Madrid-Barajas Airport', city: 'Madrid', country: 'Spain', countryCode: 'ES', lat: 40.4983, lon: -3.5676 },
  { iata: 'BCN', name: 'Josep Tarradellas Barcelona-El Prat Airport', city: 'Barcelona', country: 'Spain', countryCode: 'ES', lat: 41.2974, lon: 2.0833 },
  { iata: 'LIS', name: 'Humberto Delgado Airport', city: 'Lisbon', country: 'Portugal', countryCode: 'PT', lat: 38.7756, lon: -9.1354 },
  { iata: 'FCO', name: 'Leonardo da Vinci-Fiumicino Airport', city: 'Rome', country: 'Italy', countryCode: 'IT', lat: 41.8003, lon: 12.2389 },
  { iata: 'MXP', name: 'Milan Malpensa Airport', city: 'Milan', country: 'Italy', countryCode: 'IT', lat: 45.6306, lon: 8.7281 },
  { iata: 'CPH', name: 'Copenhagen Airport', city: 'Copenhagen', country: 'Denmark', countryCode: 'DK', lat: 55.618, lon: 12.6508 },
  { iata: 'ARN', name: 'Stockholm Arlanda Airport', city: 'Stockholm', country: 'Sweden', countryCode: 'SE', lat: 59.6519, lon: 17.9186 },
  { iata: 'OSL', name: 'Oslo Airport, Gardermoen', city: 'Oslo', country: 'Norway', countryCode: 'NO', lat: 60.1939, lon: 11.1004 },
  { iata: 'HEL', name: 'Helsinki-Vantaa Airport', city: 'Helsinki', country: 'Finland', countryCode: 'FI', lat: 60.3172, lon: 24.9633 },
  { iata: 'ATH', name: 'Athens International Airport', city: 'Athens', country: 'Greece', countryCode: 'GR', lat: 37.9364, lon: 23.9445 },
  { iata: 'IST', name: 'Istanbul Airport', city: 'Istanbul', country: 'Turkiye', countryCode: 'TR', lat: 41.2753, lon: 28.7519 },
  { iata: 'SAW', name: 'Sabiha Gokcen International Airport', city: 'Istanbul', country: 'Turkiye', countryCode: 'TR', lat: 40.8986, lon: 29.3092 },
  { iata: 'SVO', name: 'Sheremetyevo International Airport', city: 'Moscow', country: 'Russia', countryCode: 'RU', lat: 55.9726, lon: 37.4146 },
  { iata: 'DME', name: 'Domodedovo International Airport', city: 'Moscow', country: 'Russia', countryCode: 'RU', lat: 55.4088, lon: 37.9063 },
  { iata: 'WAW', name: 'Warsaw Chopin Airport', city: 'Warsaw', country: 'Poland', countryCode: 'PL', lat: 52.1657, lon: 20.9671 },
  { iata: 'PRG', name: 'Vaclav Havel Airport Prague', city: 'Prague', country: 'Czechia', countryCode: 'CZ', lat: 50.1008, lon: 14.26 },
  { iata: 'BUD', name: 'Budapest Ferenc Liszt International Airport', city: 'Budapest', country: 'Hungary', countryCode: 'HU', lat: 47.4369, lon: 19.2556 },
  { iata: 'KEF', name: 'Keflavik International Airport', city: 'Reykjavik', country: 'Iceland', countryCode: 'IS', lat: 63.985, lon: -22.6056 },

  // ── North America ──────────────────────────────────────────────────────────
  { iata: 'JFK', name: 'John F. Kennedy International Airport', city: 'New York', country: 'United States', countryCode: 'US', lat: 40.6413, lon: -73.7781 },
  { iata: 'EWR', name: 'Newark Liberty International Airport', city: 'New York', country: 'United States', countryCode: 'US', lat: 40.6895, lon: -74.1745 },
  { iata: 'LGA', name: 'LaGuardia Airport', city: 'New York', country: 'United States', countryCode: 'US', lat: 40.7769, lon: -73.874 },
  { iata: 'BOS', name: 'Boston Logan International Airport', city: 'Boston', country: 'United States', countryCode: 'US', lat: 42.3656, lon: -71.0096 },
  { iata: 'IAD', name: 'Washington Dulles International Airport', city: 'Washington', country: 'United States', countryCode: 'US', lat: 38.9531, lon: -77.4565 },
  { iata: 'DCA', name: 'Ronald Reagan Washington National Airport', city: 'Washington', country: 'United States', countryCode: 'US', lat: 38.8512, lon: -77.0402 },
  { iata: 'ORD', name: "O'Hare International Airport", city: 'Chicago', country: 'United States', countryCode: 'US', lat: 41.9742, lon: -87.9073 },
  { iata: 'ATL', name: 'Hartsfield-Jackson Atlanta International Airport', city: 'Atlanta', country: 'United States', countryCode: 'US', lat: 33.6407, lon: -84.4277 },
  { iata: 'MIA', name: 'Miami International Airport', city: 'Miami', country: 'United States', countryCode: 'US', lat: 25.7959, lon: -80.287 },
  { iata: 'MCO', name: 'Orlando International Airport', city: 'Orlando', country: 'United States', countryCode: 'US', lat: 28.4312, lon: -81.3081 },
  { iata: 'DFW', name: 'Dallas/Fort Worth International Airport', city: 'Dallas', country: 'United States', countryCode: 'US', lat: 32.8998, lon: -97.0403 },
  { iata: 'IAH', name: 'George Bush Intercontinental Airport', city: 'Houston', country: 'United States', countryCode: 'US', lat: 29.9902, lon: -95.3368 },
  { iata: 'LAX', name: 'Los Angeles International Airport', city: 'Los Angeles', country: 'United States', countryCode: 'US', lat: 33.9416, lon: -118.4085 },
  { iata: 'SFO', name: 'San Francisco International Airport', city: 'San Francisco', country: 'United States', countryCode: 'US', lat: 37.6213, lon: -122.379 },
  { iata: 'SEA', name: 'Seattle-Tacoma International Airport', city: 'Seattle', country: 'United States', countryCode: 'US', lat: 47.4502, lon: -122.3088 },
  { iata: 'DEN', name: 'Denver International Airport', city: 'Denver', country: 'United States', countryCode: 'US', lat: 39.8561, lon: -104.6737 },
  { iata: 'LAS', name: 'Harry Reid International Airport', city: 'Las Vegas', country: 'United States', countryCode: 'US', lat: 36.084, lon: -115.1537 },
  { iata: 'PHX', name: 'Phoenix Sky Harbor International Airport', city: 'Phoenix', country: 'United States', countryCode: 'US', lat: 33.4342, lon: -112.0116 },
  { iata: 'YYZ', name: 'Toronto Pearson International Airport', city: 'Toronto', country: 'Canada', countryCode: 'CA', lat: 43.6777, lon: -79.6248 },
  { iata: 'YVR', name: 'Vancouver International Airport', city: 'Vancouver', country: 'Canada', countryCode: 'CA', lat: 49.1967, lon: -123.1815 },
  { iata: 'YUL', name: 'Montreal-Trudeau International Airport', city: 'Montreal', country: 'Canada', countryCode: 'CA', lat: 45.4706, lon: -73.7408 },
  { iata: 'MEX', name: 'Mexico City International Airport', city: 'Mexico City', country: 'Mexico', countryCode: 'MX', lat: 19.4361, lon: -99.0719 },
  { iata: 'CUN', name: 'Cancun International Airport', city: 'Cancun', country: 'Mexico', countryCode: 'MX', lat: 21.0365, lon: -86.8771 },

  // ── South America ──────────────────────────────────────────────────────────
  { iata: 'GRU', name: 'Sao Paulo/Guarulhos International Airport', city: 'Sao Paulo', country: 'Brazil', countryCode: 'BR', lat: -23.4356, lon: -46.4731 },
  { iata: 'GIG', name: 'Rio de Janeiro/Galeao International Airport', city: 'Rio de Janeiro', country: 'Brazil', countryCode: 'BR', lat: -22.809, lon: -43.2506 },
  { iata: 'EZE', name: 'Ministro Pistarini International Airport', city: 'Buenos Aires', country: 'Argentina', countryCode: 'AR', lat: -34.8222, lon: -58.5358 },
  { iata: 'SCL', name: 'Arturo Merino Benitez International Airport', city: 'Santiago', country: 'Chile', countryCode: 'CL', lat: -33.393, lon: -70.7858 },
  { iata: 'BOG', name: 'El Dorado International Airport', city: 'Bogota', country: 'Colombia', countryCode: 'CO', lat: 4.7016, lon: -74.1469 },
  { iata: 'LIM', name: 'Jorge Chavez International Airport', city: 'Lima', country: 'Peru', countryCode: 'PE', lat: -12.0219, lon: -77.1143 },
  { iata: 'PTY', name: 'Tocumen International Airport', city: 'Panama City', country: 'Panama', countryCode: 'PA', lat: 9.0714, lon: -79.3835 },

  // ── Africa ─────────────────────────────────────────────────────────────────
  { iata: 'CAI', name: 'Cairo International Airport', city: 'Cairo', country: 'Egypt', countryCode: 'EG', lat: 30.1219, lon: 31.4056 },
  { iata: 'JNB', name: 'O.R. Tambo International Airport', city: 'Johannesburg', country: 'South Africa', countryCode: 'ZA', lat: -26.1367, lon: 28.2411 },
  { iata: 'CPT', name: 'Cape Town International Airport', city: 'Cape Town', country: 'South Africa', countryCode: 'ZA', lat: -33.9715, lon: 18.6021 },
  { iata: 'NBO', name: 'Jomo Kenyatta International Airport', city: 'Nairobi', country: 'Kenya', countryCode: 'KE', lat: -1.3192, lon: 36.9278 },
  { iata: 'ADD', name: 'Addis Ababa Bole International Airport', city: 'Addis Ababa', country: 'Ethiopia', countryCode: 'ET', lat: 8.9779, lon: 38.7993 },
  { iata: 'LOS', name: 'Murtala Muhammed International Airport', city: 'Lagos', country: 'Nigeria', countryCode: 'NG', lat: 6.5774, lon: 3.3212 },
  { iata: 'CMN', name: 'Mohammed V International Airport', city: 'Casablanca', country: 'Morocco', countryCode: 'MA', lat: 33.3675, lon: -7.5898 },
  { iata: 'MRU', name: 'Sir Seewoosagur Ramgoolam International Airport', city: 'Mauritius', country: 'Mauritius', countryCode: 'MU', lat: -20.4302, lon: 57.6836 },
  { iata: 'SEZ', name: 'Seychelles International Airport', city: 'Mahe', country: 'Seychelles', countryCode: 'SC', lat: -4.6743, lon: 55.5218 },
  { iata: 'DAR', name: 'Julius Nyerere International Airport', city: 'Dar es Salaam', country: 'Tanzania', countryCode: 'TZ', lat: -6.8781, lon: 39.2026 },

  // ── East & Southeast Asia ──────────────────────────────────────────────────
  { iata: 'SIN', name: 'Singapore Changi Airport', city: 'Singapore', country: 'Singapore', countryCode: 'SG', lat: 1.3644, lon: 103.9915 },
  { iata: 'KUL', name: 'Kuala Lumpur International Airport', city: 'Kuala Lumpur', country: 'Malaysia', countryCode: 'MY', lat: 2.7456, lon: 101.7072 },
  { iata: 'BKK', name: 'Suvarnabhumi Airport', city: 'Bangkok', country: 'Thailand', countryCode: 'TH', lat: 13.69, lon: 100.7501 },
  { iata: 'DMK', name: 'Don Mueang International Airport', city: 'Bangkok', country: 'Thailand', countryCode: 'TH', lat: 13.9126, lon: 100.6068 },
  { iata: 'HKT', name: 'Phuket International Airport', city: 'Phuket', country: 'Thailand', countryCode: 'TH', lat: 8.1132, lon: 98.3169 },
  { iata: 'HKG', name: 'Hong Kong International Airport', city: 'Hong Kong', country: 'Hong Kong', countryCode: 'HK', lat: 22.308, lon: 113.9185 },
  { iata: 'TPE', name: 'Taiwan Taoyuan International Airport', city: 'Taipei', country: 'Taiwan', countryCode: 'TW', lat: 25.0777, lon: 121.2328 },
  { iata: 'NRT', name: 'Narita International Airport', city: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.772, lon: 140.3929 },
  { iata: 'HND', name: 'Haneda Airport', city: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.5494, lon: 139.7798 },
  { iata: 'KIX', name: 'Kansai International Airport', city: 'Osaka', country: 'Japan', countryCode: 'JP', lat: 34.4273, lon: 135.244 },
  { iata: 'ICN', name: 'Incheon International Airport', city: 'Seoul', country: 'South Korea', countryCode: 'KR', lat: 37.4602, lon: 126.4407 },
  { iata: 'PVG', name: 'Shanghai Pudong International Airport', city: 'Shanghai', country: 'China', countryCode: 'CN', lat: 31.1443, lon: 121.8083 },
  { iata: 'PEK', name: 'Beijing Capital International Airport', city: 'Beijing', country: 'China', countryCode: 'CN', lat: 40.0799, lon: 116.6031 },
  { iata: 'CAN', name: 'Guangzhou Baiyun International Airport', city: 'Guangzhou', country: 'China', countryCode: 'CN', lat: 23.3924, lon: 113.2988 },
  { iata: 'SZX', name: "Shenzhen Bao'an International Airport", city: 'Shenzhen', country: 'China', countryCode: 'CN', lat: 22.6393, lon: 113.8107 },
  { iata: 'MNL', name: 'Ninoy Aquino International Airport', city: 'Manila', country: 'Philippines', countryCode: 'PH', lat: 14.5086, lon: 121.0198 },
  { iata: 'CGK', name: 'Soekarno-Hatta International Airport', city: 'Jakarta', country: 'Indonesia', countryCode: 'ID', lat: -6.1256, lon: 106.6559 },
  { iata: 'DPS', name: 'Ngurah Rai International Airport', city: 'Denpasar', country: 'Indonesia', countryCode: 'ID', lat: -8.7482, lon: 115.1672 },
  { iata: 'SGN', name: 'Tan Son Nhat International Airport', city: 'Ho Chi Minh City', country: 'Vietnam', countryCode: 'VN', lat: 10.8188, lon: 106.652 },
  { iata: 'HAN', name: 'Noi Bai International Airport', city: 'Hanoi', country: 'Vietnam', countryCode: 'VN', lat: 21.2212, lon: 105.8072 },
  { iata: 'RGN', name: 'Yangon International Airport', city: 'Yangon', country: 'Myanmar', countryCode: 'MM', lat: 16.9073, lon: 96.1332 },
  { iata: 'CMB', name: 'Bandaranaike International Airport', city: 'Colombo', country: 'Sri Lanka', countryCode: 'LK', lat: 7.1808, lon: 79.8841 },
  { iata: 'MLE', name: 'Velana International Airport', city: 'Male', country: 'Maldives', countryCode: 'MV', lat: 4.1918, lon: 73.5291 },
  { iata: 'KTM', name: 'Tribhuvan International Airport', city: 'Kathmandu', country: 'Nepal', countryCode: 'NP', lat: 27.6966, lon: 85.3591 },
  { iata: 'DAC', name: 'Hazrat Shahjalal International Airport', city: 'Dhaka', country: 'Bangladesh', countryCode: 'BD', lat: 23.8433, lon: 90.3978 },
  { iata: 'ISB', name: 'Islamabad International Airport', city: 'Islamabad', country: 'Pakistan', countryCode: 'PK', lat: 33.5607, lon: 72.8516 },
  { iata: 'KHI', name: 'Jinnah International Airport', city: 'Karachi', country: 'Pakistan', countryCode: 'PK', lat: 24.9065, lon: 67.1608 },
  { iata: 'LHE', name: 'Allama Iqbal International Airport', city: 'Lahore', country: 'Pakistan', countryCode: 'PK', lat: 31.5216, lon: 74.4036 },

  // ── Oceania ────────────────────────────────────────────────────────────────
  { iata: 'SYD', name: 'Sydney Kingsford Smith Airport', city: 'Sydney', country: 'Australia', countryCode: 'AU', lat: -33.9399, lon: 151.1753 },
  { iata: 'MEL', name: 'Melbourne Airport', city: 'Melbourne', country: 'Australia', countryCode: 'AU', lat: -37.669, lon: 144.841 },
  { iata: 'BNE', name: 'Brisbane Airport', city: 'Brisbane', country: 'Australia', countryCode: 'AU', lat: -27.3842, lon: 153.1175 },
  { iata: 'PER', name: 'Perth Airport', city: 'Perth', country: 'Australia', countryCode: 'AU', lat: -31.9403, lon: 115.9669 },
  { iata: 'AKL', name: 'Auckland Airport', city: 'Auckland', country: 'New Zealand', countryCode: 'NZ', lat: -37.0082, lon: 174.785 },
  { iata: 'NAN', name: 'Nadi International Airport', city: 'Nadi', country: 'Fiji', countryCode: 'FJ', lat: -17.7554, lon: 177.4434 },
];

const AIRPORT_INDEX = new Map(AIRPORTS.map((airport) => [airport.iata, airport]));

export function getAirport(iata: string): Airport | undefined {
  return AIRPORT_INDEX.get(iata.trim().toUpperCase());
}

export function requireAirport(iata: string): Airport {
  const airport = getAirport(iata);
  if (!airport) throw new Error(`Unknown airport code: ${iata}`);
  return airport;
}

/** Great-circle distance between two coordinates in kilometres. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestAirport(lat: number, lon: number, maxKm = Infinity): { airport: Airport; distanceKm: number } | undefined {
  let best: { airport: Airport; distanceKm: number } | undefined;
  for (const airport of AIRPORTS) {
    const distanceKm = haversineKm(lat, lon, airport.lat, airport.lon);
    if (!best || distanceKm < best.distanceKm) best = { airport, distanceKm };
  }
  return best && best.distanceKm <= maxKm ? best : undefined;
}
