#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v curl >/dev/null 2>&1; then
  echo "ERROR: curl is required. Install it and run this script again." >&2
  exit 1
fi

download_glb() {
  local url="$1"
  local destination="$2"
  local temp="${destination}.part"
  local magic

  mkdir -p "$(dirname "$destination")"

  if [[ -s "$destination" ]]; then
    magic="$(dd if="$destination" bs=1 count=4 2>/dev/null || true)"
    if [[ "$magic" == "glTF" ]]; then
      printf 'Already present: %s\n' "$destination"
      return
    fi
    echo "Replacing invalid or incomplete file: $destination" >&2
    rm -f "$destination"
  fi

  printf 'Downloading %s\n' "$destination"
  rm -f "$temp"
  curl --fail --location --silent --show-error \
    --retry 3 --retry-all-errors --retry-delay 2 \
    --connect-timeout 20 --max-time 240 \
    --user-agent 'ScottishShowdownAssetSetup/1.0' \
    "$url" --output "$temp"

  magic="$(dd if="$temp" bs=1 count=4 2>/dev/null || true)"
  if [[ "$magic" != "glTF" ]]; then
    echo "ERROR: Download did not produce a valid GLB: $url" >&2
    rm -f "$temp"
    exit 1
  fi

  mv "$temp" "$destination"
}

# Official Vinish.dev GLB files. Re-hosting these local copies is permitted
# under CC BY 4.0; attribution is retained in ASSETS.md and the game footer.
download_glb "https://vinish-models.pages.dev/casual-people/older-man-in-cardigan.glb" "assets/3d/characters/01-chandra-mohan.glb"
download_glb "https://vinish-models.pages.dev/casual-people/man-in-hoodie.glb" "assets/3d/characters/02-sahil.glb"
download_glb "https://vinish-models.pages.dev/casual-people/man-in-flannel-shirt.glb" "assets/3d/characters/03-namodip.glb"
download_glb "https://vinish-models.pages.dev/business-people/businessman-with-briefcase.glb" "assets/3d/characters/04-sanjay-biswas.glb"
download_glb "https://vinish-models.pages.dev/business-people/woman-with-clipboard.glb" "assets/3d/characters/05-suprita.glb"
download_glb "https://vinish-models.pages.dev/business-people/senior-executive.glb" "assets/3d/characters/06-shree-niwas.glb"
download_glb "https://vinish-models.pages.dev/casual-people/man-in-polo-shirt.glb" "assets/3d/characters/07-kausik.glb"
download_glb "https://vinish-models.pages.dev/older-people/retired-man-in-sweater-vest.glb" "assets/3d/characters/08-jaydeep.glb"
download_glb "https://vinish-models.pages.dev/business-people/man-in-three-piece-suit.glb" "assets/3d/characters/09-sanjay.glb"
download_glb "https://models.vinish.dev/people/business-man.glb" "assets/3d/characters/10-avinash.glb"
download_glb "https://vinish-models.pages.dev/business-people/man-in-blazer-and-chinos.glb" "assets/3d/characters/11-geet-avinash.glb"
download_glb "https://models.vinish.dev/people/casual-man.glb" "assets/3d/characters/12-pradip.glb"
download_glb "https://vinish-models.pages.dev/business-people/man-walking-with-phone.glb" "assets/3d/characters/13-iw.glb"
download_glb "https://vinish-models.pages.dev/business-people/man-carrying-laptop.glb" "assets/3d/characters/14-skt.glb"
download_glb "https://vinish-models.pages.dev/older-people/older-man-in-overcoat.glb" "assets/3d/characters/15-salace.glb"
download_glb "https://vinish-models.pages.dev/business-people/male-presenter.glb" "assets/3d/characters/16-pawan.glb"
download_glb "https://vinish-models.pages.dev/casual-people/man-in-shorts-and-cap.glb" "assets/3d/characters/17-coach-3.glb"
download_glb "https://vinish-models.pages.dev/casual-people/man-with-backpack.glb" "assets/3d/characters/18-kunal.glb"
download_glb "https://vinish-models.pages.dev/older-people/grandpa-in-tracksuit.glb" "assets/3d/characters/19-naresh.glb"
download_glb "https://vinish-models.pages.dev/older-people/retired-gardener.glb" "assets/3d/characters/20-huk.glb"
download_glb "https://vinish-models.pages.dev/workers-and-jobs/security-guard.glb" "assets/3d/characters/21-bihu.glb"
download_glb "https://models.vinish.dev/animations/mannequin-man.glb" "assets/3d/animations/mannequin-man.glb"

echo
echo "All licensed character assets are present."
printf 'Character models: '
find assets/3d/characters -maxdepth 1 -type f -name '*.glb' | wc -l
printf 'Animation rigs: '
find assets/3d/animations -maxdepth 1 -type f -name '*.glb' | wc -l
du -sh assets/3d
