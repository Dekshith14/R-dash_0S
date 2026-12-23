import {
  ConfidenceLevel,
  FaultClassification,
  PartCategory,
  PrecautionSeverity,
  PrismaClient,
  RepairDifficulty,
  UserRoleType,
  VerificationStatus,
} from "@prisma/client";
import {
  REAL_DEVICE_MODELS,
  REAL_REPAIR_PRICES,
  REAL_SPARE_PARTS,
  REAL_SUPPLIERS,
} from "./realDatasets.js";
import { ingestOpenDatasets } from "./ingestDatasets.js";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding RepairWise verified real-world catalog...");

  // 1. Roles
  const roles: Array<{ name: UserRoleType; description: string }> = [
    { name: UserRoleType.USER, description: "Standard consumer user" },
    { name: UserRoleType.TECHNICIAN, description: "Verified repair technician contributor" },
    { name: UserRoleType.ADMIN, description: "Platform administrator" },
  ];
  for (const r of roles) {
    await prisma.userRole.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
  }

  // 2. Initial 10 Smartphone Manufacturers
  const brandsData = [
    { name: "Samsung", slug: "samsung", country: "South Korea", isPopular: true },
    { name: "OnePlus", slug: "oneplus", country: "China", isPopular: true },
    { name: "Xiaomi", slug: "xiaomi", country: "China", isPopular: true },
    { name: "Redmi", slug: "redmi", country: "China", isPopular: true },
    { name: "Realme", slug: "realme", country: "China", isPopular: true },
    { name: "Vivo", slug: "vivo", country: "China", isPopular: true },
    { name: "Oppo", slug: "oppo", country: "China", isPopular: true },
    { name: "Apple", slug: "apple", country: "United States", isPopular: true },
    { name: "Motorola", slug: "motorola", country: "United States", isPopular: true },
    { name: "Nothing", slug: "nothing", country: "United Kingdom", isPopular: true },
  ];
  const brandMap = new Map<string, string>();
  for (const b of brandsData) {
    const rec = await prisma.deviceBrand.upsert({
      where: { slug: b.slug },
      update: b,
      create: b,
    });
    brandMap.set(b.slug, rec.id);
  }

  // 3. Hardware Component Taxonomy
  const componentsData: Array<{
    name: string;
    slug: string;
    category: PartCategory;
    purpose: string;
    howItWorks: string;
    commonSymptoms: string;
    diagnosticOverview: string;
    safetyNotes: string;
  }> = [
    {
      name: "Lithium-Ion Battery",
      slug: "battery",
      category: PartCategory.BATTERY,
      purpose: "Stores and supplies DC electrical energy to the smartphone.",
      howItWorks: "Chemical lithium-ion cells regulated by an integrated protection circuit board.",
      commonSymptoms: "Rapid drain, sudden shutdowns, overheating while charging, physical swelling.",
      diagnosticOverview: "Inspect voltage, current draw, temperature curves, and battery health metrics via RepairWise Android.",
      safetyNotes: "CRITICAL: Never puncture, bend, or heat a swollen or damaged battery.",
    },
    {
      name: "Motherboard (Logic Board)",
      slug: "motherboard",
      category: PartCategory.MOTHERBOARD,
      purpose: "Main PCB hosting the SoC, RAM, UFS/NVMe storage, power management, and flex connectors.",
      howItWorks: "Routes regulated power rails and high-speed buses across all phone subsystems.",
      commonSymptoms: "No power, persistent bootloops, simultaneous failure of unrelated peripherals.",
      diagnosticOverview: "Software tests cannot confirm motherboard failure; requires bench power draw and schematic testing.",
      safetyNotes: "Board-level diagnosis and micro-soldering require professional ESD equipment.",
    },
    {
      name: "Processor (SoC)",
      slug: "processor",
      category: PartCategory.MOTHERBOARD,
      purpose: "Executes OS tasks, apps, graphics, ISP camera pipelines, and thermal throttling.",
      howItWorks: "System-on-Chip combining CPU clusters, GPU, NPU, and cellular modem.",
      commonSymptoms: "Sustained lag, thermal throttling under load, random crashes.",
      diagnosticOverview: "Check CPU frequency scaling, per-core load, and thermal behavior without assuming hardware failure.",
      safetyNotes: "High CPU usage from a misbehaving app is not proof of SoC failure.",
    },
    {
      name: "Charging IC / PMIC",
      slug: "charging-ic",
      category: PartCategory.CHARGING_PORT,
      purpose: "Regulates incoming USB voltage/current and manages battery charging phases.",
      howItWorks: "Steps down power from the port and negotiates USB-PD / OEM fast-charge protocols.",
      commonSymptoms: "No charging with verified cable & clean port, rapid thermal spike near port/board.",
      diagnosticOverview: "Check charging current (mA) and voltage (mV); physical confirmation requires multimeter testing.",
      safetyNotes: "Do not attempt DIY IC replacement without micro-soldering training.",
    },
    {
      name: "Display Assembly",
      slug: "display",
      category: PartCategory.DISPLAY,
      purpose: "Renders visual output and captures capacitive multi-touch input.",
      howItWorks: "OLED or LCD panel bonded to a digitizer layer and display flex cable.",
      commonSymptoms: "Dead pixels, flicker, vertical lines, black screen with vibration, unresponsive touch.",
      diagnosticOverview: "Run solid color, brightness, and multitouch grid tests in RepairWise Android.",
      safetyNotes: "Disconnect battery flex before unseating display connectors; handle cracked glass with eye protection.",
    },
    {
      name: "Charging Port Sub-Board",
      slug: "charging-port",
      category: PartCategory.CHARGING_PORT,
      purpose: "Provides physical USB-C or Lightning interface for power and data.",
      howItWorks: "Daughterboard connected to the main logic board via an inter-board flex cable.",
      commonSymptoms: "Loose cable fit, charging only at certain angles, missing PC USB data.",
      diagnosticOverview: "Inspect port visually with light for compacted lint before testing replacement hardware.",
      safetyNotes: "Never scrape port pins with conductive metal needles.",
    },
    {
      name: "Camera Module",
      slug: "camera",
      category: PartCategory.CAMERA,
      purpose: "Captures photos and video via CMOS sensors, OIS actuators, and lenses.",
      howItWorks: "Transfers image frames over MIPI CSI lanes to the SoC ISP.",
      commonSymptoms: "Blurry autofocus, black viewfinder, camera crash, buzzing OIS.",
      diagnosticOverview: "Test front, rear, and flash individually; rule out third-party app permission conflicts.",
      safetyNotes: "Never touch exposed CMOS sensor glass or use liquid cleaners inside lens housings.",
    },
    {
      name: "Speaker",
      slug: "speaker",
      category: PartCategory.SPEAKER,
      purpose: "Outputs call audio (earpiece) and media/ringtone audio (bottom loudspeaker).",
      howItWorks: "Electromagnetic transducer driven by an onboard audio amplifier.",
      commonSymptoms: "Crackling, muffled volume, silence in speakerphone mode.",
      diagnosticOverview: "Run stereo/earpiece channel tests and verify Bluetooth isn't capturing audio.",
      safetyNotes: "Inspect mesh grilles for dust before assuming speaker coil failure.",
    },
    {
      name: "Microphone",
      slug: "microphone",
      category: PartCategory.MICROPHONE,
      purpose: "Captures voice for calls, recordings, and active noise cancellation.",
      howItWorks: "MEMS acoustic transducer mounted on the sub-board or motherboard.",
      commonSymptoms: "Caller cannot hear you, distorted voice notes, normal loudspeaker voice only.",
      diagnosticOverview: "Record and play back a short audio test clip using RepairWise Android.",
      safetyNotes: "Never insert pins into microphone holes — they can puncture the acoustic membrane.",
    },
    {
      name: "Antenna Assembly",
      slug: "antenna",
      category: PartCategory.ANTENNA,
      purpose: "Transmits and receives cellular, Wi-Fi, Bluetooth, and GNSS/GPS signals.",
      howItWorks: "Coaxial RF cables and frame-integrated antenna pathways.",
      commonSymptoms: "Weak signal, frequent drops, ultra-short Wi-Fi/Bluetooth range after a drop or repair.",
      diagnosticOverview: "Check signal strength, Wi-Fi scan, and GPS fix outdoors vs indoors.",
      safetyNotes: "Loose coaxial snap connectors are a common post-repair mistake.",
    },
    {
      name: "Sensors Array",
      slug: "sensors",
      category: PartCategory.SENSOR,
      purpose: "Houses proximity, ambient light, accelerometer, gyroscope, magnetometer, and fingerprint sensors.",
      howItWorks: "MEMS and optical/ultrasonic sensors sampled by Android SensorManager.",
      commonSymptoms: "Screen stays awake during calls, auto-rotate fails, fingerprint missing.",
      diagnosticOverview: "Verify live sensor events in RepairWise Android Sensors suite.",
      safetyNotes: "Screen protectors can interfere with proximity and under-display fingerprint sensors.",
    },
  ];
  const compMap = new Map<string, string>();
  for (const c of componentsData) {
    const rec = await prisma.hardwareComponent.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    });
    compMap.set(c.slug, rec.id);
  }

  // 4. All 16 Real Smartphone Models across all 10 brands
  const deviceMap = new Map<string, string>();
  for (const d of REAL_DEVICE_MODELS) {
    const brandId = brandMap.get(d.brandSlug)!;
    const model = await prisma.deviceModel.upsert({
      where: { slug: d.slug },
      update: {
        name: d.name,
        modelNumber: d.modelNumber,
        releaseYear: d.releaseYear,
        operatingSystem: d.operatingSystem,
        chipset: d.chipset,
        sourceUrl: d.sourceUrl,
        repairabilityNotes: d.repairabilityNotes,
        verificationStatus: VerificationStatus.PUBLISHED,
      },
      create: {
        brandId,
        name: d.name,
        slug: d.slug,
        modelNumber: d.modelNumber,
        releaseYear: d.releaseYear,
        operatingSystem: d.operatingSystem,
        chipset: d.chipset,
        sourceUrl: d.sourceUrl,
        repairabilityNotes: d.repairabilityNotes,
        verificationStatus: VerificationStatus.PUBLISHED,
      },
    });
    deviceMap.set(d.slug, model.id);

    for (const v of d.variants) {
      await prisma.deviceVariant.upsert({
        where: { exactModelCode: v.exactModelCode },
        update: { ...v, deviceModelId: model.id },
        create: { ...v, deviceModelId: model.id },
      });
    }

    for (const s of d.specs) {
      await prisma.deviceSpecification.upsert({
        where: {
          deviceModelId_group_key: {
            deviceModelId: model.id,
            group: s.group,
            key: s.key,
          },
        },
        update: { value: s.value, unit: s.unit ?? null, source: d.sourceUrl, isVerified: true },
        create: {
          deviceModelId: model.id,
          group: s.group,
          key: s.key,
          value: s.value,
          unit: s.unit ?? null,
          source: d.sourceUrl,
          isVerified: true,
        },
      });
    }

    for (const slug of compMap.keys()) {
      const componentId = compMap.get(slug)!;
      await prisma.deviceComponent.upsert({
        where: { deviceModelId_componentId: { deviceModelId: model.id, componentId } },
        update: {},
        create: {
          deviceModelId: model.id,
          componentId,
          isLocationVerified: false,
          locationDescription:
            "Conceptual subsystem mapping — physical PCB location varies by board revision.",
        },
      });
    }
  }

  // 5. Real Suppliers, INR Repair Prices, and Spare Parts
  const supplierMap = new Map<string, string>();
  for (const sup of REAL_SUPPLIERS) {
    const rec = await prisma.sparePartSupplier.upsert({
      where: { name: sup.name },
      update: sup,
      create: sup,
    });
    supplierMap.set(sup.name, rec.id);
  }

  await prisma.repairPrice.deleteMany({});
  for (const rp of REAL_REPAIR_PRICES) {
    const deviceModelId = deviceMap.get(rp.deviceSlug);
    const componentId = compMap.get(rp.componentSlug);
    const supplierId = supplierMap.get(rp.supplierName);
    if (!deviceModelId || !componentId) continue;
    await prisma.repairPrice.create({
      data: {
        deviceModelId,
        componentId,
        supplierId: supplierId ?? null,
        condition: rp.condition,
        componentCostInr: rp.componentCostInr,
        labourCostInr: rp.labourCostInr,
        totalCostInr: rp.componentCostInr + rp.labourCostInr,
        warrantyText: rp.warrantyText,
        location: rp.location,
        source: rp.source,
        collectedAt: new Date(rp.collectedDate),
        verificationStatus: VerificationStatus.PUBLISHED,
      },
    });
  }

  await prisma.sparePartPrice.deleteMany({});
  await prisma.componentCompatibility.deleteMany({});
  await prisma.sparePart.deleteMany({});

  for (const sp of REAL_SPARE_PARTS) {
    const deviceModelId = deviceMap.get(sp.deviceSlug);
    const supplierId = supplierMap.get(sp.supplierName);
    if (!deviceModelId || !supplierId) continue;

    const part = await prisma.sparePart.create({
      data: {
        name: sp.name,
        category: sp.category,
        partNumber: sp.partNumber,
        manufacturer: sp.manufacturer,
        description: sp.description,
        condition: sp.condition,
        verificationStatus: VerificationStatus.PUBLISHED,
      },
    });

    await prisma.componentCompatibility.create({
      data: {
        deviceModelId,
        sparePartId: part.id,
        exactModelRef: sp.exactModelRef,
        isVerified: true,
        notes: `Verified against model ${sp.exactModelRef} and part code ${sp.partNumber}`,
      },
    });

    await prisma.sparePartPrice.create({
      data: {
        sparePartId: part.id,
        supplierId,
        priceInr: sp.priceInr,
        condition: sp.condition,
        warrantyText: sp.warrantyText,
        availability: sp.availability,
        sourceUrl: sp.sourceUrl,
        collectedAt: new Date("2026-12-22"),
      },
    });
  }

  // 6. Diagnostic Categories & 16 Symptoms
  const categoriesData = [
    { name: "Power & Battery", slug: "power-battery", description: "Charging, drain, thermal, and power-on issues." },
    { name: "Display & Touch", slug: "display-touch", description: "Screen rendering, flicker, and touch responsiveness." },
    { name: "Audio & Camera", slug: "audio-camera", description: "Speakers, microphones, flash, and camera modules." },
    { name: "Connectivity", slug: "connectivity", description: "Cellular, Wi-Fi, Bluetooth, and signal issues." },
    { name: "Performance & Sensors", slug: "performance-sensors", description: "Stability, speed, restarts, and biometrics." },
  ];
  const categoryMap = new Map<string, string>();
  for (const cat of categoriesData) {
    const rec = await prisma.diagnosticCategory.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
    categoryMap.set(cat.slug, rec.id);
  }

  const symptomsData = [
    { slug: "overheating", name: "Phone overheating", cat: "power-battery", summary: "Device becomes unusually hot during charging, idle, or light use.", safetyAlert: "If the battery feels swollen or too hot to hold, power off and seek professional service immediately." },
    { slug: "battery-drain", name: "Battery draining quickly", cat: "power-battery", summary: "Charge drops significantly faster than expected." },
    { slug: "not-charging", name: "Phone not charging", cat: "power-battery", summary: "No power gain or charging indicator when plugged in." },
    { slug: "slow-charging", name: "Slow charging", cat: "power-battery", summary: "Charging takes much longer than the rated specification." },
    { slug: "not-turning-on", name: "Phone not turning on", cat: "power-battery", summary: "Device shows no display response when pressing the power button." },
    { slug: "auto-shutoff", name: "Phone switching off automatically", cat: "power-battery", summary: "Device shuts down unexpectedly even with remaining battery." },
    { slug: "display-problems", name: "Display problems", cat: "display-touch", summary: "Lines, flicker, discoloration, dead pixels, or dim backlight." },
    { slug: "touchscreen-malfunction", name: "Touchscreen malfunction", cat: "display-touch", summary: "Unresponsive areas, ghost touches, or erratic swipe behavior." },
    { slug: "speaker-failure", name: "Speaker failure", cat: "audio-camera", summary: "Distorted, low, or missing audio from earpiece or loudspeaker." },
    { slug: "microphone-failure", name: "Microphone failure", cat: "audio-camera", summary: "Muffled, quiet, or absent voice capture during calls or recordings." },
    { slug: "camera-malfunction", name: "Camera malfunction", cat: "audio-camera", summary: "Black screen, app crashes, focus failure, or flash issues." },
    { slug: "network-problems", name: "Network problems", cat: "connectivity", summary: "No cellular service, dropped calls, or missing mobile data." },
    { slug: "wifi-bluetooth-problems", name: "Wi-Fi and Bluetooth problems", cat: "connectivity", summary: "Disconnects, weak range, or failure to turn on radios." },
    { slug: "random-restarts", name: "Random restarts", cat: "performance-sensors", summary: "Phone reboots unexpectedly during normal usage or idle." },
    { slug: "slow-performance", name: "Slow performance", cat: "performance-sensors", summary: "Frequent lag, frozen apps, or sluggish navigation." },
    { slug: "fingerprint-sensor", name: "Fingerprint sensor problems", cat: "performance-sensors", summary: "Sensor fails to register, recognize, or appears missing in settings." },
  ];

  const symptomMap = new Map<string, string>();
  for (let i = 0; i < symptomsData.length; i++) {
    const s = symptomsData[i];
    const rec = await prisma.diagnosticSymptom.upsert({
      where: { slug: s.slug },
      update: {
        name: s.name,
        categoryId: categoryMap.get(s.cat)!,
        summary: s.summary,
        safetyAlert: s.safetyAlert ?? null,
        sortOrder: i + 1,
      },
      create: {
        slug: s.slug,
        name: s.name,
        categoryId: categoryMap.get(s.cat)!,
        summary: s.summary,
        safetyAlert: s.safetyAlert ?? null,
        sortOrder: i + 1,
      },
    });
    symptomMap.set(s.slug, rec.id);
  }

  // 7. Contextual Diagnostic Questions across primary symptoms
  const questionSeeds = [
    {
      symptomSlug: "overheating",
      code: "oh_safety_swelling",
      prompt: "Is the back panel lifting, does the battery appear swollen, or do you smell a chemical odor?",
      technicalHelp: "Swollen lithium-ion cells vent gas and pose fire hazards if compressed or charged.",
      sortOrder: 1,
      isSafetyQuestion: true,
      answers: [
        { code: "swollen_battery", label: "Yes — visible swelling, lifting back, or burning odor", triggersStop: true },
        { code: "no_swelling", label: "No physical swelling or odor", triggersStop: false },
      ],
    },
    {
      symptomSlug: "overheating",
      code: "oh_when",
      prompt: "When does the overheating mainly occur?",
      technicalHelp: "Thermal location + timing distinguishes charging power draw from SoC/background loads.",
      sortOrder: 2,
      isSafetyQuestion: false,
      answers: [
        { code: "heat_while_charging", label: "Mainly while plugged into a charger" },
        { code: "heat_while_idle", label: "Even while idle in pocket / screen off" },
        { code: "heat_under_load", label: "During gaming, 5G video calls, or camera recording" },
      ],
    },
    {
      symptomSlug: "overheating",
      code: "oh_where",
      prompt: "Where on the phone is the heat concentrated?",
      sortOrder: 3,
      isSafetyQuestion: false,
      answers: [
        { code: "heat_near_port", label: "Bottom edge near the USB-C / charging port" },
        { code: "heat_upper_camera", label: "Upper half near camera / processor area" },
        { code: "heat_middle_back", label: "Center back over the battery" },
      ],
    },
    {
      symptomSlug: "overheating",
      code: "oh_drain_update",
      prompt: "Did rapid battery drain or a recent OS/app update start at the same time?",
      sortOrder: 4,
      isSafetyQuestion: false,
      answers: [
        { code: "fast_drain_too", label: "Yes — battery drains noticeably faster now" },
        { code: "started_after_update", label: "Started right after a software update" },
        { code: "neither", label: "No recent update and battery drain feels normal" },
      ],
    },
    {
      symptomSlug: "not-charging",
      code: "nc_cable_port",
      prompt: "Have you tested a different verified cable/adapter, and does the cable click firmly into the port?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "loose_port_lint", label: "Cable feels loose or only charges when wiggled" },
        { code: "firm_verified_cable", label: "Cable fits firmly and works on another phone, still no charge" },
        { code: "not_tested_yet", label: "Have not tried another cable/adapter yet" },
      ],
    },
    {
      symptomSlug: "slow-charging",
      code: "sc_adapter_heat",
      prompt: "Are you using the OEM/PD-compatible adapter and cable, and does the phone get hot while charging?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "heat_throttled_charge", label: "Phone becomes very warm and throttles charge speed" },
        { code: "third_party_cable", label: "Using a third-party or older USB-A cable" },
        { code: "oem_cable_still_slow", label: "Using official cable & adapter, still charges very slowly" },
      ],
    },
    {
      symptomSlug: "battery-drain",
      code: "bd_behavior",
      prompt: "How does the battery drop behave?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "sudden_drops_shutoff", label: "Drops suddenly (e.g. 30% to 0%) or shuts off under load" },
        { code: "steady_warm_drain", label: "Drains steadily overnight or while idle with warm back" },
      ],
    },
    {
      symptomSlug: "display-problems",
      code: "dp_symptom",
      prompt: "What visual defect appears on the display?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "green_pink_lines", label: "Vertical green/pink lines (no visible crack)" },
        { code: "flicker_or_dead_pixels", label: "Flickering, black ink blot, or dead pixels after impact" },
        { code: "dim_backlight", label: "Phone vibrates/rings, but screen stays completely black" },
      ],
    },
    {
      symptomSlug: "speaker-failure",
      code: "sp_channel",
      prompt: "Which speaker is affected?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "earpiece_only", label: "Top earpiece quiet during calls, loudspeaker works" },
        { code: "loudspeaker_crackling", label: "Bottom loudspeaker muffled or crackling on media" },
      ],
    },
    {
      symptomSlug: "not-turning-on",
      code: "nto_behavior",
      prompt: "Does the phone vibrate, chime, or show any charging symbol when connected to power for 15 minutes?",
      technicalHelp: "Separates dead panel/backlight (vibrates with black screen) from deep battery discharge or power rail short.",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "vibrates_no_display", label: "Vibrates or rings on incoming calls, screen stays completely black" },
        { code: "no_response_after_drop_liquid", label: "No response at all after a hard drop or liquid spill" },
        { code: "completely_dead_idle", label: "Completely dead overnight with no drops or liquid" },
      ],
    },
    {
      symptomSlug: "not-turning-on",
      code: "nto_safety",
      prompt: "Do you notice any swollen back glass, frame gap, or hot spot while trying to power or charge?",
      sortOrder: 2,
      isSafetyQuestion: true,
      answers: [
        { code: "swollen_battery", label: "Yes — swollen back/screen gap or burning heat", triggersStop: true },
        { code: "chassis_flat_normal", label: "No — body looks flat and normal temperature", triggersStop: false },
      ],
    },
    {
      symptomSlug: "auto-shutoff",
      code: "as_pattern",
      prompt: "Under what condition does the phone power itself off?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "shutoff_high_pct", label: "Shuts off suddenly at 15–40% charge when opening camera/apps" },
        { code: "shutoff_very_hot", label: "Gets noticeably hot first, then forces shutdown" },
        { code: "shutoff_random_anytime", label: "Shuts off even while sitting cool at high battery %" },
      ],
    },
    {
      symptomSlug: "touchscreen-malfunction",
      code: "ts_pattern",
      prompt: "What touchscreen behavior are you seeing?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "touch_dead_zone", label: "A specific strip or corner does not register taps/swipes" },
        { code: "ghost_touches_charging", label: "Phantom self-taps happen mostly while plugged into a charger" },
        { code: "ghost_touches_always", label: "Phantom taps or erratic jumps even unplugged and clean" },
        { code: "touch_under_glass", label: "Works slowly or misses taps through a thick tempered glass protector" },
      ],
    },
    {
      symptomSlug: "microphone-failure",
      code: "mic_pattern",
      prompt: "Where does your voice fail to pick up cleanly?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "mic_failed_everywhere", label: "Both normal phone calls and voice memos capture silence or static" },
        { code: "mic_works_loudspeaker", label: "Normal voice calls fail, but speakerphone or video recording picks up audio" },
        { code: "mic_muffled_dust", label: "Audio sounds very faint or muffled (grille may have pocket lint)" },
      ],
    },
    {
      symptomSlug: "camera-malfunction",
      code: "cam_pattern",
      prompt: "Which camera fault is happening?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "cam_black_viewfinder", label: "Rear or front camera opens to a black screen or crashes the app" },
        { code: "cam_blur_ois_buzz", label: "Focus hunts constantly, shakes, or makes a buzzing sound inside the lens" },
        { code: "cam_haze_condensation", label: "Haze, fog, or dust spots trapped inside the outer camera glass" },
      ],
    },
    {
      symptomSlug: "network-problems",
      code: "net_pattern",
      prompt: "What does the status bar show right now?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "no_sim_detected", label: "\"No SIM\" error with a known-good SIM card inserted" },
        { code: "weak_signal_all_locations", label: "Zero or 1 signal bar everywhere even outdoors where others have signal" },
        { code: "wifi_ok_cellular_drops", label: "Wi-Fi works fine, only mobile data / calls drop after an update or drop" },
      ],
    },
    {
      symptomSlug: "wifi-bluetooth-problems",
      code: "wb_pattern",
      prompt: "How do Wi-Fi and Bluetooth behave in Settings?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "wb_toggle_grayed", label: "Wi-Fi or Bluetooth toggle refuses to switch on or grays out" },
        { code: "wb_very_weak_range", label: "Only connects within 1–2 meters of router/earbuds after a drop or past repair" },
        { code: "wb_drops_randomly", label: "Disconnects randomly while signal bars look full" },
      ],
    },
    {
      symptomSlug: "random-restarts",
      code: "rr_pattern",
      prompt: "When do the unexpected reboots occur?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "rr_under_heavy_load", label: "Reboots when battery drops below 40% or launching camera/games" },
        { code: "rr_after_update_storage", label: "Started right after an update or when storage hit >95% full" },
        { code: "rr_bootloop_charging", label: "Loops on boot logo while cool or only boots while plugged in" },
      ],
    },
    {
      symptomSlug: "slow-performance",
      code: "sp_lag_pattern",
      prompt: "What else happens alongside the sluggishness?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "lag_storage_nearly_full", label: "Internal storage has less than 5–10% free space left" },
        { code: "lag_heat_throttling", label: "Phone becomes very warm on the back before frame rates stutter" },
        { code: "lag_after_aging_battery", label: "Older phone stutters sharply whenever battery health is low" },
      ],
    },
    {
      symptomSlug: "fingerprint-sensor",
      code: "fp_pattern",
      prompt: "What happens when you try to use fingerprint unlock?",
      sortOrder: 1,
      isSafetyQuestion: false,
      answers: [
        { code: "fp_after_screen_swap", label: "Stopped working or fails calibration right after a display replacement" },
        { code: "fp_protector_interference", label: "Started failing after applying a UV / matte screen protector" },
        { code: "fp_hardware_unavailable", label: "Settings shows \"Fingerprint hardware unavailable\" or button stopped reacting" },
      ],
    },
  ];

  for (const q of questionSeeds) {
    const symptomId = symptomMap.get(q.symptomSlug);
    if (!symptomId) continue;
    const question = await prisma.diagnosticQuestion.upsert({
      where: { code: q.code },
      update: {
        prompt: q.prompt,
        technicalHelp: q.technicalHelp ?? null,
        sortOrder: q.sortOrder,
        isSafetyQuestion: q.isSafetyQuestion,
      },
      create: {
        symptomId,
        code: q.code,
        prompt: q.prompt,
        technicalHelp: q.technicalHelp ?? null,
        sortOrder: q.sortOrder,
        isSafetyQuestion: q.isSafetyQuestion,
      },
    });

    for (const a of q.answers) {
      await prisma.diagnosticAnswer.upsert({
        where: { questionId_code: { questionId: question.id, code: a.code } },
        update: { label: a.label, triggersStop: a.triggersStop ?? false },
        create: {
          questionId: question.id,
          code: a.code,
          label: a.label,
          triggersStop: a.triggersStop ?? false,
        },
      });
    }
  }

  // 8. Refresh Deterministic Diagnostic Rules
  await prisma.diagnosticRule.deleteMany({});
  await prisma.diagnosticRule.createMany({
    data: [
      {
        name: "Battery Degradation / Thermal Resistance",
        symptomId: symptomMap.get("overheating")!,
        componentId: compMap.get("battery")!,
        conditionJson: {
          anyAnswerCodes: ["heat_middle_back", "fast_drain_too", "heat_while_charging"],
          measurementTriggers: [{ metricKey: "battery_temp_c", minNumeric: 42 }],
        },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Heat concentrated over the battery combined with rapid drain suggests increased internal cell resistance or abnormal charging draw — NOT a confirmed motherboard failure.",
        recommendedTests:
          "Run Battery Telemetry & Current Chart in RepairWise Android; observe temperature during 10 min idle vs charging.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Charging Port Resistance or Debris",
        symptomId: symptomMap.get("overheating")!,
        componentId: compMap.get("charging-port")!,
        conditionJson: { anyAnswerCodes: ["heat_near_port", "heat_while_charging"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.LOW,
        rationale:
          "Localized heat near the USB port during charging often stems from a damaged cable, contaminated port pins, or sub-board resistance.",
        recommendedTests:
          "Inspect USB-C port with flashlight for lint; test with a verified cable and check charging current in RepairWise Android.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 20,
      },
      {
        name: "Software Background Runaway / SoC Thermal Load",
        symptomId: symptomMap.get("overheating")!,
        componentId: compMap.get("processor")!,
        conditionJson: { anyAnswerCodes: ["heat_upper_camera", "started_after_update", "heat_while_idle", "heat_under_load"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.LOW,
        rationale:
          "Heat in the upper logic-board zone after an OS update or during heavy compute is frequently caused by runaway background processes or modem load rather than hardware damage.",
        recommendedTests:
          "Check CPU usage, core frequencies, and battery-draining apps in RepairWise Android before considering hardware repair.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 30,
      },
      {
        name: "Charging Port Loose / Contaminated Connector",
        symptomId: symptomMap.get("not-charging")!,
        componentId: compMap.get("charging-port")!,
        conditionJson: { anyAnswerCodes: ["loose_port_lint"] },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "A loose USB-C fit or angle-sensitive charging typically indicates compacted lint or worn port pins on the modular sub-board.",
        recommendedTests: "Inspect port for debris; test charging current and USB connection stability.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Charging Circuit / PMIC Investigation Needed",
        symptomId: symptomMap.get("not-charging")!,
        componentId: compMap.get("charging-ic")!,
        conditionJson: { anyAnswerCodes: ["firm_verified_cable"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.LOW,
        rationale:
          "When verified cables/adapters fail with a firm port fit, the fault may lie in the sub-board flex, battery protection circuit, or charging IC — multimeter inspection is required.",
        recommendedTests: "Check battery voltage and charging status in RepairWise Android; request USB amp-meter bench check.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 20,
      },
      {
        name: "Thermal Charging Throttling or Protocol Mismatch",
        symptomId: symptomMap.get("slow-charging")!,
        componentId: compMap.get("charging-ic")!,
        conditionJson: { anyAnswerCodes: ["heat_throttled_charge", "oem_cable_still_slow", "third_party_cable"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Fast charging intentionally throttles above ~40–42°C or drops to 5V/1A when PD/PPS negotiation pins are dirty or incompatible.",
        recommendedTests: "Compare charging current (µA) across cables in RepairWise Android Battery view.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Aged Lithium-Ion Battery Capacity Loss",
        symptomId: symptomMap.get("battery-drain")!,
        componentId: compMap.get("battery")!,
        conditionJson: { anyAnswerCodes: ["sudden_drops_shutoff", "steady_warm_drain"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Sudden percentage drops and shutdowns under load are classic signs of high internal impedance in a degraded lithium-ion battery.",
        recommendedTests: "Record battery voltage sag and discharge current in RepairWise Android Battery Monitor.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "OLED Display Panel / Flex Connector Fault",
        symptomId: symptomMap.get("display-problems")!,
        componentId: compMap.get("display")!,
        conditionJson: {
          anyAnswerCodes: ["flicker_or_dead_pixels", "dim_backlight", "green_pink_lines"],
          measurementTriggers: [
            { metricKey: "display_visual_check", statuses: ["FAILED", "ATTENTION_REQUIRED"] },
          ],
        },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Vertical green/pink lines or dead pixel clusters stem from OLED bond-pad or panel damage. Check manufacturer warranty policies (e.g., OnePlus green-line coverage) before paying.",
        recommendedTests: "Run Solid Color & Brightness check in RepairWise Live Check or Android app.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Blocked Mesh or Speaker Driver Failure",
        symptomId: symptomMap.get("speaker-failure")!,
        componentId: compMap.get("speaker")!,
        conditionJson: {
          anyAnswerCodes: ["earpiece_only", "loudspeaker_crackling"],
          measurementTriggers: [
            { metricKey: "speaker_audio_test", statuses: ["FAILED", "ATTENTION_REQUIRED"] },
          ],
        },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Quiet call earpieces are frequently caused by impacted dust in the grille mesh; crackling under media playback points to a torn speaker diaphragm.",
        recommendedTests: "Run the Browser Stereo Audio Channel Check and inspect speaker mesh gently.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Display / Backlight Failure While Main Board Is Alive",
        symptomId: symptomMap.get("not-turning-on")!,
        componentId: compMap.get("display")!,
        conditionJson: { anyAnswerCodes: ["vibrates_no_display"] },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "If the phone vibrates, rings, or connects over USB while remaining dark, the logic board is booting — the display panel or its flex connector needs inspection rather than a motherboard swap.",
        recommendedTests: "Shine an angled flashlight closely across the screen or test an external monitor via USB-C if supported.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Power Delivery / Deep-Discharged Cell Investigation",
        symptomId: symptomMap.get("not-turning-on")!,
        componentId: compMap.get("battery")!,
        conditionJson: { anyAnswerCodes: ["completely_dead_idle", "no_response_after_drop_liquid"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.LOW,
        rationale:
          "Complete non-response requires ruling out a deeply discharged battery, loose battery flex after a drop, or shorted PMIC/charging rail via USB current meter before replacing the motherboard.",
        recommendedTests: "Hold Power + Volume Down for 15 seconds, inspect USB current draw with an inline amp meter, or visit an ESD bench.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 20,
      },
      {
        name: "Aged Battery Voltage Sag Under Peak Load",
        symptomId: symptomMap.get("auto-shutoff")!,
        componentId: compMap.get("battery")!,
        conditionJson: { anyAnswerCodes: ["shutoff_high_pct", "shutoff_random_anytime"] },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Sudden shutdowns at 15–40% during camera or cellular spikes happen when high internal resistance drops cell voltage below the PMIC cutoff threshold.",
        recommendedTests: "Monitor battery voltage under load via RepairWise Android before considering motherboard repair.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Thermal Protection Shutdown / SoC Heat Buildup",
        symptomId: symptomMap.get("auto-shutoff")!,
        componentId: compMap.get("processor")!,
        conditionJson: {
          anyAnswerCodes: ["shutoff_very_hot"],
          measurementTriggers: [{ metricKey: "battery_temp_c", minNumeric: 44 }],
        },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Thermal shutdowns protect silicon and lithium cells from overheating; clear jammed background workloads or test idle heat before blaming hardware.",
        recommendedTests: "Inspect background CPU drain and measure idle temperature in RepairWise Android.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 20,
      },
      {
        name: "Display Digitizer / Touch Flex Malfunction",
        symptomId: symptomMap.get("touchscreen-malfunction")!,
        componentId: compMap.get("display")!,
        conditionJson: {
          anyAnswerCodes: ["touch_dead_zone", "ghost_touches_always"],
          measurementTriggers: [
            { metricKey: "touch_dead_zones", statuses: ["FAILED", "ATTENTION_REQUIRED"] },
          ],
        },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Consistent dead touch stripes or phantom touches on battery power usually point to a damaged capacitive digitizer layer or partially unseated display flex connector.",
        recommendedTests: "Complete the Touch Matrix Grid test above to confirm whether dead coordinates form a repeatable band.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Unshielded Charger Ground Noise / Protector Interference",
        symptomId: symptomMap.get("touchscreen-malfunction")!,
        componentId: compMap.get("charging-ic")!,
        conditionJson: { anyAnswerCodes: ["ghost_touches_charging", "touch_under_glass"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Phantom touches exclusively while plugged in are almost always electrical ripple from a cheap third-party power brick — not a faulty screen or motherboard.",
        recommendedTests: "Unplug and test the Touch Matrix Grid; swap to an OEM grounded adapter before replacing hardware.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 20,
      },
      {
        name: "Primary Microphone Acoustic Blockage or Sub-Board Fault",
        symptomId: symptomMap.get("microphone-failure")!,
        componentId: compMap.get("microphone")!,
        conditionJson: {
          anyAnswerCodes: ["mic_failed_everywhere", "mic_works_loudspeaker", "mic_muffled_dust"],
          measurementTriggers: [
            { metricKey: "mic_capture_test", statuses: ["FAILED", "ATTENTION_REQUIRED"] },
          ],
        },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Modern phones separate the bottom primary mic (often shared on the affordable USB-C sub-board) from upper noise-cancelling mics. Muffled capture is frequently impacted grille lint; total failure on one channel isolates the sub-board.",
        recommendedTests: "Run the Browser Live Microphone Capture & Playback check and safely inspect pinholes visually without inserting metal needles.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Camera Module / OIS Flex Disconnection or Failure",
        symptomId: symptomMap.get("camera-malfunction")!,
        componentId: compMap.get("camera")!,
        conditionJson: {
          anyAnswerCodes: ["cam_black_viewfinder", "cam_blur_ois_buzz", "cam_haze_condensation"],
          measurementTriggers: [
            { metricKey: "camera_preview_test", statuses: ["FAILED", "ATTENTION_REQUIRED"] },
          ],
        },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "A black camera feed or mechanical OIS buzzing isolates cleanly to a single modular rear or front camera assembly (or its press-fit FPC connector after an impact) rather than the full logic board.",
        recommendedTests: "Run the Browser Rear & Front Optics Test to check whether front works while rear fails, or vice-versa.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "RF Coax Antenna / SIM Tray Path Fault",
        symptomId: symptomMap.get("network-problems")!,
        componentId: compMap.get("antenna")!,
        conditionJson: { anyAnswerCodes: ["no_sim_detected", "weak_signal_all_locations", "wifi_ok_cellular_drops"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Weak signal everywhere outdoors or No-SIM errors after a drop commonly indicate an unclipped internal coax antenna cable, oxidized SIM contacts, or SIM reader damage rather than immediate baseband failure.",
        recommendedTests: "Test another active SIM card, toggle Airplane mode, and check whether Wi-Fi works normally to rule out complete radio loss.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Wi-Fi / Bluetooth Antenna Flex or Transceiver Inspection",
        symptomId: symptomMap.get("wifi-bluetooth-problems")!,
        componentId: compMap.get("antenna")!,
        conditionJson: { anyAnswerCodes: ["wb_very_weak_range", "wb_drops_randomly", "wb_toggle_grayed"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.LOW,
        rationale:
          "Short 1–2 meter range usually comes from a detached RF antenna flex inside the rear housing; a permanently grayed-out toggle suggests deeper IC/board inspection is needed.",
        recommendedTests: "Check MAC address visibility in About Phone -> Status and reset Network Settings before opening hardware.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Intermittent Power Rail / Battery Connector Drop",
        symptomId: symptomMap.get("random-restarts")!,
        componentId: compMap.get("battery")!,
        conditionJson: { anyAnswerCodes: ["rr_under_heavy_load", "rr_bootloop_charging", "rr_after_update_storage"] },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.LOW,
        rationale:
          "Reboots under battery strain or while unplugged commonly trace to an aged cell or loose battery connector; OS panic logs/full storage can also trigger watchdog reboots.",
        recommendedTests: "Test stability while plugged into an official charger and verify at least 15% free storage space.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Storage Saturation / Thermal Performance Throttling",
        symptomId: symptomMap.get("slow-performance")!,
        componentId: compMap.get("processor")!,
        conditionJson: {
          anyAnswerCodes: ["lag_storage_nearly_full", "lag_heat_throttling", "lag_after_aging_battery"],
          measurementTriggers: [
            { metricKey: "frame_pacing_fps", statuses: ["FAILED", "ATTENTION_REQUIRED"] },
          ],
        },
        classification: FaultClassification.POSSIBLE_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Sluggish UI with low free UFS/NVMe storage (<10%) or thermal heat causes aggressive SoC clock throttling and flash write stalls — no hardware replacement is needed for full storage.",
        recommendedTests: "Free at least 15–20% internal storage and re-run the Browser Frame-Pacing Stability Check when cool.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
      {
        name: "Fingerprint Sensor Calibration or Flex Mismatch",
        symptomId: symptomMap.get("fingerprint-sensor")!,
        componentId: compMap.get("sensors")!,
        conditionJson: { anyAnswerCodes: ["fp_after_screen_swap", "fp_protector_interference", "fp_hardware_unavailable"] },
        classification: FaultClassification.SUSPECTED_FAULT,
        baseConfidence: ConfidenceLevel.MODERATE,
        rationale:
          "Thick UV/privacy protectors attenuate ultrasonic/optical sensors; aftermarket screens without sensor calibration windows or unseated flexes prevent biometric registration.",
        recommendedTests: "Test recognition with bare screen surface if a protector is installed, and run RepairWise Sensors check.",
        verificationStatus: VerificationStatus.PUBLISHED,
        priority: 10,
      },
    ],
  });

  // 9. Verified Repair Guides (including Galaxy S23 iFixit-attributed procedure + Safety Protocols)
  const s23Id = deviceMap.get("samsung-galaxy-s23")!;
  await prisma.repairGuide.upsert({
    where: { slug: "galaxy-s23-battery-replacement-overview" },
    update: {},
    create: {
      slug: "galaxy-s23-battery-replacement-overview",
      title: "Samsung Galaxy S23 (SM-S911B) Battery Replacement Workflow",
      deviceModelId: s23Id,
      componentId: compMap.get("battery")!,
      problemDescription:
        "Reference replacement procedure for EB-BS911ABY (3900 mAh) based on iFixit's Galaxy S23 teardown workflow (Repairability 4/10).",
      symptomsSummary: "Rapid drain, sudden shutdowns, high battery resistance.",
      difficulty: RepairDifficulty.INTERMEDIATE,
      estimatedMinutes: 55,
      preparationNotes:
        "Discharge battery below 25% before opening to reduce thermal risk. Have a replacement back-glass adhesive gasket ready.",
      commonMistakes:
        "Prying too deeply along the upper edge near camera modules or using sharp metal tools under the battery.",
      postRepairCheck:
        "Verify charging current, temperature stability, and fingerprint calibration before sealing back glass.",
      sourceAttribution: "Adapted from iFixit Galaxy S23 Repairability Assessment (Score 4/10)",
      verificationStatus: VerificationStatus.PUBLISHED,
      precautions: {
        create: [
          {
            severity: PrecautionSeverity.CRITICAL_STOP,
            title: "Discharge battery below 25% and never pry with metal",
            details: "A punctured lithium-ion pouch can ignite. Use plastic cards and pull-tabs or mild IPA.",
          },
        ],
      },
      tools: {
        create: [
          { name: "Heat gun or iOpener", specification: "Low controlled perimeter heat", isOptional: false },
          { name: "Suction handle & plastic picks", specification: "Non-conductive prying", isOptional: false },
          { name: "Phillips #00 driver & ESD tweezers", specification: "Precision midframe screws", isOptional: false },
          { name: "Replacement back-cover adhesive gasket", specification: "SM-S911B seal", isOptional: false },
        ],
      },
      steps: {
        create: [
          { stepNumber: 1, title: "Power off and heat rear perimeter", instruction: "Power down fully and apply gentle heat along the back glass perimeter to soften adhesive." },
          { stepNumber: 2, title: "Open back cover carefully", instruction: "Create a small gap with a suction cup and slice adhesive around edges with thin plastic picks." },
          { stepNumber: 3, title: "Disconnect battery flex first", instruction: "Unscrew the midframe protective shield and disconnect the battery connector before touching any other flex." },
          { stepNumber: 4, title: "Remove EB-BS911ABY via pull-tabs", instruction: "Lift the battery using its integrated adhesive pull-tabs (avoid bending the cell), install the new unit, reconnect battery last, and re-seal." },
        ],
      },
    },
  });

  await prisma.repairGuide.upsert({
    where: { slug: "safe-charging-port-inspection" },
    update: {},
    create: {
      slug: "safe-charging-port-inspection",
      title: "Safe USB-C Charging Port Inspection & Non-Conductive Cleaning",
      componentId: compMap.get("charging-port")!,
      problemDescription:
        "Safely check whether pocket lint or debris is preventing your charging cable from seating properly before paying for a charging port replacement.",
      symptomsSummary: "Loose cable fit, intermittent charging, slow charging.",
      difficulty: RepairDifficulty.BEGINNER,
      estimatedMinutes: 10,
      preparationNotes: "Power off the device completely before inspecting the charging port.",
      commonMistakes: "Using metal needles or paperclips, which can short pins or bend the center tongue.",
      postRepairCheck: "Confirm the USB-C plug clicks flush and measure charging current in RepairWise Android.",
      sourceAttribution: "RepairWise General Hardware Maintenance Standard",
      verificationStatus: VerificationStatus.PUBLISHED,
      precautions: {
        create: [
          {
            severity: PrecautionSeverity.WARNING,
            title: "Power off and avoid metal tools",
            details: "Always power off the phone and use a non-conductive wooden or plastic pick only.",
          },
        ],
      },
      tools: {
        create: [
          { name: "Flashlight", specification: "Bright LED inspection light", isOptional: false },
          { name: "Plastic or wooden toothpick", specification: "Non-conductive, flat tip", isOptional: false },
        ],
      },
      steps: {
        create: [
          { stepNumber: 1, title: "Power down completely", instruction: "Hold the power button and shut down the phone fully so port pins are not energized." },
          { stepNumber: 2, title: "Inspect with light", instruction: "Shine a flashlight into the USB-C port. Look for compacted gray lint packed against the back wall around the center wafer." },
          { stepNumber: 3, title: "Gently lift debris", instruction: "Using a thin plastic/wooden pick, gently sweep around the outer wall without scraping the center pin tongue." },
          { stepNumber: 4, title: "Verify cable seating", instruction: "Test with a known-good USB-C cable. It should seat flush with a firm click." },
        ],
      },
    },
  });

  await prisma.repairGuide.upsert({
    where: { slug: "swollen-battery-emergency-protocol" },
    update: {},
    create: {
      slug: "swollen-battery-emergency-protocol",
      title: "Swollen Lithium-Ion Battery Safety Protocol (Do Not DIY)",
      componentId: compMap.get("battery")!,
      problemDescription:
        "Safety procedure when a smartphone exhibits a lifting screen/back glass, battery swelling, or unusual chemical odor.",
      symptomsSummary: "Lifting back panel, screen gap, squishy chassis, overheating.",
      difficulty: RepairDifficulty.PROFESSIONAL_ONLY,
      estimatedMinutes: 5,
      preparationNotes: "Do not plug in the phone or attempt to press the glass back down.",
      commonMistakes: "Prying near a swollen battery with metal spudgers or heating the frame with a heat gun.",
      postRepairCheck: "Have a qualified service center replace the cell and verify thermal stability.",
      sourceAttribution: "RepairWise Lithium-Ion Safety Standard",
      verificationStatus: VerificationStatus.PUBLISHED,
      precautions: {
        create: [
          {
            severity: PrecautionSeverity.CRITICAL_STOP,
            title: "Fire & thermal runaway hazard",
            details: "Do not charge, compress, puncture, or heat a swollen lithium-ion battery.",
          },
        ],
      },
      steps: {
        create: [
          { stepNumber: 1, title: "Disconnect power immediately", instruction: "Unplug any USB or wireless charger without squeezing the phone." },
          { stepNumber: 2, title: "Power off safely", instruction: "Turn off the phone and place it in a cool, non-flammable area away from direct sun." },
          { stepNumber: 3, title: "Seek professional replacement", instruction: "Take the device to an authorized or qualified technician with ESD and lithium-ion containment tools." },
        ],
      },
    },
  });

  await prisma.repairGuide.upsert({
    where: { slug: "display-oled-diagnostics-and-replacement-prep" },
    update: {},
    create: {
      slug: "display-oled-diagnostics-and-replacement-prep",
      title: "OLED & LCD Display Fault Isolation (Before Paying for Full Board or Panel)",
      componentId: compMap.get("display")!,
      problemDescription:
        "Determine whether flicker, dead touch zones, ghost touch, or vertical green lines require an OEM display module, connector reseat, or free warranty coverage.",
      symptomsSummary: "Dead touch zone, ghost touch, vertical green/pink lines, black screen with vibration.",
      difficulty: RepairDifficulty.INTERMEDIATE,
      estimatedMinutes: 25,
      preparationNotes:
        "Rule out charger ripple and thick screen protectors first. Check manufacturer green-line policies (OnePlus/Samsung) if there is no physical glass crack or water ingress.",
      commonMistakes:
        "Ordering a cheap aftermarket LCD panel in place of an OEM AMOLED (causes thick bezels, broken ultrasonic fingerprint, and high battery draw).",
      postRepairCheck:
        "Verify solid R/G/B pixel uniformity, multi-touch swipe across all edges, and proximity/fingerprint calibration.",
      sourceAttribution: "RepairWise Display Troubleshooting Standard",
      verificationStatus: VerificationStatus.PUBLISHED,
      precautions: {
        create: [
          {
            severity: PrecautionSeverity.WARNING,
            title: "Always disconnect battery flex before touching display FPCs",
            details: "Hot-plugging a display flex with battery connected can blow the display backlight fuse on the logic board.",
          },
        ],
      },
      tools: {
        create: [
          { name: "OEM grounded charger", specification: "For isolating ghost touch ripple", isOptional: false },
          { name: "Microfiber cloth & soft brush", specification: "Screen/digitizer surface test", isOptional: true },
        ],
      },
      steps: {
        create: [
          { stepNumber: 1, title: "Unplug any third-party charger", instruction: "Test the Touchscreen Matrix Grid purely on battery power to rule out AC charger ground leakage." },
          { stepNumber: 2, title: "Check free manufacturer coverage", instruction: "If vertical green/pink lines appeared with an uncracked screen after an update, check official brand service centers for free screen replacement eligibility." },
          { stepNumber: 3, title: "Confirm panel type & fingerprint sensor", instruction: "Match exact model code (e.g. SM-S911B) and confirm whether the replacement frame supports optical or ultrasonic fingerprint calibration." },
        ],
      },
    },
  });

  await prisma.repairGuide.upsert({
    where: { slug: "speaker-microphone-mesh-inspection" },
    update: {},
    create: {
      slug: "speaker-microphone-mesh-inspection",
      title: "Safe Earpiece, Loudspeaker & Microphone Mesh Inspection",
      componentId: compMap.get("microphone")!,
      problemDescription:
        "Diagnose muffled call audio, quiet earpieces, or failing voice recordings before replacing the bottom sub-board or loudspeaker.",
      symptomsSummary: "Quiet earpiece, crackling loudspeaker, caller cannot hear voice.",
      difficulty: RepairDifficulty.BEGINNER,
      estimatedMinutes: 10,
      preparationNotes: "Keep compressed air canisters and sharp needles away from pinhole microphone ports.",
      commonMistakes: "Poking a SIM ejector tool into the microphone pinhole (punctures the waterproofing membrane and destroys the MEMS mic).",
      postRepairCheck: "Run the Browser Live Microphone Recording & Stereo Audio Playback checks to verify recovery.",
      sourceAttribution: "RepairWise Acoustic Maintenance Standard",
      verificationStatus: VerificationStatus.PUBLISHED,
      precautions: {
        create: [
          {
            severity: PrecautionSeverity.CRITICAL_STOP,
            title: "Never insert pins into microphone pinholes",
            details: "Acoustic MEMS diaphragms sit millimeters inside or at a right angle; metal pins tear the waterproof gasket immediately.",
          },
        ],
      },
      tools: {
        create: [
          { name: "Soft anti-static bristle brush", specification: "Dry surface dust sweep", isOptional: false },
          { name: "Poster putty (Blu-Tack)", specification: "Lifts compacted earwax/lint off speaker mesh", isOptional: true },
        ],
      },
      steps: {
        create: [
          { stepNumber: 1, title: "Disable Bluetooth & run browser audio check", instruction: "Ensure audio is not routing to earbuds and run both Stereo Left/Right and Microphone Waveform tests." },
          { stepNumber: 2, title: "Clean surface speaker grille lightly", instruction: "Brush the outer top earpiece slit gently with a dry soft bristle brush angled sideways so lint falls out rather than inward." },
          { stepNumber: 3, title: "Isolate modular sub-board", instruction: "If bottom primary mic fails completely while top loudspeaker/camera audio works, replacing the modular charging sub-board fixes both at far lower cost than motherboard repair." },
        ],
      },
    },
  });

  await prisma.repairGuide.upsert({
    where: { slug: "software-thermal-and-storage-triage" },
    update: {},
    create: {
      slug: "software-thermal-and-storage-triage",
      title: "Fix Overheating & Sluggishness Caused by Runaway Apps or Full Storage (Zero Cost)",
      componentId: compMap.get("processor")!,
      problemDescription:
        "Eliminate false hardware quotes when upper-chassis heat, lag, or throttling stems from >90% storage saturation, indexing after OS updates, or rogue apps.",
      symptomsSummary: "Lag, thermal throttling near upper camera, frame drops, post-update battery drain.",
      difficulty: RepairDifficulty.BEGINNER,
      estimatedMinutes: 15,
      preparationNotes: "Free at least 15% of internal UFS/NVMe storage so flash garbage collection can run normally.",
      commonMistakes: "Agreeing to a motherboard replacement before clearing storage headroom and checking battery-draining background apps.",
      postRepairCheck: "Confirm idle rear upper chassis stays cool after 15 minutes and re-test Frame-Pacing Stability.",
      sourceAttribution: "RepairWise Software & Thermal Isolation Standard",
      verificationStatus: VerificationStatus.PUBLISHED,
      steps: {
        create: [
          { stepNumber: 1, title: "Audit free internal storage", instruction: "Open Settings -> Storage. If free space is under 10 GB or under 10% total capacity, offload videos/caches until 15–20% is free." },
          { stepNumber: 2, title: "Inspect per-app battery & thermal usage", instruction: "Check Battery Usage for any app showing unusually high background active time, force-stop or update it, and reboot." },
          { stepNumber: 3, title: "Test Safe Mode isolation", instruction: "Boot into Safe Mode (Android) or wait 48h after a major iOS/Android update while background indexing finishes before suspecting SoC hardware." },
        ],
      },
    },
  });

  await prisma.repairGuide.upsert({
    where: { slug: "camera-module-diagnostic-and-lens-care" },
    update: {},
    create: {
      slug: "camera-module-diagnostic-and-lens-care",
      title: "Camera Module Fault Isolation (Rear vs Front vs OIS Actuator)",
      componentId: compMap.get("camera")!,
      problemDescription:
        "Separate camera software crashes or foggy outer lens glass from a disconnected flex or failed OIS autofocus module.",
      symptomsSummary: "Black viewfinder, blurry focus, buzzing vibration, camera app crashes.",
      difficulty: RepairDifficulty.BEGINNER,
      estimatedMinutes: 10,
      preparationNotes: "Do not spray liquid cleaner directly over cracked camera glass — liquid migrates straight into OIS coils.",
      commonMistakes: "Replacing the entire motherboard when only a modular camera FPC connector popped loose from a drop.",
      postRepairCheck: "Run the Browser Camera Optics Check switching between Front and Rear lenses cleanly.",
      sourceAttribution: "RepairWise Optical Subsystem Standard",
      verificationStatus: VerificationStatus.PUBLISHED,
      steps: {
        create: [
          { stepNumber: 1, title: "Isolate lens & software permissions", instruction: "Clear Camera app cache, revoke third-party camera blockers, and run the Browser Camera Optics Check on both Rear and Front lenses." },
          { stepNumber: 2, title: "Check lens-switch behavior", instruction: "Switch through 0.5x ultrawide, 1x main, and telephoto/front: if only ONE lens shows black or buzzes, the fault is a single replaceable camera module." },
          { stepNumber: 3, title: "Re-seat FPC before part purchase (DIY/Tech)", instruction: "After an impact, technicians frequently restore a black rear camera simply by re-snapping its popped FPC connector cleanly with battery disconnected." },
        ],
      },
    },
  });

  const ingestStats = await ingestOpenDatasets(prisma);

  console.log(
    `Seed complete: ${ingestStats.brandsCount} total brands, ${REAL_DEVICE_MODELS.length} curated + ${ingestStats.modelsInserted} ingested models, ${ingestStats.variantsInserted} variants, ${ingestStats.specsInserted} spec rows, ${REAL_SUPPLIERS.length} suppliers, ${REAL_REPAIR_PRICES.length} INR repair price records, ${REAL_SPARE_PARTS.length} verified spare parts, 16 symptoms, 9 rules, and 3 guides.`,
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
