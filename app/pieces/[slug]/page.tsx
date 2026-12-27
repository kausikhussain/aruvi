import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND } from "@/config/brand";
import { getSareeBySlug } from "@/content/catalogue";
import { RAIL_PIECES, getRailPieceBySlug } from "@/content/rail";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { formatINR } from "@/lib/pricing";
import { MediaSlot } from "@/components/MediaSlot";
import { SubpageLayout } from "@/components/SubpageLayout";
import { RailPieceDetailActions } from "@/components/RailPieceDetailActions";

export function generateStaticParams() {
  return RAIL_PIECES.filter((p) => !getSareeBySlug(p.slug)).map((p) => ({
    slug: p.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const piece = getRailPieceBySlug(slug);
  if (!piece) return {};
  return {
    title: piece.name,
    description: `${piece.name} (${piece.kindLabel}) on ${BRAND.name} The Rack. ${BRAND.demoDisclosure}.`,
    openGraph: {
      title: `${piece.name} · ${BRAND.name}`,
      description: piece.demoAvailabilityNote,
      images: [piece.frontImage],
    },
  };
}

export default async function RailPieceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const piece = getRailPieceBySlug(slug);
  if (!piece) notFound();

  const hasApprovedFront = isApprovedMediaPath(piece.frontImage);
  const categoryList = piece.categories.filter((c) => c !== "All pieces");
  const categorySet = new Set<string>(categoryList);
  const related = RAIL_PIECES.filter(
    (item) =>
      item.id !== piece.id &&
      isApprovedMediaPath(item.frontImage) &&
      item.categories.some((c) => categorySet.has(c))
  ).slice(0, 3);

  return (
    <SubpageLayout eyebrow={piece.kindLabel} title={piece.name}>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5">
          <div className="rounded-3xl border border-[#15110d]/10 bg-white p-6 flex flex-col items-center justify-center shadow-sm min-h-[420px]">
            <MediaSlot
              src={piece.frontImage}
              alt={`${piece.name} on wooden hanger`}
              material={piece.material}
              skuLabel={piece.productId}
              fallbackLabel={piece.name}
              weaveNote={piece.kindLabel}
              viewType="rail-garment"
              loading="eager"
              className="h-[360px] w-[260px]"
              imgClassName="max-h-[520px] w-auto object-contain drop-shadow-[0_22px_34px_rgba(21,17,13,0.18)]"
            />
            {hasApprovedFront && (
              <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-[#6f685f]">
                Studio hanger cutout · {piece.productId.toUpperCase()}
              </p>
            )}
          </div>
        </div>

        <div className="md:col-span-7 space-y-6">
          <div>
            <p className="text-sm font-medium text-[#6f685f]">
              {categoryList.join(" · ")}
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#8e1b2c]">
              {formatINR(piece.pricePaise)}
            </p>
            <p className="mt-1 text-xs text-[#6f685f]">
              {BRAND.demoDisclosure} · {piece.demoAvailabilityNote}
            </p>
          </div>

          <div className="rounded-2xl border border-[#15110d]/10 bg-white p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#b8862f]">
              Observed Palette &amp; Pattern
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: piece.material.warpHex }}
                />
                <span>Body warp</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: piece.material.weftHex }}
                />
                <span>Depth fold</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: piece.material.zariHex }}
                />
                <span>Zari accent</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: piece.material.borderHex }}
                />
                <span>Border tone</span>
              </div>
            </div>
          </div>

          <RailPieceDetailActions piece={piece} />

          <div className="pt-2 flex flex-wrap gap-5">
            <Link
              href="/#rail"
              className="text-sm font-semibold text-[#8e1b2c] underline underline-offset-4"
            >
              Return to The Rack →
            </Link>
            <Link
              href="/catalogue"
              className="text-sm font-medium text-[#6f685f] underline underline-offset-4 hover:text-[#15110d]"
            >
              Open full store directory →
            </Link>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-label="More pieces on the rail" className="mt-14 pt-8 border-t border-[#15110d]/10">
          <h2 className="text-xl font-extrabold tracking-tight">More on the rail</h2>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
            {related.map((item) => {
              const targetHref = getSareeBySlug(item.slug)
                ? `/sarees/${item.slug}`
                : `/pieces/${item.slug}`;
              return (
                <Link
                  key={item.id}
                  href={targetHref}
                  className="group rounded-2xl border border-[#15110d]/10 bg-white p-4 transition hover:border-[#b8862f]"
                >
                  <div className="h-56 rounded-xl bg-[#faf8f4] flex items-center justify-center overflow-hidden p-2">
                    <MediaSlot
                      src={item.frontImage}
                      alt={item.name}
                      material={item.material}
                      skuLabel={item.productId}
                      fallbackLabel={item.name}
                      viewType="rail-garment"
                      imgClassName="h-full w-auto object-contain transition-transform group-hover:scale-105"
                    />
                  </div>
                  <p className="mt-3 text-sm font-bold text-[#15110d]">{item.name}</p>
                  <p className="text-xs font-semibold text-[#8e1b2c]">
                    {formatINR(item.pricePaise)}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </SubpageLayout>
  );
}
