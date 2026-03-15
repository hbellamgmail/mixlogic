#!/usr/bin/env bash
# Seed 10 mix designs with plant recipes and BOM materials
# Uses the tRPC API via superjson batch endpoint

set -euo pipefail

BASE="http://localhost:5173/trpc"
HEADERS=(-H "Content-Type: application/json" -H "x-tenant-id: demo-tenant" -H "x-dev-user-email: admin@demo.dcop.dev")

# Helper: tRPC mutate (single procedure, superjson-wrapped input)
trpc_mutate() {
  local proc="$1"
  local json_input="$2"
  curl -s -X POST "${BASE}/${proc}" \
    "${HEADERS[@]}" \
    -d "{\"json\":${json_input}}" | python3 -c "
import json,sys
try:
  d=json.load(sys.stdin)
  if 'error' in d.get('result',{}):
    print(f'ERROR: {d[\"result\"][\"error\"]}'[:200])
  else:
    r=d.get('result',{}).get('data',{}).get('json',{})
    print(r.get('id','ok'))
except: print('parse-error')
"
}

echo "=== Creating 10 Mix Designs ==="

# 1. 3000 PSI Standard
MIX1=$(trpc_mutate "mix.create" '{
  "code":"3K-STD","name":"3000 PSI Standard","externalId":"MIX-3000-STD",
  "businessLine":"ready_mix","status":"active","specType":"performance",
  "specs":{"psiRating":3000,"slumpIn":4,"maxAggSizeIn":0.75,"airEntrained":false,"cementType":"Type I/II","maxDrumTimeMin":90},
  "dotSpec":null,"category":"Residential","tags":["residential","flatwork"],
  "specialInstructions":"Standard residential mix. No special handling.","listPricePerUnit":145,"unitOfMeasure":"yd","sortOrder":1}')
echo "1. 3K-STD: $MIX1"

# 2. 4500 PSI High-Strength
MIX2=$(trpc_mutate "mix.create" '{
  "code":"45-HS","name":"4500 PSI High-Strength","externalId":"MIX-4500-HS",
  "businessLine":"ready_mix","status":"active","specType":"performance",
  "specs":{"psiRating":4500,"slumpIn":5,"maxAggSizeIn":0.75,"airEntrained":true,"cementType":"Type I/II","maxDrumTimeMin":90},
  "dotSpec":"IDOT Class SI","category":"Structural","tags":["structural","commercial","high-strength"],
  "specialInstructions":"Air content 5-7%. Verify slump at job site.","listPricePerUnit":175,"unitOfMeasure":"yd","sortOrder":2}')
echo "2. 45-HS: $MIX2"

# 3. 5000 PSI Structural
MIX3=$(trpc_mutate "mix.create" '{
  "code":"5K-STR","name":"5000 PSI Structural","externalId":"MIX-5000-STR",
  "businessLine":"ready_mix","status":"active","specType":"dot",
  "specs":{"psiRating":5000,"slumpIn":6,"maxAggSizeIn":0.5,"airEntrained":true,"cementType":"Type III","maxDrumTimeMin":60},
  "dotSpec":"IDOT Class BS","category":"Bridge","tags":["bridge","dot","high-early"],
  "specialInstructions":"High-early strength mix. 60-min drum time limit. Temperature monitoring required below 40F.","listPricePerUnit":195,"unitOfMeasure":"yd","sortOrder":3}')
echo "3. 5K-STR: $MIX3"

# 4. 6000 PSI High-Performance
MIX4=$(trpc_mutate "mix.create" '{
  "code":"6K-HP","name":"6000 PSI High-Performance","externalId":"MIX-6000-HP",
  "businessLine":"ready_mix","status":"active","specType":"proprietary",
  "specs":{"psiRating":6000,"slumpIn":8,"maxAggSizeIn":0.375,"airEntrained":false,"cementType":"Type III","maxDrumTimeMin":45},
  "dotSpec":null,"category":"High-Rise","tags":["high-rise","pump","HRWR"],
  "specialInstructions":"Pumpable superplasticized mix. Slump loss critical—dispatch within 30 min of batch. HRWR added at plant.","listPricePerUnit":235,"unitOfMeasure":"yd","sortOrder":4}')
echo "4. 6K-HP: $MIX4"

# 5. 3500 PSI Fiber-Reinforced
MIX5=$(trpc_mutate "mix.create" '{
  "code":"35-FBR","name":"3500 PSI Fiber-Reinforced","externalId":"MIX-3500-FBR",
  "businessLine":"ready_mix","status":"active","specType":"performance",
  "specs":{"psiRating":3500,"slumpIn":4,"maxAggSizeIn":0.75,"airEntrained":false,"cementType":"Type I/II","maxDrumTimeMin":90},
  "dotSpec":null,"category":"Industrial","tags":["fiber","slab-on-grade","warehouse"],
  "specialInstructions":"Synthetic fiber added at plant. No wire mesh needed. Verify fiber dispersion before discharge.","listPricePerUnit":165,"unitOfMeasure":"yd","sortOrder":5}')
