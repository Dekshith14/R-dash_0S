import fs from "fs";
import path from "path";
import { PrismaClient, VerificationStatus } from "@prisma/client";

const DATASETS_DIR = path.resolve(process.cwd(), "prisma/datasets");

function parseCsvRows(content: string): Array<Record<string, string>> {
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = parseLine(lines[0]).map((h) => h.replace(/^\uFEFF/, "").trim());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseLine(lines[i]);
    const row: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      row[headers[c]] = vals[c] ?? "";
    }
    rows.push(row);
  }
  return rows;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
}

const BRAND_CANONICAL: Record<string, { name: string; slug: string; isPopular: boolean; country?: string }> = {
  samsung: { name: "Samsung", slug: "samsung", isPopular: true, country: "South Korea" },
  oneplus: { name: "OnePlus", slug: "oneplus", isPopular: true, country: "China" },
  xiaomi: { name: "Xiaomi", slug: "xiaomi", isPopular: true, country: "China" },
  redmi: { name: "Redmi", slug: "redmi", isPopular: true, country: "China" },
  realme: { name: "Realme", slug: "realme", isPopular: true, country: "China" },
  vivo: { name: "Vivo", slug: "vivo", isPopular: true, country: "China" },
  oppo: { name: "Oppo", slug: "oppo", isPopular: true, country: "China" },
  apple: { name: "Apple", slug: "apple", isPopular: true, country: "United States" },
  motorola: { name: "Motorola", slug: "motorola", isPopular: true, country: "United States" },
  nothing: { name: "Nothing", slug: "nothing", isPopular: true, country: "United Kingdom" },
  google: { name: "Google", slug: "google", isPopular: true, country: "United States" },
  poco: { name: "POCO", slug: "poco", isPopular: true, country: "China" },
  iqoo: { name: "iQOO", slug: "iqoo", isPopular: true, country: "China" },
};

function normalizeBrand(raw: string): { name: string; slug: string; isPopular: boolean; country?: string } {
  const clean = raw.trim();
  const key = clean.toLowerCase();
  if (BRAND_CANONICAL[key]) return BRAND_CANONICAL[key];
  return { name: clean, slug: slugify(clean), isPopular: false };
}

function normalizeModelKey(brandSlug: string, name: string): string {
  let clean = name.toLowerCase().trim();
  const prefixes = [
    brandSlug,
    "samsung",
    "oneplus",
    "xiaomi",
    "redmi",
    "realme",
    "vivo",
    "oppo",
    "motorola",
    "moto",
    "nothing",
    "google",
    "poco",
    "iqoo",
    "apple",
    "honor",
    "huawei",
  ];
  for (const p of prefixes) {
    if (clean.startsWith(p + " ")) {
      clean = clean.slice(p.length + 1).trim();
    }
  }
  return `${brandSlug}::${clean.replace(/[^a-z0-9]+/g, "")}`;
}

