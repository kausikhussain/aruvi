import { NextResponse } from "next/server";
import { getOrderByIdAuthorized } from "@/lib/server/ordersStore";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const url = new URL(req.url);
  const token =
    url.searchParams.get("token") || req.headers.get("x-order-access-token");

  const order = await getOrderByIdAuthorized(id, token);
  if (!order) {
    return NextResponse.json(
      { error: "Order not found or invalid access token." },
      { status: 403 }
    );
  }

  return NextResponse.json({
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      provider: order.provider,
      providerOrderId: order.providerOrderId,
      paymentId: order.paymentId,
      status: order.status,
      fulfilmentStatus: order.fulfilmentStatus,
      carrierName: order.carrierName,
      trackingNumber: order.trackingNumber,
      shippingMethod: order.shippingMethod,
      taxPaise: order.taxPaise,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      cancelledAt: order.cancelledAt,
      stockDecremented: order.stockDecremented,
      confirmationEmailStatus: order.confirmationEmailStatus,
      customer: {
        fullName: order.customer.fullName,
        city: order.customer.city,
        state: order.customer.state,
        pinCode: order.customer.pinCode,
      },
      quote: order.quote,
      history: order.history,
      returns: order.returns,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
  });
}
