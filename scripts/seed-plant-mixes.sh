#!/usr/bin/env bash
# Assign mixes to plants and add recipe BOM materials
set -euo pipefail

BASE="http://localhost:5173/trpc"
H1="Content-Type: application/json"
H2="x-tenant-id: demo-tenant"
H3="x-dev-user-email: admin@demo.dcop.dev"

# ---- Mix IDs ----
M_4KAIR="mix_fac0418c30654086"  # 4K-AIR-01 (existing)
M_3KSTD="mix_d7bcd188ac7d4dec"  # 3K-STD
M_45HS="mix_64351ee676df4395"   # 45-HS
M_5KSTR="mix_b34cc7ab95874681"  # 5K-STR
M_6KHP="mix_10f8a171516f4ec0"   # 6K-HP
M_35FBR="mix_75937bee4a844c43"  # 35-FBR
M_4KSLG="mix_1ffe5cc0d9b34745"  # 4K-SLG
M_FF="mix_08f47b3f2a5c4351"     # FF-100
M_4KBLK="mix_1cfee20eb29a4aef"  # 4K-BLK
M_3KFA="mix_178fddcaae834b94"   # 3K-FA
M_SC5K="mix_2ae2a6153e094855"   # SC-5K

# ---- Plant IDs ----
P_EVN="plant_b59d7a99f8124648"  # Evanston Yard
P_OHR="plant_06b161f452f047bb"  # O'Hare Satellite
P_WLP="plant_03b0b11d38964897"  # West Loop Plant
P_JOL="plant_e71531f3d4ae4fb2"  # Joliet Yard
P_ORL="plant_4fcd9e02b2644e0e"  # Orland Park Plant
P_TNL="plant_d3c9a3133d624b89"  # Tinley Park Portable

# ---- Plant Material IDs (plantMaterialId → materialId mapping) ----
# Material legend:
#   CEM-I/II = mat_6361368bdf504c12  |  CEM-III = mat_dedae26f48c24757
#   AGG-57   = mat_f1c4c68657f74b09  |  AGG-8   = mat_616d159287244d1c
#   SND-NAT  = mat_f75a902df9de4546  |  WTR-01  = mat_3d7861795583401e
#   ADM-WR   = mat_c21d80f5ec2c4644  |  ADM-AEA = mat_b0e6afccac184e75
#   ADM-HRWR = mat_7f030852c48d4bc8

# Evanston pm_ IDs:        CEM-I/II          CEM-III           AGG-57            AGG-8             SND-NAT           WTR-01            ADM-WR            ADM-AEA
EVN_CEM1="pm_9f397feaeca1434a"; EVN_CEM3="pm_245f6a3326764c4a"; EVN_AGG57="pm_0550053666994d78"; EVN_AGG8="pm_6a4892b9acd3476d"; EVN_SND="pm_8e4bfd587eb54dfc"; EVN_WTR="pm_036e3293cd3d411a"; EVN_WR="pm_d7dd6f7128ae4c0c"; EVN_AEA="pm_09d34ed190944995"

# O'Hare pm_ IDs
OHR_CEM1="pm_c9f666ad242c4b5b"; OHR_CEM3="pm_eecbb4f7109849d0"; OHR_AGG57="pm_016f599a83104956"; OHR_AGG8="pm_5ae1eacfb8644b05"; OHR_SND="pm_887adda091c24f95"; OHR_WTR="pm_863e345ea04744f5"; OHR_WR="pm_3ff624b7af3d46f3"; OHR_AEA="pm_6f91145df84840a9"; OHR_HRWR="pm_05d4a78a6ffe41fb"

# West Loop pm_ IDs
WLP_CEM1="pm_bd07160786874eb7"; WLP_CEM3="pm_cf3623cedce64ea8"; WLP_AGG57="pm_74a8f7418b2542ab"; WLP_AGG8="pm_9785facc0fab4563"; WLP_SND="pm_3dc3db09cafe432b"; WLP_WTR="pm_47a1c4df2ba448ea"; WLP_WR="pm_5f57802630684d2c"; WLP_AEA="pm_a0fd3d5a70624e07"; WLP_HRWR="pm_98c88a7e36cf40e3"

