/** All 36 Indian States & Union Territories with landmark monument artwork metadata. */

export const REGIONS = [
  { value: 'Amaravati, Andhra Pradesh', city: 'Amaravati', state: 'Andhra Pradesh', landmark: 'Amaravati Stupa', art: 'stupa', bounds: [16.2, 16.9, 80.1, 80.8], accent: '#df6d22', areas: ['Amaravati', 'Vijayawada'] },
  { value: 'Itanagar, Arunachal Pradesh', city: 'Itanagar', state: 'Arunachal Pradesh', landmark: 'Ita Fort', art: 'fort', bounds: [26.8, 27.5, 93.3, 94.0], accent: '#a6aa79', areas: ['Itanagar', 'Naharlagun'] },
  { value: 'Guwahati, Assam', city: 'Guwahati', state: 'Assam', landmark: 'Kamakhya Temple', art: 'temple', bounds: [25.8, 26.5, 91.4, 92.1], accent: '#78a6a0', areas: ['Guwahati', 'Dispur'] },
  { value: 'Patna, Bihar', city: 'Patna', state: 'Bihar', landmark: 'Golghar', art: 'dome', bounds: [25.3, 26.0, 84.8, 85.5], accent: '#b18d68', areas: ['Patna', 'Bankipore'] },
  { value: 'Raipur, Chhattisgarh', city: 'Raipur', state: 'Chhattisgarh', landmark: 'Bastar Palace', art: 'palace', bounds: [20.9, 21.6, 81.3, 82.0], accent: '#9b9c68', areas: ['Raipur', 'Naya Raipur'] },
  { value: 'Panaji, Goa', city: 'Panaji', state: 'Goa', landmark: 'Basilica of Bom Jesus', art: 'church', bounds: [15.2, 15.9, 73.5, 74.2], accent: '#70a8a0', areas: ['Panaji', 'Old Goa'] },
  { value: 'Ahmedabad, Gujarat', city: 'Ahmedabad', state: 'Gujarat', landmark: 'Adalaj Stepwell', art: 'stepwell', bounds: [22.7, 23.4, 72.2, 72.9], accent: '#c59a5e', areas: ['Ahmedabad', 'Gandhinagar'] },
  { value: 'Gurugram, Haryana', city: 'Gurugram', state: 'Haryana', landmark: 'Sultanpur Gate', art: 'gateway', bounds: [28.2, 28.7, 76.7, 77.3], accent: '#8eaa76', areas: ['Gurugram', 'Faridabad'] },
  { value: 'Shimla, Himachal Pradesh', city: 'Shimla', state: 'Himachal Pradesh', landmark: 'Viceregal Lodge', art: 'colonial', bounds: [30.8, 31.4, 76.9, 77.5], accent: '#7998a4', areas: ['Shimla', 'The Ridge'] },
  { value: 'Ranchi, Jharkhand', city: 'Ranchi', state: 'Jharkhand', landmark: 'Jagannath Temple', art: 'temple', bounds: [23.0, 23.7, 85.0, 85.7], accent: '#9b9b70', areas: ['Ranchi', 'Hatia'] },
  { value: 'Mysuru, Karnataka', city: 'Mysuru', state: 'Karnataka', landmark: 'Mysore Palace', art: 'palace', bounds: [12.0, 12.7, 76.3, 77.0], accent: '#c39a61', areas: ['Mysuru', 'Chamundi Hill'] },
  { value: 'Thiruvananthapuram, Kerala', city: 'Thiruvananthapuram', state: 'Kerala', landmark: 'Padmanabhaswamy Temple', art: 'temple', bounds: [8.2, 8.9, 76.6, 77.3], accent: '#63a194', areas: ['Thiruvananthapuram', 'Kovalam'] },
  { value: 'Bhopal, Madhya Pradesh', city: 'Bhopal', state: 'Madhya Pradesh', landmark: 'Sanchi Stupa', art: 'stupa', bounds: [22.9, 23.6, 77.0, 77.8], accent: '#a6a26b', areas: ['Bhopal', 'Sanchi'] },
  { value: 'Mumbai, Maharashtra', city: 'Mumbai', state: 'Maharashtra', landmark: 'Gateway of India & CSMT', art: 'mumbai', bounds: [18.7, 19.5, 72.6, 73.2], accent: '#d1a063', areas: ['Colaba', 'Fort', 'Churchgate'] },
  { value: 'Imphal, Manipur', city: 'Imphal', state: 'Manipur', landmark: 'Kangla Fort', art: 'fort', bounds: [24.5, 25.2, 93.6, 94.3], accent: '#82a58b', areas: ['Imphal', 'Kangla'] },
  { value: 'Shillong, Meghalaya', city: 'Shillong', state: 'Meghalaya', landmark: 'Shillong Cathedral', art: 'church', bounds: [25.2, 25.9, 91.5, 92.2], accent: '#719d9b', areas: ['Shillong', 'Laitumkhrah'] },
  { value: 'Aizawl, Mizoram', city: 'Aizawl', state: 'Mizoram', landmark: "Solomon's Temple", art: 'temple', bounds: [23.4, 24.1, 92.4, 93.1], accent: '#9b9b78', areas: ['Aizawl', 'Durtlang'] },
  { value: 'Kohima, Nagaland', city: 'Kohima', state: 'Nagaland', landmark: 'Kohima War Cemetery', art: 'monument', bounds: [25.3, 26.0, 93.8, 94.5], accent: '#a08e71', areas: ['Kohima', 'Kisama'] },
  { value: 'Konark, Odisha', city: 'Konark', state: 'Odisha', landmark: 'Konark Sun Temple', art: 'sun', bounds: [19.5, 20.2, 85.7, 86.4], accent: '#c28d58', areas: ['Konark', 'Puri'] },
  { value: 'Amritsar, Punjab', city: 'Amritsar', state: 'Punjab', landmark: 'Golden Temple', art: 'domed', bounds: [31.3, 32.0, 74.5, 75.2], accent: '#c7a263', areas: ['Amritsar', 'Hall Bazaar'] },
  { value: 'Jaipur, Rajasthan', city: 'Jaipur', state: 'Rajasthan', landmark: 'Hawa Mahal', art: 'hawa', bounds: [26.6, 27.3, 75.4, 76.1], accent: '#c68466', areas: ['Jaipur', 'Pink City'] },
  { value: 'Gangtok, Sikkim', city: 'Gangtok', state: 'Sikkim', landmark: 'Rumtek Monastery', art: 'monastery', bounds: [27.0, 27.7, 88.3, 89.0], accent: '#7ca18b', areas: ['Gangtok', 'Rumtek'] },
  { value: 'Chennai, Tamil Nadu', city: 'Chennai', state: 'Tamil Nadu', landmark: 'Kapaleeshwarar Temple', art: 'temple', bounds: [12.7, 13.4, 79.9, 80.6], accent: '#df6d22', areas: ['T. Nagar', 'Mylapore', 'Adyar'] },
  { value: 'Hyderabad, Telangana', city: 'Hyderabad', state: 'Telangana', landmark: 'Charminar', art: 'minaret', bounds: [17.0, 17.7, 78.1, 78.8], accent: '#c39d64', areas: ['Charminar', 'Hussain Sagar'] },
  { value: 'Agartala, Tripura', city: 'Agartala', state: 'Tripura', landmark: 'Ujjayanta Palace', art: 'palace', bounds: [23.5, 24.2, 91.0, 91.7], accent: '#ac966d', areas: ['Agartala', 'Ujjayanta Palace'] },
  { value: 'Agra, Uttar Pradesh', city: 'Agra', state: 'Uttar Pradesh', landmark: 'Taj Mahal', art: 'mausoleum', bounds: [26.8, 27.5, 77.6, 78.3], accent: '#bba887', areas: ['Agra', 'Taj Ganj'] },
  { value: 'Dehradun, Uttarakhand', city: 'Dehradun', state: 'Uttarakhand', landmark: 'Forest Research Institute', art: 'colonial', bounds: [30.0, 30.7, 77.7, 78.4], accent: '#799b86', areas: ['Dehradun', 'Mussoorie'] },
  { value: 'Kolkata, West Bengal', city: 'Kolkata', state: 'West Bengal', landmark: 'Victoria Memorial', art: 'memorial', bounds: [22.2, 22.9, 88.0, 88.7], accent: '#c7aa7a', areas: ['Maidan', 'North Kolkata'] },
  { value: 'Port Blair, Andaman and Nicobar Islands', city: 'Port Blair', state: 'Andaman and Nicobar Islands', landmark: 'Cellular Jail', art: 'fort', bounds: [11.3, 12.0, 92.4, 93.1], accent: '#6da6a0', areas: ['Port Blair', 'Aberdeen'] },
  { value: 'Chandigarh, Chandigarh', city: 'Chandigarh', state: 'Chandigarh', landmark: 'Capitol Complex', art: 'modern', bounds: [30.4, 31.1, 76.4, 77.1], accent: '#859d9b', areas: ['Sector 17', 'Capitol Complex'] },
  { value: 'Daman, Dadra and Nagar Haveli and Daman and Diu', city: 'Daman', state: 'Dadra and Nagar Haveli and Daman and Diu', landmark: 'Moti Daman Fort', art: 'fort', bounds: [20.1, 20.8, 72.5, 73.2], accent: '#b89a6a', areas: ['Daman', 'Moti Daman'] },
  { value: 'New Delhi, Delhi', city: 'New Delhi', state: 'Delhi', landmark: 'India Gate', art: 'gateway', bounds: [28.3, 29.0, 76.9, 77.6], accent: '#c3a06b', areas: ["Connaught Place", "Lutyens' Delhi"] },
  { value: 'Srinagar, Jammu and Kashmir', city: 'Srinagar', state: 'Jammu and Kashmir', landmark: 'Hazratbal Shrine', art: 'domed', bounds: [33.7, 34.4, 74.5, 75.2], accent: '#77a09b', areas: ['Dal Lake', 'Hazratbal'] },
  { value: 'Leh, Ladakh', city: 'Leh', state: 'Ladakh', landmark: 'Leh Palace', art: 'mountain', bounds: [33.8, 34.5, 77.2, 77.9], accent: '#b49b77', areas: ['Leh', 'Shanti Stupa'] },
  { value: 'Kavaratti, Lakshadweep', city: 'Kavaratti', state: 'Lakshadweep', landmark: 'Ujra Mosque', art: 'coast', bounds: [10.2, 10.9, 72.3, 73.0], accent: '#62a9a7', areas: ['Kavaratti', 'Lagoon'] },
  { value: 'Puducherry, Puducherry', city: 'Puducherry', state: 'Puducherry', landmark: 'French Quarter', art: 'colonial', bounds: [11.6, 12.3, 79.5, 80.2], accent: '#c3a47a', areas: ['White Town', 'Promenade'] },
];

export const DEFAULT_REGION =
  REGIONS.find((item) => item.value === 'Chennai, Tamil Nadu') || REGIONS[0];

export function regionCenter(region) {
  const [minLat, maxLat, minLng, maxLng] = region.bounds;
  return [(minLat + maxLat) / 2, (minLng + maxLng) / 2];
}

export function complaintInRegion(complaint, region) {
  if (!region || !complaint) return true;
  const lat = Number(complaint.latitude);
  const lng = Number(complaint.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const [minLat, maxLat, minLng, maxLng] = region.bounds;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
}
