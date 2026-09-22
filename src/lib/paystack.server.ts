// Server-only Paystack helpers. The secret key never leaves the server.

export type NigerianBank = { name: string; code: string };

type ResolvedAccount = { accountName: string; accountNumber: string };

function secretKey() {
  const key = process.env["PAYSTACK_SECRET_KEY"];
  if (!key) throw new Error("Bank verification is not configured yet. Please contact support.");
  return key;
}

async function paystack(path: string) {
  const response = await fetch(`https://api.paystack.co${path}`, {
    headers: { Authorization: `Bearer ${secretKey()}`, Accept: "application/json" },
  });
  const payload = (await response.json().catch(() => null)) as { status?: boolean; message?: string; data?: unknown } | null;
  if (!response.ok || !payload?.status) {
    throw new Error(payload?.message || "Unable to reach the bank verification service.");
  }
  return payload.data;
}

let bankCache: { at: number; banks: NigerianBank[] } | null = null;

export async function fetchNigerianBanks(): Promise<NigerianBank[]> {
  if (bankCache && Date.now() - bankCache.at < 6 * 60 * 60 * 1000) return bankCache.banks;
  const data = (await paystack("/bank?currency=NGN&perPage=200")) as { name: string; code: string; active?: boolean }[];
  const banks = (data ?? [])
    .filter((bank) => bank?.name && bank?.code)
    .map((bank) => ({ name: bank.name, code: String(bank.code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const unique = Array.from(new Map(banks.map((bank) => [`${bank.code}-${bank.name}`, bank])).values());
  bankCache = { at: Date.now(), banks: unique };
  return unique;
}

export async function resolveAccount(accountNumber: string, bankCode: string): Promise<ResolvedAccount> {
  const data = (await paystack(
    `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`,
  )) as { account_name?: string; account_number?: string };
  const accountName = String(data?.account_name ?? "").trim();
  if (!accountName) throw new Error("Unable to verify this account. Please check the bank and account number and try again.");
  return { accountName, accountNumber: String(data?.account_number ?? accountNumber) };
}