# Joliet pm_ IDs
JOL_CEM1="pm_0ec1c8fd381a4c89"; JOL_CEM3="pm_a4884831ebf540b9"; JOL_AGG57="pm_bc6f3f4c5eff41ad"; JOL_AGG8="pm_b0ba359238da4040"; JOL_SND="pm_f011cab97fe24aab"; JOL_WTR="pm_032907b6650f43b1"; JOL_WR="pm_c580bf7b731446ec"; JOL_AEA="pm_e95be4533e7143b8"; JOL_HRWR="pm_4d7d1601ff744941"

# Orland Park pm_ IDs
ORL_CEM1="pm_0224009148134abb"; ORL_CEM3="pm_2f363b70363e41a7"; ORL_AGG57="pm_01b0dd09927e4b9f"; ORL_AGG8="pm_befbaf9db8d24ff8"; ORL_SND="pm_c50e2a7904314a60"; ORL_WTR="pm_c2cfdca6b1ea443b"; ORL_WR="pm_344eff4538864169"; ORL_AEA="pm_fa489e266f934a43"; ORL_HRWR="pm_e1f6a37d85dd4a8e"

# Tinley Park pm_ IDs
TNL_CEM1="pm_2a9d3a4dd21846db"; TNL_CEM3="pm_c1fbdb0405694fbd"; TNL_AGG57="pm_db3f0eea095e42a4"; TNL_AGG8="pm_6c8c0fdfa38e4570"; TNL_SND="pm_989244ce43ba4d47"; TNL_WTR="pm_ef2353d5cb91458c"; TNL_WR="pm_3550435057634502"; TNL_AEA="pm_8cf6b3c9e8284e3e"; TNL_HRWR="pm_c1410ad9dcff47fa"

# Helper: create plant mix assignment
assign() {
  local MIX_ID="$1" PLANT_ID="$2" CODE="$3" PRICE="$4" COST="$5" DOT="$6" DOT_JMF="${7:-null}" SEASONAL="${8:-false}" SSTART="${9:-null}" SEND="${10:-null}"

  local DOT_JMF_JSON="null"
  [ "$DOT_JMF" != "null" ] && DOT_JMF_JSON="\"${DOT_JMF}\""
  local SSTART_JSON="null"
  [ "$SSTART" != "null" ] && SSTART_JSON="\"${SSTART}\""
  local SEND_JSON="null"
  [ "$SEND" != "null" ] && SEND_JSON="\"${SEND}\""

  curl -s -X POST "${BASE}/mix.plantMix.create" \
    -H "$H1" -H "$H2" -H "$H3" \
    -d "{\"json\":{\"plantId\":\"${PLANT_ID}\",\"mixId\":\"${MIX_ID}\",\"plantMixCode\":\"${CODE}\",\"plantPricePerUnit\":${PRICE},\"materialCostPerUnit\":${COST},\"available\":true,\"seasonal\":${SEASONAL},\"seasonStart\":${SSTART_JSON},\"seasonEnd\":${SEND_JSON},\"dotApproved\":${DOT},\"dotJmfNumber\":${DOT_JMF_JSON},\"dotApprovalExpiry\":null}}" | \
    python3 -c "import json,sys; print(json.load(sys.stdin)['result']['data']['json']['id'])" 2>/dev/null || echo "FAIL"
}

