// Country -> dial code -> ISO 4217 currency mapping.
// Stored money values in the database are always NGN (base currency).
// Each member's display currency is saved on their profile at signup and never changes.

export type CountryInfo = { name: string; dial: string; currency: string; symbol: string; locale: string; decimals?: number };

export const COUNTRY_LIST: CountryInfo[] = [
  { name: "Nigeria", dial: "+234", currency: "NGN", symbol: "₦", locale: "en-NG" },
  { name: "Ghana", dial: "+233", currency: "GHS", symbol: "₵", locale: "en-GH" },
  { name: "United States", dial: "+1", currency: "USD", symbol: "$", locale: "en-US" },
  { name: "Canada", dial: "+1", currency: "CAD", symbol: "C$", locale: "en-CA" },
  { name: "United Kingdom", dial: "+44", currency: "GBP", symbol: "£", locale: "en-GB" },
  { name: "Kenya", dial: "+254", currency: "KES", symbol: "KSh", locale: "en-KE" },
  { name: "South Africa", dial: "+27", currency: "ZAR", symbol: "R", locale: "en-ZA" },
  { name: "Cameroon", dial: "+237", currency: "XAF", symbol: "FCFA", locale: "fr-CM", decimals: 0 },
  { name: "Côte d'Ivoire", dial: "+225", currency: "XOF", symbol: "CFA", locale: "fr-CI", decimals: 0 },
  { name: "Senegal", dial: "+221", currency: "XOF", symbol: "CFA", locale: "fr-SN", decimals: 0 },
  { name: "Tanzania", dial: "+255", currency: "TZS", symbol: "TSh", locale: "en-TZ", decimals: 0 },
  { name: "Uganda", dial: "+256", currency: "UGX", symbol: "USh", locale: "en-UG", decimals: 0 },
  { name: "Zambia", dial: "+260", currency: "ZMW", symbol: "ZK", locale: "en-ZM" },
  { name: "Rwanda", dial: "+250", currency: "RWF", symbol: "FRw", locale: "en-RW", decimals: 0 },
  { name: "India", dial: "+91", currency: "INR", symbol: "₹", locale: "en-IN" },
  { name: "Afghanistan", dial: "+93", currency: "AFN", symbol: "؋", locale: "en" },
  { name: "Albania", dial: "+355", currency: "ALL", symbol: "L", locale: "en" },
  { name: "Algeria", dial: "+213", currency: "DZD", symbol: "DA", locale: "fr-DZ" },
  { name: "Angola", dial: "+244", currency: "AOA", symbol: "Kz", locale: "pt-AO" },
  { name: "Argentina", dial: "+54", currency: "ARS", symbol: "$", locale: "es-AR" },
  { name: "Australia", dial: "+61", currency: "AUD", symbol: "A$", locale: "en-AU" },
  { name: "Austria", dial: "+43", currency: "EUR", symbol: "€", locale: "de-AT" },
  { name: "Bahrain", dial: "+973", currency: "BHD", symbol: "BD", locale: "en", decimals: 3 },
  { name: "Bangladesh", dial: "+880", currency: "BDT", symbol: "৳", locale: "en-BD" },
  { name: "Belgium", dial: "+32", currency: "EUR", symbol: "€", locale: "nl-BE" },
  { name: "Benin", dial: "+229", currency: "XOF", symbol: "CFA", locale: "fr-BJ", decimals: 0 },
  { name: "Botswana", dial: "+267", currency: "BWP", symbol: "P", locale: "en-BW" },
  { name: "Brazil", dial: "+55", currency: "BRL", symbol: "R$", locale: "pt-BR" },
  { name: "Burkina Faso", dial: "+226", currency: "XOF", symbol: "CFA", locale: "fr-BF", decimals: 0 },
  { name: "Burundi", dial: "+257", currency: "BIF", symbol: "FBu", locale: "fr-BI", decimals: 0 },
  { name: "Chad", dial: "+235", currency: "XAF", symbol: "FCFA", locale: "fr-TD", decimals: 0 },
  { name: "Chile", dial: "+56", currency: "CLP", symbol: "$", locale: "es-CL", decimals: 0 },
  { name: "China", dial: "+86", currency: "CNY", symbol: "¥", locale: "zh-CN" },
  { name: "Colombia", dial: "+57", currency: "COP", symbol: "$", locale: "es-CO", decimals: 0 },
  { name: "Congo (DRC)", dial: "+243", currency: "CDF", symbol: "FC", locale: "fr-CD" },
  { name: "Denmark", dial: "+45", currency: "DKK", symbol: "kr", locale: "da-DK" },
  { name: "Egypt", dial: "+20", currency: "EGP", symbol: "E£", locale: "en-EG" },
  { name: "Ethiopia", dial: "+251", currency: "ETB", symbol: "Br", locale: "en-ET" },
  { name: "Finland", dial: "+358", currency: "EUR", symbol: "€", locale: "fi-FI" },
  { name: "France", dial: "+33", currency: "EUR", symbol: "€", locale: "fr-FR" },
  { name: "Gabon", dial: "+241", currency: "XAF", symbol: "FCFA", locale: "fr-GA", decimals: 0 },
  { name: "Gambia", dial: "+220", currency: "GMD", symbol: "D", locale: "en-GM" },
  { name: "Germany", dial: "+49", currency: "EUR", symbol: "€", locale: "de-DE" },
  { name: "Greece", dial: "+30", currency: "EUR", symbol: "€", locale: "el-GR" },
  { name: "Guinea", dial: "+224", currency: "GNF", symbol: "FG", locale: "fr-GN", decimals: 0 },
  { name: "Indonesia", dial: "+62", currency: "IDR", symbol: "Rp", locale: "id-ID", decimals: 0 },
  { name: "Ireland", dial: "+353", currency: "EUR", symbol: "€", locale: "en-IE" },
  { name: "Italy", dial: "+39", currency: "EUR", symbol: "€", locale: "it-IT" },
  { name: "Jamaica", dial: "+1876", currency: "JMD", symbol: "J$", locale: "en-JM" },
  { name: "Japan", dial: "+81", currency: "JPY", symbol: "¥", locale: "ja-JP", decimals: 0 },
  { name: "Jordan", dial: "+962", currency: "JOD", symbol: "JD", locale: "en-JO", decimals: 3 },
  { name: "Kuwait", dial: "+965", currency: "KWD", symbol: "KD", locale: "en-KW", decimals: 3 },
  { name: "Lebanon", dial: "+961", currency: "LBP", symbol: "L£", locale: "en-LB", decimals: 0 },
  { name: "Liberia", dial: "+231", currency: "LRD", symbol: "L$", locale: "en-LR" },
  { name: "Libya", dial: "+218", currency: "LYD", symbol: "LD", locale: "en-LY", decimals: 3 },
  { name: "Malawi", dial: "+265", currency: "MWK", symbol: "MK", locale: "en-MW" },
  { name: "Malaysia", dial: "+60", currency: "MYR", symbol: "RM", locale: "ms-MY" },
  { name: "Mali", dial: "+223", currency: "XOF", symbol: "CFA", locale: "fr-ML", decimals: 0 },
  { name: "Mauritius", dial: "+230", currency: "MUR", symbol: "Rs", locale: "en-MU" },
  { name: "Mexico", dial: "+52", currency: "MXN", symbol: "$", locale: "es-MX" },
  { name: "Morocco", dial: "+212", currency: "MAD", symbol: "DH", locale: "fr-MA" },
  { name: "Mozambique", dial: "+258", currency: "MZN", symbol: "MT", locale: "pt-MZ" },
  { name: "Namibia", dial: "+264", currency: "NAD", symbol: "N$", locale: "en-NA" },
  { name: "Netherlands", dial: "+31", currency: "EUR", symbol: "€", locale: "nl-NL" },
  { name: "New Zealand", dial: "+64", currency: "NZD", symbol: "NZ$", locale: "en-NZ" },
  { name: "Niger", dial: "+227", currency: "XOF", symbol: "CFA", locale: "fr-NE", decimals: 0 },
  { name: "Norway", dial: "+47", currency: "NOK", symbol: "kr", locale: "nb-NO" },
  { name: "Oman", dial: "+968", currency: "OMR", symbol: "RO", locale: "en-OM", decimals: 3 },
  { name: "Pakistan", dial: "+92", currency: "PKR", symbol: "Rs", locale: "en-PK" },
  { name: "Philippines", dial: "+63", currency: "PHP", symbol: "₱", locale: "en-PH" },
  { name: "Poland", dial: "+48", currency: "PLN", symbol: "zł", locale: "pl-PL" },
  { name: "Portugal", dial: "+351", currency: "EUR", symbol: "€", locale: "pt-PT" },
  { name: "Qatar", dial: "+974", currency: "QAR", symbol: "QR", locale: "en-QA" },
  { name: "Romania", dial: "+40", currency: "RON", symbol: "lei", locale: "ro-RO" },
  { name: "Russia", dial: "+7", currency: "RUB", symbol: "₽", locale: "ru-RU" },
  { name: "Saudi Arabia", dial: "+966", currency: "SAR", symbol: "SR", locale: "en-SA" },
  { name: "Sierra Leone", dial: "+232", currency: "SLE", symbol: "Le", locale: "en-SL" },
  { name: "Singapore", dial: "+65", currency: "SGD", symbol: "S$", locale: "en-SG" },
  { name: "Somalia", dial: "+252", currency: "SOS", symbol: "Sh", locale: "en-SO", decimals: 0 },
  { name: "South Korea", dial: "+82", currency: "KRW", symbol: "₩", locale: "ko-KR", decimals: 0 },
  { name: "Spain", dial: "+34", currency: "EUR", symbol: "€", locale: "es-ES" },
  { name: "Sri Lanka", dial: "+94", currency: "LKR", symbol: "Rs", locale: "en-LK" },
  { name: "Sudan", dial: "+249", currency: "SDG", symbol: "SDG", locale: "en-SD" },
  { name: "Sweden", dial: "+46", currency: "SEK", symbol: "kr", locale: "sv-SE" },
  { name: "Switzerland", dial: "+41", currency: "CHF", symbol: "CHF", locale: "de-CH" },
  { name: "Thailand", dial: "+66", currency: "THB", symbol: "฿", locale: "th-TH" },
  { name: "Togo", dial: "+228", currency: "XOF", symbol: "CFA", locale: "fr-TG", decimals: 0 },
  { name: "Tunisia", dial: "+216", currency: "TND", symbol: "DT", locale: "fr-TN", decimals: 3 },
  { name: "Turkey", dial: "+90", currency: "TRY", symbol: "₺", locale: "tr-TR" },
  { name: "Ukraine", dial: "+380", currency: "UAH", symbol: "₴", locale: "uk-UA" },
  { name: "United Arab Emirates", dial: "+971", currency: "AED", symbol: "AED", locale: "en-AE" },
  { name: "Vietnam", dial: "+84", currency: "VND", symbol: "₫", locale: "vi-VN", decimals: 0 },
  { name: "Zimbabwe", dial: "+263", currency: "USD", symbol: "$", locale: "en-ZW" },
];

export const BASE_CURRENCY = "NGN";

const byName = new Map(COUNTRY_LIST.map((item) => [item.name.toLowerCase(), item]));
const byCurrency = new Map(COUNTRY_LIST.map((item) => [item.currency, item]));

export function countryByName(name: string | null | undefined): CountryInfo | undefined {
  return byName.get(String(name ?? "").trim().toLowerCase());
}

export function countryByDial(dial: string | null | undefined): CountryInfo | undefined {
  const value = String(dial ?? "").trim();
  if (!value.startsWith("+")) return undefined;
  // longest dial prefix wins (e.g. +1876 before +1)
  return [...COUNTRY_LIST].sort((a, b) => b.dial.length - a.dial.length).find((item) => value.startsWith(item.dial));
}

export function currencyInfo(code: string | null | undefined): CountryInfo {
  return byCurrency.get(String(code ?? "").trim().toUpperCase()) ?? byCurrency.get("NGN")!;
}

/** Format an amount that is already expressed in `currency`. */
export function formatMoney(amount: number, currency: string): string {
  const info = currencyInfo(currency);
  const decimals = info.decimals ?? 2;
  const value = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(info.locale, {
      style: "currency",
      currency: info.currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
  } catch {
    return `${info.symbol}${value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  }
}
