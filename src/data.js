/* 고정 데이터: 일정 범위, 행사장, 기본 일정(seed), 도보 시간 */
export const START = 7 * 60;
export const END = 21 * 60;
export const PX = 16;
export const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export const DAYS = Array.from({ length: 9 }, (_, i) => new Date(2027, 0, 10 + i));
export const JPM = [1, 2, 3, 4];
export const TRIPS = [
  { label: 'SFO', from: 0, to: 4 },
  { label: 'SAN', from: 4, to: 6 },
];

export const VENUES = [
  { id: 'hilton', name: 'Hilton SF Union Square', addr: "333 O'Farrell St", c: '#2f9e6e', lat: 37.78573, lng: -122.41012, url: 'https://maps.app.goo.gl/VAVUq1pPuuBmtHGX7' },
  { id: 'cityscape', name: 'Cityscape (Hilton 46층)', addr: "333 O'Farrell St", c: '#c2569b', lat: 37.78544, lng: -122.41099, url: 'https://maps.app.goo.gl/F3Qkpv4tKwxDv2VCA' },
  { id: 'intercon', name: 'InterContinental San Francisco', addr: '888 Howard St', c: '#7b5cd6', lat: 37.7819, lng: -122.4048, url: 'https://maps.app.goo.gl/b92Ma8nhJsmq2GTQA' },
  { id: 'palace', name: 'Palace Hotel', addr: '2 New Montgomery St', c: '#2b7fc9', lat: 37.7882, lng: -122.4019, url: 'https://www.google.com/maps/search/?api=1&query=Palace+Hotel+San+Francisco' },
  { id: 'hyatt', name: 'Grand Hyatt SF Union Square', addr: '345 Stockton St', c: '#d18f12', lat: 37.78914, lng: -122.40722, url: 'https://maps.app.goo.gl/TdNt6ZaJL1xffAdRA' },
  { id: 'marriott', name: 'San Francisco Marriott Marquis', addr: '780 Mission St', c: '#a0522d', lat: 37.78534, lng: -122.40441, url: 'https://www.google.com/maps/search/?api=1&query=San+Francisco+Marriott+Marquis+780+Mission+St' },
  { id: 'parc55', name: 'Parc 55 San Francisco', addr: '55 Cyril Magnin St', c: '#6b7d2a', lat: 37.78482, lng: -122.40906, url: 'https://www.google.com/maps/search/?api=1&query=Parc+55+San+Francisco+55+Cyril+Magnin+St' },
  { id: 'alex', name: 'One Alexandria Square (San Diego)', addr: '10945 Alexandria Wy, San Diego, CA 92121', c: '#1f8f9c', url: 'https://www.google.com/maps/search/?api=1&query=10945+Alexandria+Way+San+Diego+CA+92121' },
  { id: 'tbd', name: '장소 미정 / 기타', addr: '', c: '#7a8088' },
];
export const V = Object.fromEntries(VENUES.map((v) => [v.id, v]));
export const SH = { hilton: 'Hilton', cityscape: 'Cityscape', intercon: 'InterCon', palace: 'Palace', alex: 'San Diego', hyatt: 'Grand Hyatt', marriott: 'Marriott Marquis', parc55: 'Parc 55' };
export const SHORT = { hilton: 'Hilton', cityscape: 'Cityscape', intercon: 'InterCon', palace: 'Palace', hyatt: 'Grand Hyatt', marriott: 'Marriott', parc55: 'Parc 55' };

/* 기본 일정. Supabase 모드에서는 DB 마이그레이션(supabase/migrations)에 같은 내용이 들어 있고,
   로컬 모드(환경 변수 없음)에서는 이 배열이 초기값으로 쓰입니다. */