# Helper: set recipe
recipe() {
  local PMX_ID="$1"
  shift
  local ITEMS="["
  local FIRST=true
  local ORDER=0
  while [ $# -gt 0 ]; do
    local PM_ID="$1" QTY="$2" UOM="$3"
    shift 3
    $FIRST || ITEMS+=","
    ITEMS+="{\"plantMaterialId\":\"${PM_ID}\",\"quantityPerUnit\":${QTY},\"quantityUom\":\"${UOM}\",\"sortOrder\":${ORDER},\"notes\":null}"
    FIRST=false
    ORDER=$((ORDER+1))
  done
  ITEMS+="]"

  curl -s -X POST "${BASE}/mix.plantMix.materials.replace" \
    -H "$H1" -H "$H2" -H "$H3" \
    -d "{\"json\":{\"plantMixId\":\"${PMX_ID}\",\"items\":${ITEMS}}}" | \
    python3 -c "import json,sys; d=json.load(sys.stdin); print(len(d.get('result',{}).get('data',{}).get('json',[])))" 2>/dev/null || echo "FAIL"
}

echo ""
echo "=== Assigning mixes to plants ==="

# ---- 3K-STD: Evanston, Joliet, Orland Park, Tinley Park ----
echo "--- 3K-STD ---"
PMX_3K_EVN=$(assign "$M_3KSTD" "$P_EVN" "3K-STD" 145 78 false)
PMX_3K_JOL=$(assign "$M_3KSTD" "$P_JOL" "3K-STD" 140 75 false)
PMX_3K_ORL=$(assign "$M_3KSTD" "$P_ORL" "3K-STD" 148 80 false)
PMX_3K_TNL=$(assign "$M_3KSTD" "$P_TNL" "3K-STD" 142 77 false)
echo "  EVN=$PMX_3K_EVN JOL=$PMX_3K_JOL ORL=$PMX_3K_ORL TNL=$PMX_3K_TNL"

# ---- 45-HS: Evanston, O'Hare, West Loop, Joliet ----
echo "--- 45-HS ---"
PMX_45_EVN=$(assign "$M_45HS" "$P_EVN" "45-HS" 175 95 true "JMF-2025-0312")
PMX_45_OHR=$(assign "$M_45HS" "$P_OHR" "45-HS" 178 98 true "JMF-2025-0313")
PMX_45_WLP=$(assign "$M_45HS" "$P_WLP" "45-HS-WL" 180 100 true "JMF-2025-0314")
PMX_45_JOL=$(assign "$M_45HS" "$P_JOL" "45-HS" 172 92 true "JMF-2025-0315")
echo "  EVN=$PMX_45_EVN OHR=$PMX_45_OHR WLP=$PMX_45_WLP JOL=$PMX_45_JOL"

# ---- 5K-STR: O'Hare, West Loop ----
echo "--- 5K-STR ---"
PMX_5K_OHR=$(assign "$M_5KSTR" "$P_OHR" "5K-STR" 195 115 true "JMF-2025-0401")
PMX_5K_WLP=$(assign "$M_5KSTR" "$P_WLP" "5K-STR-WL" 198 118 true "JMF-2025-0402")
echo "  OHR=$PMX_5K_OHR WLP=$PMX_5K_WLP"

# ---- 6K-HP: West Loop only ----
echo "--- 6K-HP ---"
PMX_6K_WLP=$(assign "$M_6KHP" "$P_WLP" "6K-HP-WL" 235 145 false)
echo "  WLP=$PMX_6K_WLP"

# ---- 35-FBR: Evanston, Joliet, Orland Park ----
echo "--- 35-FBR ---"
PMX_FBR_EVN=$(assign "$M_35FBR" "$P_EVN" "35-FBR" 165 88 false)
PMX_FBR_JOL=$(assign "$M_35FBR" "$P_JOL" "35-FBR" 162 85 false)
PMX_FBR_ORL=$(assign "$M_35FBR" "$P_ORL" "35-FBR" 168 90 false)
echo "  EVN=$PMX_FBR_EVN JOL=$PMX_FBR_JOL ORL=$PMX_FBR_ORL"

# ---- 4K-SLG: Evanston, Joliet, Tinley Park (seasonal) ----
echo "--- 4K-SLG ---"
PMX_SLG_EVN=$(assign "$M_4KSLG" "$P_EVN" "4K-SLG" 160 82 true "JMF-2025-0501" true "03-15" "11-30")
PMX_SLG_JOL=$(assign "$M_4KSLG" "$P_JOL" "4K-SLG" 155 78 true "JMF-2025-0502" true "03-15" "11-30")
PMX_SLG_TNL=$(assign "$M_4KSLG" "$P_TNL" "4K-SLG" 158 80 true "JMF-2025-0503" true "04-01" "11-15")
echo "  EVN=$PMX_SLG_EVN JOL=$PMX_SLG_JOL TNL=$PMX_SLG_TNL"

# ---- FF-100: All plants ----
echo "--- FF-100 ---"
PMX_FF_EVN=$(assign "$M_FF" "$P_EVN" "FF-100" 115 55 false)
PMX_FF_OHR=$(assign "$M_FF" "$P_OHR" "FF-100" 118 58 false)
PMX_FF_WLP=$(assign "$M_FF" "$P_WLP" "FF-100" 120 60 false)
PMX_FF_JOL=$(assign "$M_FF" "$P_JOL" "FF-100" 112 52 false)
PMX_FF_ORL=$(assign "$M_FF" "$P_ORL" "FF-100" 116 56 false)
PMX_FF_TNL=$(assign "$M_FF" "$P_TNL" "FF-100" 110 50 false)
echo "  EVN=$PMX_FF_EVN OHR=$PMX_FF_OHR WLP=$PMX_FF_WLP JOL=$PMX_FF_JOL ORL=$PMX_FF_ORL TNL=$PMX_FF_TNL"

# ---- 4K-BLK: West Loop, Orland Park ----
echo "--- 4K-BLK ---"
PMX_BLK_WLP=$(assign "$M_4KBLK" "$P_WLP" "4K-BLK-WL" 210 120 false)
PMX_BLK_ORL=$(assign "$M_4KBLK" "$P_ORL" "4K-BLK" 215 125 false)
echo "  WLP=$PMX_BLK_WLP ORL=$PMX_BLK_ORL"

# ---- 3K-FA: Joliet, Orland Park, Tinley Park ----
echo "--- 3K-FA ---"
PMX_FA_JOL=$(assign "$M_3KFA" "$P_JOL" "3K-FA" 130 65 false)
PMX_FA_ORL=$(assign "$M_3KFA" "$P_ORL" "3K-FA" 132 68 false)
PMX_FA_TNL=$(assign "$M_3KFA" "$P_TNL" "3K-FA" 128 62 false)
echo "  JOL=$PMX_FA_JOL ORL=$PMX_FA_ORL TNL=$PMX_FA_TNL"

# ---- SC-5K: O'Hare, West Loop ----
echo "--- SC-5K ---"
PMX_SC_OHR=$(assign "$M_SC5K" "$P_OHR" "SC-5K" 220 135 false)
PMX_SC_WLP=$(assign "$M_SC5K" "$P_WLP" "SC-5K-WL" 225 140 false)
echo "  OHR=$PMX_SC_OHR WLP=$PMX_SC_WLP"


echo ""
echo "=== Adding recipes (BOM materials) ==="

# Standard concrete recipe template (per yd³):
# CEM ~564 lbs, AGG-57 ~1700 lbs, SND ~1200 lbs, WTR ~260 lbs, WR ~5 fl_oz, AEA ~1 fl_oz (if air)

# ---- 3K-STD recipes (economical - less cement) ----
echo "--- 3K-STD recipes ---"
recipe "$PMX_3K_EVN" "$EVN_CEM1" 470 lbs "$EVN_AGG57" 1800 lbs "$EVN_SND" 1350 lbs "$EVN_WTR" 280 lbs "$EVN_WR" 4 fl_oz
recipe "$PMX_3K_JOL" "$JOL_CEM1" 470 lbs "$JOL_AGG57" 1780 lbs "$JOL_SND" 1340 lbs "$JOL_WTR" 278 lbs "$JOL_WR" 4 fl_oz
recipe "$PMX_3K_ORL" "$ORL_CEM1" 475 lbs "$ORL_AGG57" 1790 lbs "$ORL_SND" 1345 lbs "$ORL_WTR" 280 lbs "$ORL_WR" 4 fl_oz
recipe "$PMX_3K_TNL" "$TNL_CEM1" 472 lbs "$TNL_AGG57" 1795 lbs "$TNL_SND" 1348 lbs "$TNL_WTR" 279 lbs "$TNL_WR" 4 fl_oz
echo "  done (4 plants)"

# ---- 45-HS recipes (more cement, air entrainer) ----
echo "--- 45-HS recipes ---"
recipe "$PMX_45_EVN" "$EVN_CEM1" 564 lbs "$EVN_AGG57" 1700 lbs "$EVN_SND" 1200 lbs "$EVN_WTR" 260 lbs "$EVN_WR" 5 fl_oz "$EVN_AEA" 1 fl_oz
recipe "$PMX_45_OHR" "$OHR_CEM1" 568 lbs "$OHR_AGG57" 1690 lbs "$OHR_SND" 1195 lbs "$OHR_WTR" 258 lbs "$OHR_WR" 5 fl_oz "$OHR_AEA" 1 fl_oz
recipe "$PMX_45_WLP" "$WLP_CEM1" 570 lbs "$WLP_AGG57" 1685 lbs "$WLP_SND" 1190 lbs "$WLP_WTR" 256 lbs "$WLP_WR" 5 fl_oz "$WLP_AEA" 1 fl_oz
recipe "$PMX_45_JOL" "$JOL_CEM1" 562 lbs "$JOL_AGG57" 1705 lbs "$JOL_SND" 1205 lbs "$JOL_WTR" 262 lbs "$JOL_WR" 5 fl_oz "$JOL_AEA" 1 fl_oz
echo "  done (4 plants)"

# ---- 5K-STR recipes (Type III, high cement, small agg) ----
echo "--- 5K-STR recipes ---"
recipe "$PMX_5K_OHR" "$OHR_CEM3" 658 lbs "$OHR_AGG8" 1500 lbs "$OHR_SND" 1250 lbs "$OHR_WTR" 240 lbs "$OHR_HRWR" 8 fl_oz "$OHR_AEA" 1.5 fl_oz
recipe "$PMX_5K_WLP" "$WLP_CEM3" 662 lbs "$WLP_AGG8" 1490 lbs "$WLP_SND" 1245 lbs "$WLP_WTR" 238 lbs "$WLP_HRWR" 8 fl_oz "$WLP_AEA" 1.5 fl_oz
echo "  done (2 plants)"

# ---- 6K-HP recipes (Type III, very high cement, HRWR, small agg) ----
echo "--- 6K-HP recipes ---"
recipe "$PMX_6K_WLP" "$WLP_CEM3" 752 lbs "$WLP_AGG8" 1400 lbs "$WLP_SND" 1150 lbs "$WLP_WTR" 225 lbs "$WLP_HRWR" 14 fl_oz
echo "  done (1 plant)"

# ---- 35-FBR recipes (standard + reduced agg, no fiber plantMat so skip) ----
echo "--- 35-FBR recipes ---"
recipe "$PMX_FBR_EVN" "$EVN_CEM1" 517 lbs "$EVN_AGG57" 1750 lbs "$EVN_SND" 1280 lbs "$EVN_WTR" 270 lbs "$EVN_WR" 5 fl_oz
recipe "$PMX_FBR_JOL" "$JOL_CEM1" 515 lbs "$JOL_AGG57" 1745 lbs "$JOL_SND" 1275 lbs "$JOL_WTR" 268 lbs "$JOL_WR" 5 fl_oz
recipe "$PMX_FBR_ORL" "$ORL_CEM1" 520 lbs "$ORL_AGG57" 1748 lbs "$ORL_SND" 1278 lbs "$ORL_WTR" 270 lbs "$ORL_WR" 5 fl_oz
echo "  done (3 plants)"

# ---- 4K-SLG recipes (cement + partial, air entrainer, DOT) ----
echo "--- 4K-SLG recipes ---"
recipe "$PMX_SLG_EVN" "$EVN_CEM1" 282 lbs "$EVN_AGG57" 1750 lbs "$EVN_SND" 1280 lbs "$EVN_WTR" 268 lbs "$EVN_WR" 5 fl_oz "$EVN_AEA" 1 fl_oz
recipe "$PMX_SLG_JOL" "$JOL_CEM1" 280 lbs "$JOL_AGG57" 1745 lbs "$JOL_SND" 1278 lbs "$JOL_WTR" 266 lbs "$JOL_WR" 5 fl_oz "$JOL_AEA" 1 fl_oz
recipe "$PMX_SLG_TNL" "$TNL_CEM1" 284 lbs "$TNL_AGG57" 1752 lbs "$TNL_SND" 1282 lbs "$TNL_WTR" 270 lbs "$TNL_WR" 5 fl_oz "$TNL_AEA" 1 fl_oz
echo "  done (3 plants)"

# ---- FF-100 recipes (very low cement, high water, max sand) ----
echo "--- FF-100 recipes ---"
recipe "$PMX_FF_EVN" "$EVN_CEM1" 100 lbs "$EVN_SND" 2800 lbs "$EVN_WTR" 420 lbs
recipe "$PMX_FF_OHR" "$OHR_CEM1" 100 lbs "$OHR_SND" 2800 lbs "$OHR_WTR" 420 lbs
recipe "$PMX_FF_WLP" "$WLP_CEM1" 100 lbs "$WLP_SND" 2800 lbs "$WLP_WTR" 420 lbs
recipe "$PMX_FF_JOL" "$JOL_CEM1" 100 lbs "$JOL_SND" 2800 lbs "$JOL_WTR" 420 lbs
recipe "$PMX_FF_ORL" "$ORL_CEM1" 100 lbs "$ORL_SND" 2800 lbs "$ORL_WTR" 420 lbs
recipe "$PMX_FF_TNL" "$TNL_CEM1" 100 lbs "$TNL_SND" 2800 lbs "$TNL_WTR" 420 lbs
echo "  done (6 plants)"

# ---- 4K-BLK recipes (standard + pigment not in PM, so skip pigment) ----
echo "--- 4K-BLK recipes ---"
recipe "$PMX_BLK_WLP" "$WLP_CEM1" 540 lbs "$WLP_AGG8" 1650 lbs "$WLP_SND" 1220 lbs "$WLP_WTR" 255 lbs "$WLP_WR" 5 fl_oz "$WLP_AEA" 1 fl_oz
recipe "$PMX_BLK_ORL" "$ORL_CEM1" 545 lbs "$ORL_AGG8" 1645 lbs "$ORL_SND" 1215 lbs "$ORL_WTR" 253 lbs "$ORL_WR" 5 fl_oz "$ORL_AEA" 1 fl_oz
echo "  done (2 plants)"

# ---- 3K-FA recipes (reduced cement, high sand) ----
echo "--- 3K-FA recipes ---"
recipe "$PMX_FA_JOL" "$JOL_CEM1" 350 lbs "$JOL_AGG57" 1820 lbs "$JOL_SND" 1380 lbs "$JOL_WTR" 275 lbs "$JOL_WR" 4 fl_oz
recipe "$PMX_FA_ORL" "$ORL_CEM1" 352 lbs "$ORL_AGG57" 1815 lbs "$ORL_SND" 1375 lbs "$ORL_WTR" 273 lbs "$ORL_WR" 4 fl_oz
recipe "$PMX_FA_TNL" "$TNL_CEM1" 348 lbs "$TNL_AGG57" 1825 lbs "$TNL_SND" 1385 lbs "$TNL_WTR" 277 lbs "$TNL_WR" 4 fl_oz
echo "  done (3 plants)"

# ---- SC-5K recipes (Type III, low slump, small agg, HRWR) ----
echo "--- SC-5K recipes ---"
recipe "$PMX_SC_OHR" "$OHR_CEM3" 700 lbs "$OHR_AGG8" 1450 lbs "$OHR_SND" 1200 lbs "$OHR_WTR" 230 lbs "$OHR_HRWR" 10 fl_oz "$OHR_AEA" 1.5 fl_oz
recipe "$PMX_SC_WLP" "$WLP_CEM3" 705 lbs "$WLP_AGG8" 1445 lbs "$WLP_SND" 1195 lbs "$WLP_WTR" 228 lbs "$WLP_HRWR" 10 fl_oz "$WLP_AEA" 1.5 fl_oz
echo "  done (2 plants)"

echo ""
echo "=== SEED COMPLETE ==="
echo "Created plant assignments and recipes for 10 mixes across 6 plants."
