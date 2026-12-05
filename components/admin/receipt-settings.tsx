"use client";
import * as React from "react";

export function ReceiptSettings() {
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [upi, setUpi] = React.useState("");
  const [isOwner, setIsOwner] = React.useState(false);
  const [lockStatus, setLockStatus] = React.useState("UNCONFIGURED");
  const [message, setMessage] = React.useState("");

  React.useEffect(() => {
    fetch("/api/admin/receipt-settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        setEmail(j.settings?.notification_email || "");
        setPhone(j.settings?.notification_whatsapp || "");
        setUpi(j.settings?.payment_upi_id || "");
        setIsOwner(Boolean(j.isOwner));
        if (j.upiLockStatus) setLockStatus(String(j.upiLockStatus));
      })
      .catch(() => setMessage("Unable to load receipt contacts"));
  }, []);

  async function save() {
    setMessage("");
    const payload: Record<string, string> = {
      notification_email: email,
      notification_whatsapp: phone,
    };
    if (isOwner) {
      payload.payment_upi_id = upi;
    }
    const r = await fetch("/api/admin/receipt-settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await r.json();
    setMessage(
      r.ok
        ? isOwner
          ? "Receipt contacts and locked UPI ID saved & sealed."
          : "Receipt contacts saved in Supabase."
        : j.error || "Unable to save"
    );
  }

  return (
    <section className="mt-6 rounded-xl border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Receipt contacts</h2>
          <p className="mt-1 text-sm text-slate-500">
            Update the centre inbox and WhatsApp number used for payment notifications and sharing.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            lockStatus === "TAMPERED_FROZEN"
              ? "bg-red-100 text-red-700"
              : lockStatus === "LOCKED"
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
          }`}
        >
          UPI Lock: {lockStatus}
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="text-sm font-bold">
          Notification email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full rounded-lg border p-3"
          />
        </label>
        <label className="text-sm font-bold">
          WhatsApp number
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Country code and number"
            className="mt-2 w-full rounded-lg border p-3"
          />
        </label>
      </div>

      <label className="mt-4 block text-sm font-bold">
        Coaching centre UPI ID{" "}
        {!isOwner && (
          <span className="ml-2 text-xs font-semibold text-amber-700">
            (Locked — Only Super Admin or Developer can modify)
          </span>
        )}
        <input
          value={upi}
          readOnly={!isOwner}
          disabled={!isOwner}
          onChange={(e) => setUpi(e.target.value)}
          placeholder={isOwner ? "Required before course checkout" : "Locked by Super Admin"}
          className="mt-2 w-full rounded-lg border p-3 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
      </label>

      <button
        onClick={() => void save()}
        className="mt-4 rounded-lg bg-[#202b70] px-4 py-2 font-bold text-white"
      >
        {isOwner ? "Save & Lock UPI Contacts" : "Save Receipt Contacts"}
      </button>
      {message && (
        <p role="status" className="mt-2 text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
