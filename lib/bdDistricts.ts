export type BdDistrict = { name: string; bn: string; division: string };

/**
 * The 64 districts of Bangladesh, spelled as in the backend seed data
 * (apps/i18n/data/districts.json) so shipping zones match on the name.
 *
 * Kept in the bundle because checkout must work even when the backend's
 * location tables are empty or slow: without a district there is no
 * delivery price and no order.
 */
export const BD_DISTRICTS: BdDistrict[] = [
  { name: "Bagerhat", bn: "বাগেরহাট", division: "Khulna" },
  { name: "Bandarban", bn: "বান্দরবান", division: "Chattogram" },
  { name: "Barguna", bn: "বরগুনা", division: "Barishal" },
  { name: "Barishal", bn: "বরিশাল", division: "Barishal" },
  { name: "Bhola", bn: "ভোলা", division: "Barishal" },
  { name: "Bogura", bn: "বগুড়া", division: "Rajshahi" },
  { name: "Brahmanbaria", bn: "ব্রাহ্মণবাড়িয়া", division: "Chattogram" },
  { name: "Chandpur", bn: "চাঁদপুর", division: "Chattogram" },
  { name: "Chapainawabganj", bn: "চাঁপাইনবাবগঞ্জ", division: "Rajshahi" },
  { name: "Chattogram", bn: "চট্টগ্রাম", division: "Chattogram" },
  { name: "Chuadanga", bn: "চুয়াডাঙ্গা", division: "Khulna" },
  { name: "Cox's Bazar", bn: "কক্সবাজার", division: "Chattogram" },
  { name: "Cumilla", bn: "কুমিল্লা", division: "Chattogram" },
  { name: "Dhaka", bn: "ঢাকা", division: "Dhaka" },
  { name: "Dinajpur", bn: "দিনাজপুর", division: "Rangpur" },
  { name: "Faridpur", bn: "ফরিদপুর", division: "Dhaka" },
  { name: "Feni", bn: "ফেনী", division: "Chattogram" },
  { name: "Gaibandha", bn: "গাইবান্ধা", division: "Rangpur" },
  { name: "Gazipur", bn: "গাজীপুর", division: "Dhaka" },
  { name: "Gopalganj", bn: "গোপালগঞ্জ", division: "Dhaka" },
  { name: "Habiganj", bn: "হবিগঞ্জ", division: "Sylhet" },
  { name: "Jamalpur", bn: "জামালপুর", division: "Mymensingh" },
  { name: "Jashore", bn: "যশোর", division: "Khulna" },
  { name: "Jhalokati", bn: "ঝালকাঠি", division: "Barishal" },
  { name: "Jhenaidah", bn: "ঝিনাইদহ", division: "Khulna" },
  { name: "Joypurhat", bn: "জয়পুরহাট", division: "Rajshahi" },
  { name: "Khagrachhari", bn: "খাগড়াছড়ি", division: "Chattogram" },
  { name: "Khulna", bn: "খুলনা", division: "Khulna" },
  { name: "Kishoreganj", bn: "কিশোরগঞ্জ", division: "Dhaka" },
  { name: "Kurigram", bn: "কুড়িগ্রাম", division: "Rangpur" },
  { name: "Kushtia", bn: "কুষ্টিয়া", division: "Khulna" },
  { name: "Lakshmipur", bn: "লক্ষ্মীপুর", division: "Chattogram" },
  { name: "Lalmonirhat", bn: "লালমনিরহাট", division: "Rangpur" },
  { name: "Madaripur", bn: "মাদারীপুর", division: "Dhaka" },
  { name: "Magura", bn: "মাগুরা", division: "Khulna" },
  { name: "Manikganj", bn: "মানিকগঞ্জ", division: "Dhaka" },
  { name: "Meherpur", bn: "মেহেরপুর", division: "Khulna" },
  { name: "Moulvibazar", bn: "মৌলভীবাজার", division: "Sylhet" },
  { name: "Munshiganj", bn: "মুন্সিগঞ্জ", division: "Dhaka" },
  { name: "Mymensingh", bn: "ময়মনসিংহ", division: "Mymensingh" },
  { name: "Naogaon", bn: "নওগাঁ", division: "Rajshahi" },
  { name: "Narail", bn: "নড়াইল", division: "Khulna" },
  { name: "Narayanganj", bn: "নারায়ণগঞ্জ", division: "Dhaka" },
  { name: "Narsingdi", bn: "নরসিংদী", division: "Dhaka" },
  { name: "Natore", bn: "নাটোর", division: "Rajshahi" },
  { name: "Netrokona", bn: "নেত্রকোণা", division: "Mymensingh" },
  { name: "Nilphamari", bn: "নীলফামারী", division: "Rangpur" },
  { name: "Noakhali", bn: "নোয়াখালী", division: "Chattogram" },
  { name: "Pabna", bn: "পাবনা", division: "Rajshahi" },
  { name: "Panchagarh", bn: "পঞ্চগড়", division: "Rangpur" },
  { name: "Patuakhali", bn: "পটুয়াখালী", division: "Barishal" },
  { name: "Pirojpur", bn: "পিরোজপুর", division: "Barishal" },
  { name: "Rajbari", bn: "রাজবাড়ী", division: "Dhaka" },
  { name: "Rajshahi", bn: "রাজশাহী", division: "Rajshahi" },
  { name: "Rangamati", bn: "রাঙ্গামাটি", division: "Chattogram" },
  { name: "Rangpur", bn: "রংপুর", division: "Rangpur" },
  { name: "Satkhira", bn: "সাতক্ষীরা", division: "Khulna" },
  { name: "Shariatpur", bn: "শরীয়তপুর", division: "Dhaka" },
  { name: "Sherpur", bn: "শেরপুর", division: "Mymensingh" },
  { name: "Sirajganj", bn: "সিরাজগঞ্জ", division: "Rajshahi" },
  { name: "Sunamganj", bn: "সুনামগঞ্জ", division: "Sylhet" },
  { name: "Sylhet", bn: "সিলেট", division: "Sylhet" },
  { name: "Tangail", bn: "টাঙ্গাইল", division: "Dhaka" },
  { name: "Thakurgaon", bn: "ঠাকুরগাঁও", division: "Rangpur" },
];

/** Older or alternative spellings still found in saved addresses. */
const DISTRICT_ALIASES: Record<string, string> = {
  barisal: "Barishal",
  bogra: "Bogura",
  chittagong: "Chattogram",
  comilla: "Cumilla",
  "coxs bazar": "Cox's Bazar",
  jessore: "Jashore",
  jhalakathi: "Jhalokati",
  jhalokathi: "Jhalokati",
  khagrachari: "Khagrachhari",
  maulvibazar: "Moulvibazar",
  nawabganj: "Chapainawabganj",
  netrakona: "Netrokona",
};

export function findBdDistrict(value?: string | null): BdDistrict | null {
  const key = (value || "").trim().toLowerCase().replace(/[’`]/g, "'");
  if (!key) return null;
  const name = (DISTRICT_ALIASES[key] || key).toLowerCase();
  return (
    BD_DISTRICTS.find(
      (district) => district.name.toLowerCase() === name || district.bn === key
    ) || null
  );
}
