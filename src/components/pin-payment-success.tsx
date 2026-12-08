import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, CircleCheck, Copy, Home, LockKeyhole, ReceiptText, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function PinPaymentSuccess({ code, status, amount, confirmedAt, onReceipt, onBack }: {
  code: string; status: string; amount: string; confirmedAt: string; onReceipt: () => void; onBack: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const date = new Date(confirmedAt);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); toast.success("PIN copied"); }
    catch { toast.error("Unable to copy. Select your PIN to copy it."); }
  };
  return <div className="pin-success">
    <Button variant="outline" size="sm" className="pin-success-back" onClick={onBack}><ArrowLeft />Back</Button>
    <header className="pin-success-intro">
      <div className="pin-success-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
      <span className="pin-success-check"><Check /></span>
      <h1>Payment Successful!</h1>
      <p>Your Buy PIN payment has been confirmed.<br />Here is your Nexora PIN.</p>
    </header>
    <section className="pin-success-code" aria-labelledby="success-pin-title">
      <h2 id="success-pin-title"><LockKeyhole />Your Nexora PIN</h2>
      <div className="pin-success-code-row"><strong className="pin-success-value">{code}</strong><Button className="pin-copy-button" onClick={() => void copy()}><Copy />{copied ? "Copied" : "Copy PIN"}</Button></div>
      <span className={`pin-success-status ${status === "active" ? "is-active" : ""}`}><CircleCheck />{status === "active" ? "Active & Ready to Use" : status === "used" ? "Already Used" : "Inactive"}</span>
    </section>
    <section className="pin-success-details" aria-labelledby="success-details-title">
      <h2 id="success-details-title"><ReceiptText />Purchase Details</h2>
      <dl>
        <div><dt>Amount Paid</dt><dd className="pin-success-amount">{amount}</dd></div>
        <div><dt>Payment Date</dt><dd>{date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</dd></div>
        <div><dt>Payment Time</dt><dd>{date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}</dd></div>
        <div><dt>Payment Status</dt><dd className="pin-success-confirmed"><CircleCheck />Confirmed</dd></div>
      </dl>
    </section>
    <p className="pin-success-notice"><ShieldCheck /><span>Keep your PIN safe and do not share it with anyone.</span></p>
    <div className="pin-success-actions">
      <Button asChild className="pin-paid-button"><Link to="/dashboard"><Home />Go to Dashboard</Link></Button>
      <Button variant="outline" className="pin-success-receipt" onClick={onReceipt}><ReceiptText />View Receipt</Button>
    </div>
    <div className="pin-security"><ShieldCheck /><span>Your payment is secure and encrypted.</span></div>
  </div>;
}