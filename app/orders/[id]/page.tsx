import { SubpageLayout } from "@/components/SubpageLayout";
import { OrderTrackingClient } from "@/components/OrderTrackingClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Track Order",
  description: "Track order fulfilment, shipping details, and returns.",
};

export default async function OrderTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { id } = await params;
  const { token } = await searchParams;

  return (
    <SubpageLayout eyebrow="Orders" title="Order Status & Support">
      <OrderTrackingClient orderId={id} token={token ?? ""} />
    </SubpageLayout>
  );
}
