import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND } from "@/config/brand";
import { CATALOGUE_SAREES, getSareeBySlug } from "@/content/catalogue";
import { FULL_LOOKS } from "@/content/fullLook";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { formatINR } from "@/lib/pricing";
import { MediaSlot } from "@/components/MediaSlot";
import { SubpageLayout } from "@/components/SubpageLayout";
import { SareeDetailActions } from "@/components/SareeDetailActions";

export function generateStaticParams() {
  return CATALOGUE_SAREES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const saree = getSareeBySlug(slug);
  if (!saree) return {};
  return {
    title: saree.name,
    description: `${saree.name} — ${saree.weaveLabel}. ${BRAND.demoDisclosure}.`,
    openGraph: {
      title: `${saree.name} · ${BRAND.name}`,
      description: saree.description,
      images: [saree.image],
    },
  };
}

export default async function SareeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const saree = getSareeBySlug(slug);
  if (!saree) notFound();

  const related = CATALOGUE_SAREES.filter(
    (item) => item.id !== saree.id && item.category === saree.category
  ).slice(0, 3);

  const jsonLd =
    !BRAND.isDemo
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: saree.name,
          description: saree.description,
          image: saree.image,
          category: saree.category,
          brand: {
            "@type": "Brand",
            name: BRAND.name,
          },
          offers: {
            "@type": "Offer",
            priceCurrency: "INR",
            price: (saree.pricePaise / 100).toFixed(0),
          },
        }
      : null;

  const matchingLook = FULL_LOOKS.find((l) =>
    l.pieces.some((p) => p.id === saree.id || (p.kind === "saree" && p.name === saree.name))
  );
  const approvedPackshot = matchingLook?.pieces.find(
    (p) => (p.id === saree.id || (p.kind === "saree" && p.name === saree.name)) && isApprovedMediaPath(p.image),
  )?.image;
  const approvedWorn =
    matchingLook && isApprovedMediaPath(matchingLook.modelSharpImage)
      ? matchingLook.modelSharpImage
      : undefined;
  const primarySrc = isApprovedMediaPath(saree.image)
    ? saree.image
    : approvedPackshot ?? approvedWorn ?? saree.image;
  const secondaryWorn =
    approvedWorn && approvedWorn !== primarySrc ? approvedWorn : undefined;
  const primaryViewType = primarySrc === approvedWorn ? "look-model" : "catalogue-card";
  const primaryIsApproved = isApprovedMediaPath(primarySrc);

  return (
    <SubpageLayout eyebrow={saree.category} title={saree.name}>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-5 space-y-4">
          <div
            className="rounded-3xl p-6 flex flex-col items-center justify-center shadow-lg min-h-[380px] relative"
            style={{ background: saree.cardBaseHex }}
          >
            <MediaSlot
              src={primarySrc}
              alt={saree.name}
              material={saree.material}
              skuLabel={saree.id}
              fallbackLabel={saree.name}
              weaveNote={saree.weaveLabel}
              viewType={primaryViewType}
              dark={!primaryIsApproved}
              loading="eager"
              className="h-[340px] w-full max-w-[320px] shadow-md"
              imgClassName="max-h-[520px] w-auto object-contain drop-shadow-2xl"
            />
            {primaryIsApproved ? (
              <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-white/80">
                Synthetic editorial showcase view · {matchingLook ? `Paired in ${matchingLook.name}` : saree.id}
              </p>
            ) : null}
          </div>
          {secondaryWorn ? (
            <div className="rounded-2xl border border-[#15110d]/10 bg-[#faf8f4] p-4 flex items-center gap-4">
              <div className="relative h-28 w-20 shrink-0 rounded-xl bg-white border border-[#15110d]/8 overflow-hidden flex items-center justify-center">
                <MediaSlot
                  src={secondaryWorn}
                  alt={`${saree.name} worn portrait`}
                  material={saree.material}
                  skuLabel={saree.id}
                  fallbackLabel={matchingLook?.name ?? saree.name}
                  viewType="look-model"
                  loading="eager"
                  className="h-full w-full"
                  imgClassName="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8e1b2c]">
                  Worn Look Pairing
                </p>
                <p className="text-sm font-semibold text-[#15110d] mt-0.5">
                  {matchingLook?.name ?? saree.name}
                </p>
                <p className="text-xs text-[#6f685f] mt-1">
                  Same saree garment shown draped full-length (synthetic editorial showcase view).
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="md:col-span-7 space-y-6">
          <div>
            <p className="text-sm font-medium text-[#6f685f]">{saree.weaveLabel}</p>
            <p className="mt-2 text-3xl font-extrabold text-[#8e1b2c]">
              {formatINR(saree.pricePaise)}
            </p>
            <p className="mt-1 text-xs text-[#6f685f]">
              {BRAND.demoDisclosure} · Illustrative demo price
            </p>
          </div>

          <p className="text-base leading-relaxed text-[#15110d]">{saree.description}</p>

          {/* Two-Thread Warp & Weft Breakdown */}
          <div className="rounded-2xl border border-[#15110d]/10 bg-white p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#b8862f]">
              Thread Architecture
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: saree.material.warpHex }}
                />
                <span>Warp thread</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: saree.material.weftHex }}
                />
                <span>Weft thread</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: saree.material.zariHex }}
                />
                <span>Zari tone</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ background: saree.material.borderHex }}
                />
                <span>Border shade</span>
              </div>
            </div>
          </div>

          <SareeDetailActions saree={saree} />

          <div className="pt-2">
            <Link
              href="/#catalogue"
              className="text-sm font-semibold text-[#8e1b2c] underline underline-offset-4"
            >
              Return to all 42 weaves in the arc →
            </Link>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-label="Related weaves" className="mt-14 pt-8 border-t border-[#15110d]/10">
          <h2 className="text-xl font-extrabold tracking-tight">More in {saree.category}</h2>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
            {related.map((item) => {
              const relLook = FULL_LOOKS.find((l) =>
                l.pieces.some((p) => p.id === item.id || (p.kind === "saree" && p.name === item.name))
              );
              const relPack = relLook?.pieces.find(
                (p) => (p.id === item.id || (p.kind === "saree" && p.name === item.name)) && isApprovedMediaPath(p.image),
              )?.image;
              const relWorn =
                relLook && isApprovedMediaPath(relLook.modelSharpImage)
                  ? relLook.modelSharpImage
                  : undefined;
              const relSrc = isApprovedMediaPath(item.image)
                ? item.image
                : relPack ?? relWorn ?? item.image;
              return (
              <Link
                key={item.id}
                href={`/sarees/${item.slug}`}
                className="group rounded-2xl border border-[#15110d]/10 bg-white p-4 transition hover:border-[#b8862f]"
              >
                <div
                  className="h-52 rounded-xl flex items-end justify-center overflow-hidden p-2"
                  style={{ background: item.cardBaseHex }}
                >
                  <MediaSlot
                    src={relSrc}
                    alt={item.name}
                    material={item.material}
                    skuLabel={item.id}
                    fallbackLabel={item.name}
                    weaveNote={item.weaveLabel}
                    viewType={relSrc === relWorn ? "look-model" : "catalogue-card"}
                    dark={!isApprovedMediaPath(relSrc)}
                    className="h-full w-full !rounded-xl !border-0"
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
