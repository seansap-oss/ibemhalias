import { NextResponse } from "next/server";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { getVerifiedInstitutePaymentSettings } from "@/lib/commerce/upi-integrity";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = createCmsServiceClient();
  const state = await getVerifiedInstitutePaymentSettings(db);

  return NextResponse.json(
    {
      vpa: state.checkoutAllowed ? state.vpa : null,
      instituteName: state.instituteName,
      qrImageUrl: state.checkoutAllowed ? state.qrImageUrl : null,
      paymentNote: state.paymentNote,
      checkoutAllowed: state.checkoutAllowed,
      integrityStatus: state.status,
      lockDigest: state.lockDigest,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
