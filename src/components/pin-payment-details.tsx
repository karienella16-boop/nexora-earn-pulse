import { useEffect, useState } from "react";
import { Copy, FileText, Info, Landmark, ShieldCheck, UploadCloud, UserRound, WalletCards, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type PaymentAccount = { id: string; name: string; bank_name: string | null; account_name: string | null; account_number: string | null; instructions: string | null };

export function PinPaymentDetails({ amount, illustration, methods, method, onMethod, receipt, onReceipt, onSubmit, busy, active, instructions, cryptoAddress, order }: {
  amount: string; illustration: string; methods: PaymentAccount[]; method: PaymentAccount | null;
  onMethod: (id: string) => void; receipt: File | null; onReceipt: (file: File | null) => void;
  onSubmit: () => void; busy: boolean; active: boolean; instructions: string; cryptoAddress: string | null;
  order?: { name: string; terms: string };
}) {
  const [preview, setPreview] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!receipt) { setPreview(""); return; }
    const url = URL.createObjectURL(receipt);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [receipt]);
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(false), 2500); return () => clearTimeout(timer); }, [copied]);
  const accountNumber = cryptoAddress ?? method?.account_number ?? "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(accountNumber); setCopied(true); toast.success(cryptoAddress !== null ? "Wallet address copied" : "Account number copied"); }
    catch { toast.error("Unable to copy. Select the account details to copy them."); }
  };
  return <div className="pin-payment-form">
    <section className="pin-banner" aria-labelledby="buy-pin-title">
      <div className="pin-banner-copy"><h1 id="buy-pin-title">{order ? order.name : "Buy PIN"}</h1><p>{order ? "Make payment using the account details below for your selected car package." : "Make payment using the account details below to purchase your Nexora PIN."}</p></div>
      <img src={illustration} alt="Blue Nexora PIN card with a gold security padlock" className="pin-illustration" />
    </section>
    <section className="pin-amount" aria-label="Payment amount">
      <span className="pin-icon"><WalletCards /></span>
      <div className="pin-amount-copy"><p>Payment Amount</p><strong>{amount}</strong></div>
      <span className="pin-purchase-badge"><Zap />{order ? "Car Order" : "PIN Purchase"}</span>
    </section>
    <section className="pin-account" aria-labelledby="pin-account-title">
      <div className="pin-section-heading"><Landmark /><h2 id="pin-account-title">Payment Account</h2><ShieldCheck className="pin-heading-shield" /></div>
      {methods.length > 1 && <div className="pin-method-picker"><label htmlFor="pin-payment-method">Payment method</label><select id="pin-payment-method" value={method?.id ?? ""} disabled={busy} onChange={(e) => onMethod(e.target.value)}>{methods.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>}
      {method ? <div className="pin-account-fields">
        <div className="pin-account-row"><span className="pin-icon"><Landmark /></span><div><p>{cryptoAddress !== null ? "Network" : "Bank Name"}</p><strong>{cryptoAddress !== null ? "TRON (TRC20)" : method.bank_name || method.name}</strong></div></div>
        {cryptoAddress === null && <div className="pin-account-row"><span className="pin-icon"><UserRound /></span><div><p>Account Name</p><strong>{method.account_name || "—"}</strong></div></div>}
        <div className={`pin-account-row pin-account-number ${cryptoAddress !== null ? "pin-crypto-address" : ""}`}><span className="pin-icon"><WalletCards /></span><div><p>{cryptoAddress !== null ? "Wallet Address" : "Account Number"}</p><strong>{accountNumber || "Not configured yet"}</strong></div><Button type="button" className="pin-copy-button" disabled={!accountNumber} onClick={copy}><Copy />{copied ? "Copied" : "Copy"}</Button></div>
      </div> : <p className="pin-unavailable">No active payment account is available right now.</p>}
      {method?.instructions && <p className="pin-account-note">{method.instructions}</p>}
    </section>
    <section className="pin-instructions" aria-labelledby="pin-instructions-title">
      <div className="pin-section-heading"><Info /><h2 id="pin-instructions-title">Payment Instructions</h2></div>
      <ol><li><span>1</span><p>Transfer the exact amount: <strong>{amount}</strong>{cryptoAddress !== null ? " worth of USDT on TRC20." : "."}</p></li><li><span>2</span><p>Use the account details provided.</p></li><li><span>3</span><p>Upload your payment receipt after making payment.</p></li><li><span>4</span><p>Click “I Have Paid” to submit your payment for verification.</p></li></ol>
    </section>
    <label className="pin-receipt-picker">
      <input type="file" aria-label="Upload payment receipt" accept="image/jpeg,image/png,application/pdf" disabled={busy} onChange={(e) => onReceipt(e.target.files?.[0] ?? null)} />
      {receipt ? <><div className="pin-selected-receipt">{receipt.type.startsWith("image/") && preview ? <img src={preview} alt="Selected payment receipt" /> : <FileText />}<div><strong>{receipt.name}</strong><span>{(receipt.size / 1024 / 1024).toFixed(2)} MB · Tap to replace</span></div></div>{receipt.type === "application/pdf" && preview && <a className="pin-pdf-preview" href={preview} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>View selected PDF</a>}</> : <><span className="pin-icon"><UploadCloud /></span><strong>Upload Payment Receipt</strong><span>Tap to choose a file (image or PDF)</span></>}
    </label>
    <Button type="button" onClick={onSubmit} disabled={busy || !active || !method} className="pin-paid-button"><ShieldCheck />{busy ? "Submitting…" : "I Have Paid"}</Button>
    <div className="pin-security"><ShieldCheck /><span>Your payment is secure and encrypted.</span></div>
    {!active && <p className="pin-unavailable" role="status">{order ? "This package is currently unavailable." : "PIN purchases are currently unavailable."}</p>}
    <details className="pin-purchase-terms"><summary>{order ? "Car order terms" : "PIN purchase terms"}</summary>{order ? <p>{order.terms}</p> : <p>Your PIN serves as your Nexora Code and is issued only after payment confirmation. A separate approved order is still required for withdrawals. This purchase does not fund your wallet.</p>}{instructions && <p>{instructions}</p>}</details>
  </div>;
}