export const SEED = [
  { id: 's1', type: 'meet', day: 0, start: 930, end: 960, title: 'Santen (Yafo)', person: 'Rocky Kuroki', venue: 'intercon', place: 'Ballroom Table 2', note: '참석자:\n• Rocky Kuroki', agenda: 'RZ-004' },
  { id: 's6', type: 'meet', day: 0, start: 960, end: 990, title: 'CEO 연사(Yafo)', person: '', venue: 'intercon', place: '', note: '', agenda: '' },
  { id: 's2', type: 'meet', day: 1, start: 420, end: 480, title: 'LGL CEO Breakfast', person: '', venue: 'cityscape', place: '', note: '', agenda: '' },
  { id: 's4', type: 'meet', day: 1, start: 1020, end: 1140, title: 'Lilly Reception', person: '', venue: 'palace', place: '', note: '', agenda: '' },
  { id: 's10', type: 'meet', day: 2, start: 720, end: 750, title: 'CITI', person: '', venue: 'hilton', place: 'Room 3-937', note: '', agenda: '' },
  { id: 's11', type: 'meet', day: 2, start: 780, end: 825, title: 'Astellas', person: '', venue: 'marriott', place: 'Astellas 미팅룸', note: '참석자:\n• Eiji Yoshimi, Head, GT Engineering\n• Sorato Ikeda, Senior Scientist, GT Engineering\n• Koichi Uegaki, Scouting and Transaction Lead, Business Development', agenda: 'RZ-003, RZ-005, rare neuromuscular diseases and CNS therapies' },
  { id: 's5', type: 'meet', day: 3, start: 600, end: 630, title: 'MSD', person: '', venue: 'intercon', place: 'Suite 720', note: '참석자:\n• Alexander Loktev, Sr. Director, Biology-Discovery, Discovery Cardiometabolic Disease\n• Yin Shan Eric Ng, Distinct Scientist, Research Science\n• Charles Miller, EyeBio, Associate Vice President\n• Tony Adamis, EyeBio Co-Founder, Director, Chief Scientific Officer\n• Koji Yashiro, Director, Business Development, Pacific Innovation Hub', agenda: 'RZ-004' },
  { id: 's8', type: 'meet', day: 2, start: 600, end: 645, title: 'J&J', person: '', venue: 'hyatt', place: '#305 (6-8), 3rd Floor', note: '참석자 (Johnson & Johnson):\n• Kai Stoeber\n• Taylor Young, Director, Strategy and Operations\n• Jesse Hwang, Director, Oncology External Innovation\n• Qunli Xu', agenda: 'RZ-001' },
  { id: 's9', type: 'meet', day: 2, start: 690, end: 720, title: 'Nippon Shinyaku', person: '', venue: 'hilton', place: 'Room 3-937', note: '참석자:\n• Takuma Matsubara', agenda: 'RZ-004' },
  { id: 's7', type: 'meet', day: 5, start: 690, end: 780, title: 'Rznomics US Opening Ceremony', person: '', venue: 'alex', place: 'Marcus Pavilion Boardroom', note: 'Opening Ceremony, Welcome Remarks, Introduction to Rznomics US, Photo, Networking & Lunch', agenda: '' },
  { id: 's12', type: 'meet', day: 3, start: 660, end: 690, title: 'Bayer', person: '', venue: 'parc55', place: 'Market Street (Hospitality room), 3rd Floor · 미팅 25분 + 이동 5분', note: '참석자:\n• Nobuhiro Kazama, Head of Collaborate to Cure Japan', agenda: '' },
  { id: 's13', type: 'meet', day: 2, start: 660, end: 690, title: '4DMT', person: '', venue: 'hilton', place: 'Room 3-937', note: '참석자:\n• Samir Patel', agenda: '' },
  { id: 'r1', type: 'room', day: 1, start: 480, end: 570, title: 'Room 3-935', person: '', venue: 'hilton', place: 'Tower 3, 9th FL', note: '', agenda: '' },
  { id: 'r2', type: 'room', day: 2, start: 660, end: 750, title: 'Room 3-937', person: '', venue: 'hilton', place: 'Tower 3, 9th FL', note: '', agenda: '' },
];

/* 행사장 간 도보 시간(분, Google 지도 기준) */
export const GW = { 'hilton-intercon': 10, 'hilton-palace': 12, 'intercon-palace': 14, 'hilton-hyatt': 8, 'hilton-parc55': 2, 'intercon-parc55': 8, 'palace-parc55': 12, 'hyatt-parc55': 10, 'marriott-parc55': 6, 'hilton-marriott': 8, 'intercon-marriott': 6, 'marriott-palace': 7, 'hyatt-marriott': 8, 'hyatt-intercon': 13, 'hyatt-palace': 8 };

export function walk(a, b) {
  if (a === b) return 0;
  const x = V[a], y = V[b];
  if (!x || !y || x.lat == null || y.lat == null) return null;
  const g = (k) => (k === 'cityscape' ? 'hilton' : k);
  const p = [g(a), g(b)].sort().join('-');
  if (p === 'hilton-hilton') return 5;
  if (GW[p] != null) return GW[p];
  const R = 6371000, r = Math.PI / 180, dLat = (y.lat - x.lat) * r, dLng = (y.lng - x.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(x.lat * r) * Math.cos(y.lat * r) * Math.sin(dLng / 2) ** 2;
  return Math.ceil(((2 * R * Math.asin(Math.sqrt(h))) * 1.35) / 78);
}

/* 숙소(Daly City)에서 행사장까지 차량 시간(분, Google 지도 기준, 한산한 시간대) */
export const DRIVE = { hilton: 18, cityscape: 18, intercon: 16, palace: 17, hyatt: 28, marriott: 29, parc55: 18 };

/* 지도 약도용 */
export const LAND = [[37.6, -122.497], [37.7, -122.503], [37.735, -122.507], [37.78, -122.513], [37.787, -122.513], [37.793, -122.484], [37.808, -122.476], [37.806, -122.44], [37.8085, -122.415], [37.8087, -122.4098], [37.805, -122.403], [37.8, -122.3975], [37.7955, -122.3935], [37.7885, -122.388], [37.77, -122.386], [37.75, -122.38], [37.73, -122.36], [37.71, -122.38], [37.69, -122.39], [37.6, -122.385]];
export const STAY = { lat: 37.689, lng: -122.45 };
export const MARKET = [[37.7946, -122.395], [37.775, -122.4195]];
