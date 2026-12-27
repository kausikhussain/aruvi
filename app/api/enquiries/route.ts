import { NextResponse } from "next/server";
import { z } from "zod";
import { createEnquiryRecord } from "@/lib/server/ordersStore";

const EnquirySchema = z.object({
  customerName: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().email("Enter a valid email address."),
  message: z.string().trim().min(8, "Please include a brief enquiry note.").max(1500),
  website: z.string().max(0).optional(),
  items: z.array(z.unknown()).optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request JSON." }, { status: 400 });
  }

  const parsed = EnquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid enquiry details." },
      { status: 400 }
    );
  }

  const saved = createEnquiryRecord({
    customerName: parsed.data.customerName,
    contactChannel: parsed.data.email,
    message: parsed.data.message,
    items: parsed.data.items,
  });

  return NextResponse.json(
    {
      ok: true,
      enquiryId: saved.id,
      createdAt: saved.createdAt,
      message: `Enquiry ${saved.id} recorded cleanly for atelier follow-up.`,
    },
    { status: 201 }
  );
}