echo "5. 35-FBR: $MIX5"

# 6. 4000 PSI Slag Blend
MIX6=$(trpc_mutate "mix.create" '{
  "code":"4K-SLG","name":"4000 PSI Slag Blend","externalId":"MIX-4000-SLG",
  "businessLine":"ready_mix","status":"active","specType":"dot",
  "specs":{"psiRating":4000,"slumpIn":4,"maxAggSizeIn":0.75,"airEntrained":true,"cementType":"Type I/II","maxDrumTimeMin":90},
  "dotSpec":"IDOT Class PP","category":"Paving","tags":["paving","slag","sustainable","dot"],
  "specialInstructions":"50% slag replacement. Extended set time—warn contractor. Min cure 7 days.","listPricePerUnit":160,"unitOfMeasure":"yd","sortOrder":6}')
echo "6. 4K-SLG: $MIX6"

# 7. Flowable Fill
MIX7=$(trpc_mutate "mix.create" '{
  "code":"FF-150","name":"Flowable Fill 150 PSI","externalId":"MIX-FF-150",
  "businessLine":"ready_mix","status":"active","specType":"performance",
  "specs":{"psiRating":150,"slumpIn":10,"maxAggSizeIn":0.375,"airEntrained":false,"cementType":"Type I/II","maxDrumTimeMin":120},
  "dotSpec":null,"category":"Utility","tags":["flowable-fill","backfill","utility"],
  "specialInstructions":"Excavatable flowable fill. Low-strength by design. Do not vibrate.","listPricePerUnit":115,"unitOfMeasure":"yd","sortOrder":7}')
echo "7. FF-150: $MIX7"

# 8. Colored Decorative
MIX8=$(trpc_mutate "mix.create" '{
  "code":"4K-BLK","name":"4000 PSI Charcoal Decorative","externalId":"MIX-4000-BLK",
  "businessLine":"ready_mix","status":"active","specType":"proprietary",
  "specs":{"psiRating":4000,"slumpIn":5,"maxAggSizeIn":0.5,"airEntrained":true,"cementType":"Type I/II","maxDrumTimeMin":90},
  "dotSpec":null,"category":"Decorative","tags":["decorative","colored","stamped"],
  "specialInstructions":"Iron oxide pigment added at batch. Consistent water content critical for color uniformity. NO calcium chloride.","listPricePerUnit":210,"unitOfMeasure":"yd","sortOrder":8}')
echo "8. 4K-BLK: $MIX8"

# 9. 3000 PSI Fly Ash Economy
MIX9=$(trpc_mutate "mix.create" '{
  "code":"3K-FA","name":"3000 PSI Fly Ash Economy","externalId":"MIX-3000-FA",
  "businessLine":"ready_mix","status":"active","specType":"performance",
  "specs":{"psiRating":3000,"slumpIn":4,"maxAggSizeIn":1,"airEntrained":false,"cementType":"Type I/II","maxDrumTimeMin":90},
  "dotSpec":null,"category":"Residential","tags":["economy","fly-ash","sustainable","residential"],
  "specialInstructions":"25% fly ash replacement. Lower early strength—advise 28-day strips. Cost-effective residential option.","listPricePerUnit":130,"unitOfMeasure":"yd","sortOrder":9}')
echo "9. 3K-FA: $MIX9"

# 10. Shotcrete
MIX10=$(trpc_mutate "mix.create" '{
  "code":"SC-5K","name":"5000 PSI Shotcrete","externalId":"MIX-SC-5000",
  "businessLine":"ready_mix","status":"active","specType":"proprietary",
  "specs":{"psiRating":5000,"slumpIn":3,"maxAggSizeIn":0.375,"airEntrained":true,"cementType":"Type III","maxDrumTimeMin":60},
  "dotSpec":null,"category":"Specialty","tags":["shotcrete","gunite","tunnel","retaining-wall"],
  "specialInstructions":"Low slump for shotcrete application. Accelerator added at nozzle by contractor. 3/8 max aggregate mandatory.","listPricePerUnit":220,"unitOfMeasure":"yd","sortOrder":10}')
echo "10. SC-5K: $MIX10"

echo ""
echo "=== Mix IDs ==="
echo "MIX1=$MIX1 MIX2=$MIX2 MIX3=$MIX3 MIX4=$MIX4 MIX5=$MIX5"
echo "MIX6=$MIX6 MIX7=$MIX7 MIX8=$MIX8 MIX9=$MIX9 MIX10=$MIX10"
