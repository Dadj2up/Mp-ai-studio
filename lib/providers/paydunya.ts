import type { PaymentProvider } from "./types";
const base = () => `https://app.paydunya.com/${process.env.PAYDUNYA_MODE === "live" ? "api" : "sandbox-api"}/v1/checkout-invoice`;
const headers = () => {
  const { PAYDUNYA_MASTER_KEY: m, PAYDUNYA_PRIVATE_KEY: p, PAYDUNYA_TOKEN: t } = process.env;
  if (!m || !p || !t) throw new Error("PROVIDER_NOT_CONFIGURED");
  return { "Content-Type": "application/json", "PAYDUNYA-MASTER-KEY": m, "PAYDUNYA-PRIVATE-KEY": p, "PAYDUNYA-TOKEN": t };
};
// PayDunya propose Wave, Orange Money, Free Money et cartes sur sa page de paiement.
export const paydunya: PaymentProvider = {
  name: "paydunya",
  async create(r) {
    const res = await fetch(`${base()}/create`, { method: "POST", headers: headers(), body: JSON.stringify({
      invoice: { total_amount: r.amount, description: r.description },
      store: { name: "MP AI STUDIO" },
      custom_data: { reference: r.reference },
      actions: { callback_url: r.callbackUrl, return_url: r.returnUrl, cancel_url: r.cancelUrl },
    }) });
    const j = await res.json();
    if (!res.ok || j.response_code !== "00") throw new Error("PROVIDER_ERROR");
    return { token: j.token, url: j.response_text };
  },
  async verify(token) {
    const res = await fetch(`${base()}/confirm/${token}`, { headers: headers() });
    const j = await res.json();
    return { paid: j.status === "completed", amount: Number(j.invoice?.total_amount ?? 0) };
  },
};