export async function ingestOpenDatasets(prisma: PrismaClient): Promise<{
  brandsCount: number;
  modelsInserted: number;
  variantsInserted: number;
  specsInserted: number;
}> {
  const googleCsvPath = path.join(DATASETS_DIR, "google_supported_devices.csv");
  const rankingCsvPath = path.join(DATASETS_DIR, "ranking-phones.csv");
  const batteriesCsvPath = path.join(DATASETS_DIR, "phone-batteries.csv");
  const antutuCsvPath = path.join(DATASETS_DIR, "antutu-12-vs-11.csv");

  if (!fs.existsSync(googleCsvPath) || !fs.existsSync(rankingCsvPath)) {
    console.log("Open dataset CSV files not found in prisma/datasets — skipping bulk ingestion.");
    return { brandsCount: 0, modelsInserted: 0, variantsInserted: 0, specsInserted: 0 };
  }

  // 1. Parse InnoReviews datasets (CC BY 4.0)
  const rankingRows = parseCsvRows(fs.readFileSync(rankingCsvPath, "utf8"));
  const batteryRows = fs.existsSync(batteriesCsvPath)
    ? parseCsvRows(fs.readFileSync(batteriesCsvPath, "utf8"))
    : [];
  const antutuRows = fs.existsSync(antutuCsvPath)
    ? parseCsvRows(fs.readFileSync(antutuCsvPath, "utf8"))
    : [];

  const batteryByKey = new Map<string, Record<string, string>>();
  for (const b of batteryRows) {
    const brand = normalizeBrand(b.brand || "");
    if (!brand.slug || !b.name) continue;
    batteryByKey.set(normalizeModelKey(brand.slug, b.name), b);
  }

  const chipsetByKey = new Map<string, string>();
  for (const a of antutuRows) {
    if (!a.chipset || !a.name || !a.brand) continue;
    const brand = normalizeBrand(a.brand);
    chipsetByKey.set(normalizeModelKey(brand.slug, a.name), a.chipset);
  }

  // 2. Parse Google Play Certified Devices CSV (UTF-16LE)
  const googleRows = parseCsvRows(fs.readFileSync(googleCsvPath, "utf16le"));
  const googleGrouped = new Map<
    string,
    {
      brandRaw: string;
      marketingName: string;
      models: Array<{ model: string; device: string }>;
    }
  >();

  for (const row of googleRows) {
    const brand = (row["Retail Branding"] || "").trim();
    const marketing = (row["Marketing Name"] || "").trim();
    const device = (row["Device"] || "").trim();
    const model = (row["Model"] || "").trim();
    if (!brand || !marketing || !model) continue;
    if (!/^(Samsung|OnePlus|Xiaomi|Redmi|POCO|Realme|Vivo|iQOO|Oppo|Motorola|Nothing|Google)$/i.test(brand)) {
      continue;
    }
    if (/(Tab|Watch|TV|Pad|Book|Buds|Glass|Wear|Projector|Box)/i.test(marketing)) {
      continue;
    }
    const bNorm = normalizeBrand(brand);
    const key = normalizeModelKey(bNorm.slug, marketing);
    let entry = googleGrouped.get(key);
    if (!entry) {
      entry = { brandRaw: brand, marketingName: marketing, models: [] };
      googleGrouped.set(key, entry);
    }
    if (!entry.models.some((m) => m.model === model)) {
      entry.models.push({ model, device });
    }
  }

  // 3. Collect unified brands & models
  const brandsToEnsure = new Map<
    string,
    { name: string; slug: string; isPopular: boolean; country?: string }
  >();

  interface PendingDevice {
    brandSlug: string;
    name: string;
    slug: string;
    modelNumber: string;
    releaseYear: number;
    operatingSystem: string;
    chipset: string | null;
    sourceUrl: string;
    repairabilityNotes: string | null;
    variants: Array<{ variantName: string; exactModelCode: string; batteryCapacityMah: number | null }>;
    specs: Array<{ group: string; key: string; value: string; unit?: string; source: string }>;
  }

  const existingModels = await prisma.deviceModel.findMany({
    select: { slug: true, brandId: true, modelNumber: true, brand: { select: { slug: true } } },
  });
  const usedSlugs = new Set(existingModels.map((m) => m.slug));
  const usedBrandModels = new Set(existingModels.map((m) => `${m.brand.slug}::${m.modelNumber.toUpperCase()}`));
  const existingVariantCodes = new Set(
    (await prisma.deviceVariant.findMany({ select: { exactModelCode: true } })).map((v) =>
      v.exactModelCode.toUpperCase(),
    ),
  );

  const pendingDevices = new Map<string, PendingDevice>();

  // Helper to claim unique slug and brand+modelNumber
  const registerModel = (key: string, candidate: PendingDevice) => {
    if (pendingDevices.has(key)) return;
    if (usedSlugs.has(candidate.slug)) return;

    let finalModelNum = candidate.modelNumber;
    const bmKey = `${candidate.brandSlug}::${finalModelNum.toUpperCase()}`;
    if (usedBrandModels.has(bmKey)) {
      finalModelNum = `${candidate.modelNumber}-${candidate.slug.slice(-6)}`.toUpperCase();
    }
    if (usedBrandModels.has(`${candidate.brandSlug}::${finalModelNum.toUpperCase()}`)) {
      return;
    }

    usedSlugs.add(candidate.slug);
    usedBrandModels.add(`${candidate.brandSlug}::${finalModelNum.toUpperCase()}`);
    candidate.modelNumber = finalModelNum;
    pendingDevices.set(key, candidate);
  };

  // Skip already-seeded curated models by matching normalized key
  for (const m of await prisma.deviceModel.findMany({ include: { brand: true } })) {
    pendingDevices.set(normalizeModelKey(m.brand.slug, m.name), {
      brandSlug: m.brand.slug,
      name: m.name,
      slug: m.slug,
      modelNumber: m.modelNumber,
      releaseYear: m.releaseYear,
      operatingSystem: m.operatingSystem,
      chipset: m.chipset,
      sourceUrl: m.sourceUrl || "",
      repairabilityNotes: m.repairabilityNotes,
      variants: [],
      specs: [],
    });
  }

  // 3A. Add InnoReviews models (enriched with Google Play OEM codes + Battery CSV + Antutu SoC CSV)
  for (const r of rankingRows) {
    if (!r.name || !r.brand) continue;
    const b = normalizeBrand(r.brand);
    brandsToEnsure.set(b.slug, b);

    const key = normalizeModelKey(b.slug, r.name);
    if (pendingDevices.has(key)) continue;

    const bat = batteryByKey.get(key);
    const gEntry = googleGrouped.get(key);
    const chipset = chipsetByKey.get(key) || null;
    const yearMatch = (r.release_date || "").match(/^(\d{4})/);
    const releaseYear = yearMatch ? Number(yearMatch[1]) : 2024;
    const batteryMah = bat?.battery_mah ? Number(bat.battery_mah) : null;
    const wiredW = bat?.wired_charging_w ? Number(bat.wired_charging_w) : null;

    const primaryModelCode =
      gEntry?.models[0]?.model ||
      r.name
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 32);

    const slug = slugify(`${b.slug}-${r.name}`);
    const variants: PendingDevice["variants"] = [];
    if (gEntry) {
      for (const gm of gEntry.models.slice(0, 6)) {
        const code = gm.model;
        if (!existingVariantCodes.has(code.toUpperCase())) {
          existingVariantCodes.add(code.toUpperCase());
          variants.push({
            variantName: `${gm.model}${gm.device ? ` (${gm.device})` : ""}`,
            exactModelCode: code,
            batteryCapacityMah: batteryMah && !Number.isNaN(batteryMah) ? batteryMah : null,
          });
        }
      }
    }

    const specs: PendingDevice["specs"] = [];
    if (batteryMah && !Number.isNaN(batteryMah)) {
      specs.push({ group: "Battery", key: "Rated Capacity", value: String(batteryMah), unit: "mAh", source: bat!.url || r.url });
    }
    if (wiredW && !Number.isNaN(wiredW)) {
      specs.push({ group: "Battery", key: "Max Wired Charging", value: `${wiredW}W`, source: bat!.url || r.url });
    }
    if (bat?.weight_g) {
      specs.push({ group: "Hardware", key: "Weight", value: bat.weight_g, unit: "g", source: bat.url || r.url });
    }
    if (bat?.thickness_mm) {
      specs.push({ group: "Hardware", key: "Thickness", value: bat.thickness_mm, unit: "mm", source: bat.url || r.url });
    }
    if (chipset) {
      specs.push({ group: "Hardware", key: "Processor (SoC)", value: chipset, source: r.url });
    }

    registerModel(key, {
      brandSlug: b.slug,
      name: r.name,
      slug,
      modelNumber: primaryModelCode,
      releaseYear: Number.isNaN(releaseYear) ? 2024 : releaseYear,
      operatingSystem: b.slug === "apple" ? "iOS" : "Android",
      chipset,
      sourceUrl: r.url || "https://innoreviews.com/data",
      repairabilityNotes: null,
      variants,
      specs,
    });
  }

  // 3B. Add remaining official Google Play certified Android models
  for (const [key, gEntry] of googleGrouped.entries()) {
    const b = normalizeBrand(gEntry.brandRaw);
    brandsToEnsure.set(b.slug, b);
    if (pendingDevices.has(key)) continue;

    const bat = batteryByKey.get(key);
    const chipset = chipsetByKey.get(key) || null;
    const batteryMah = bat?.battery_mah ? Number(bat.battery_mah) : null;
    const primaryModel = gEntry.models[0];
    const slug = slugify(`${b.slug}-${gEntry.marketingName}-${primaryModel.model}`);

    const variants: PendingDevice["variants"] = [];
    for (const gm of gEntry.models.slice(0, 6)) {
      if (!existingVariantCodes.has(gm.model.toUpperCase())) {
        existingVariantCodes.add(gm.model.toUpperCase());
        variants.push({
          variantName: `${gm.model}${gm.device ? ` (${gm.device})` : ""}`,
          exactModelCode: gm.model,
          batteryCapacityMah: batteryMah && !Number.isNaN(batteryMah) ? batteryMah : null,
        });
      }
    }

    const specs: PendingDevice["specs"] = [
      {
        group: "Identity",
        key: "Google Certified Codename",
        value: primaryModel.device || primaryModel.model,
        source: "https://storage.googleapis.com/play_public/supported_devices.csv",
      },
    ];
    if (batteryMah && !Number.isNaN(batteryMah)) {
      specs.push({
        group: "Battery",
        key: "Rated Capacity",
        value: String(batteryMah),
        unit: "mAh",
        source: bat?.url || "InnoReviews Open Data",
      });
    }

    registerModel(key, {
      brandSlug: b.slug,
      name: gEntry.marketingName,
      slug,
      modelNumber: primaryModel.model,
      releaseYear: bat?.launch_year ? Number(bat.launch_year) : 2023,
      operatingSystem: "Android",
      chipset,
      sourceUrl: "https://storage.googleapis.com/play_public/supported_devices.csv",
      repairabilityNotes: null,
      variants,
      specs,
    });
  }

  // 4. Bulk insert Brands
  await prisma.deviceBrand.createMany({
    data: Array.from(brandsToEnsure.values()),
    skipDuplicates: true,
  });

  const allBrands = await prisma.deviceBrand.findMany();
  const brandIdBySlug = new Map(allBrands.map((b) => [b.slug, b.id]));

  // Filter strictly to newly added models (exclude already existing slugs)
  const existingSlugSet = new Set(existingModels.map((m) => m.slug));
  const newDevices = Array.from(pendingDevices.values()).filter(
    (d) => !existingSlugSet.has(d.slug) && brandIdBySlug.has(d.brandSlug),
  );

  // 5. Bulk insert DeviceModels in chunks of 500
  const CHUNK = 500;
  let modelsInserted = 0;
  for (let i = 0; i < newDevices.length; i += CHUNK) {
    const batch = newDevices.slice(i, i + CHUNK);
    const res = await prisma.deviceModel.createMany({
      data: batch.map((d) => ({
        brandId: brandIdBySlug.get(d.brandSlug)!,
        name: d.name,
        slug: d.slug,
        modelNumber: d.modelNumber,
        releaseYear: d.releaseYear,
        operatingSystem: d.operatingSystem,
        chipset: d.chipset,
        sourceUrl: d.sourceUrl,
        repairabilityNotes: d.repairabilityNotes,
        verificationStatus: VerificationStatus.PUBLISHED,
      })),
      skipDuplicates: true,
    });
    modelsInserted += res.count;
  }

  // Lookup inserted model IDs by slug
  const modelIdBySlug = new Map(
    (await prisma.deviceModel.findMany({ select: { id: true, slug: true } })).map((m) => [
      m.slug,
      m.id,
    ]),
  );

  // 6. Bulk insert Variants & Specifications
  const variantRows: Array<{
    deviceModelId: string;
    variantName: string;
    exactModelCode: string;
    batteryCapacityMah: number | null;
  }> = [];
  const specRows: Array<{
    deviceModelId: string;
    group: string;
    key: string;
    value: string;
    unit: string | null;
    source: string;
    isVerified: boolean;
  }> = [];

  for (const d of newDevices) {
    const modelId = modelIdBySlug.get(d.slug);
    if (!modelId) continue;
    for (const v of d.variants) {
      variantRows.push({
        deviceModelId: modelId,
        variantName: v.variantName,
        exactModelCode: v.exactModelCode,
        batteryCapacityMah: v.batteryCapacityMah,
      });
    }
    for (const s of d.specs) {
      specRows.push({
        deviceModelId: modelId,
        group: s.group,
        key: s.key,
        value: s.value,
        unit: s.unit ?? null,
        source: s.source,
        isVerified: true,
      });
    }
  }

  let variantsInserted = 0;
  for (let i = 0; i < variantRows.length; i += CHUNK) {
    const res = await prisma.deviceVariant.createMany({
      data: variantRows.slice(i, i + CHUNK),
      skipDuplicates: true,
    });
    variantsInserted += res.count;
  }

  let specsInserted = 0;
  for (let i = 0; i < specRows.length; i += CHUNK) {
    const res = await prisma.deviceSpecification.createMany({
      data: specRows.slice(i, i + CHUNK),
      skipDuplicates: true,
    });
    specsInserted += res.count;
  }

  // 7. Attach real iFixit exterior and teardown photos to matching models
  const ifixitPath = path.join(DATASETS_DIR, "ifixit_images.json");
  if (fs.existsSync(ifixitPath)) {
    const rawIfixit = fs.readFileSync(ifixitPath, "utf8").replace(/^\uFEFF/, "");
    const ifixitItems = JSON.parse(rawIfixit) as Array<{
      slug: string;
      ifixitTitle: string;
      exteriorUrl: string | null;
      teardownUrl: string | null;
    }>;

    const allModels = await prisma.deviceModel.findMany({
      include: { brand: true },
    });

    await prisma.deviceImage.deleteMany({
      where: { attribution: "iFixit Public Device & Teardown Catalog" },
    });

    const imageRows: Array<{
      deviceModelId: string;
      url: string;
      altText: string;
      imageType: string;
      isVerified: boolean;
      attribution: string;
    }> = [];

    for (const item of ifixitItems) {
      const targetNorm = item.ifixitTitle.toLowerCase().replace(/[^a-z0-9]+/g, "");
      const matched = allModels.filter((m) => {
        if (m.slug === item.slug) return true;
        const fullNorm = `${m.brand.name} ${m.name}`.toLowerCase().replace(/[^a-z0-9]+/g, "");
        const nameNorm = m.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
        return fullNorm === targetNorm || nameNorm === targetNorm;
      });

      for (const m of matched) {
        if (item.exteriorUrl) {
          imageRows.push({
            deviceModelId: m.id,
            url: item.exteriorUrl,
            altText: `${m.brand.name} ${m.name}`,
            imageType: "exterior",
            isVerified: true,
            attribution: "iFixit Public Device & Teardown Catalog",
          });
        }
        if (item.teardownUrl) {
          imageRows.push({
            deviceModelId: m.id,
            url: item.teardownUrl,
            altText: `${m.brand.name} ${m.name} internal teardown reference`,
            imageType: "teardown",
            isVerified: true,
            attribution: "iFixit Public Device & Teardown Catalog",
          });
        }
      }
    }

    if (imageRows.length > 0) {
      await prisma.deviceImage.createMany({ data: imageRows });
    }
  }

  return {
    brandsCount: allBrands.length,
    modelsInserted,
    variantsInserted,
    specsInserted,
  };
}
