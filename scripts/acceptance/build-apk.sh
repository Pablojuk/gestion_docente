#!/usr/bin/env bash
set -euo pipefail
umask 077
set +x

if [[ $# != 3 ]]; then
  echo 'Uso: scripts/acceptance/build-apk.sh <raíz privada> <versionCode> <versionName>' >&2
  exit 2
fi
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
root="$(cd "$1" && pwd -P)"
version_code="$2"
version_name="$3"
case "$root/" in "$repo/"*|/mnt/*) echo 'Usa una raíz Linux privada fuera del checkout.' >&2; exit 2 ;; esac
[[ "$(stat -c '%a:%u' "$root")" == "700:$(id -u)" ]]
[[ "$version_code" =~ ^[1-9][0-9]{0,8}$ ]]
[[ "$version_name" =~ ^[0-9]+\.[0-9]+\.[0-9]+-pre[A-Za-z0-9.-]*$ ]]
trust="$root/keys/trust"
test -s "$trust/pilot-permit-signer.der"
test ! -L "$trust/pilot-permit-signer.der"
openssl pkey -pubin -inform DER -in "$trust/pilot-permit-signer.der" -noout
store="$root/keys/android-acceptance.p12"
output="$root/apk"
mkdir -p "$output"
target="$output/gestion-docente-aceptacion-$version_code.apk"
test ! -e "$target"
temp="$(mktemp -d "$output/.build.XXXXXXXX")"
trap 'unset GD_ACCEPT_APK_PASS; rm -rf -- "$temp"' EXIT
build_tools="${ANDROID_HOME:?Configura ANDROID_HOME}/build-tools/36.0.0"

cd "$repo"
if [[ -n "$(git status --porcelain)" ]]; then
  echo 'Usa un checkout limpio para etiquetar el APK con su SHA.' >&2
  exit 2
fi
code_sha="$(git rev-parse HEAD)"
npm ci
npm run mobile:sync -- android
(
  cd android
  ./gradlew --no-daemon -PmobileAuthorizedStorage=true -PmobileAcceptance=true \
    "-PmobileVersionCode=$version_code" "-PmobileVersionName=$version_name" \
    "-PmobilePermitTrustDir=$trust" :app:assembleRelease
)
unsigned=android/app/build/outputs/apk/release/app-release-unsigned.apk
"$build_tools/zipalign" -P 16 4 "$unsigned" "$temp/aligned.apk"
if [[ "$(git rev-parse HEAD)" != "$code_sha" || -n "$(git status --porcelain)" ]]; then
  echo 'El checkout cambió durante la compilación.' >&2
  exit 2
fi

read -rsp 'Contraseña del almacén de firma de aceptación: ' GD_ACCEPT_APK_PASS
printf '\n'
test -n "$GD_ACCEPT_APK_PASS"
if [[ ! -f "$store" ]]; then
  GD_ACCEPT_APK_PASS="$GD_ACCEPT_APK_PASS" keytool -genkeypair -alias gd-acceptance -keyalg RSA -keysize 3072 \
    -validity 3650 -dname 'CN=Gestion Docente Aceptacion Android' -keystore "$temp/acceptance.p12" \
    -storetype PKCS12 -storepass:env GD_ACCEPT_APK_PASS
  ln -- "$temp/acceptance.p12" "$store"
fi
test ! -L "$store"
GD_ACCEPT_APK_PASS="$GD_ACCEPT_APK_PASS" "$build_tools/apksigner" sign --ks "$store" --ks-key-alias gd-acceptance \
  --ks-pass env:GD_ACCEPT_APK_PASS --key-pass env:GD_ACCEPT_APK_PASS --out "$temp/signed.apk" "$temp/aligned.apk"
unset GD_ACCEPT_APK_PASS
"$build_tools/zipalign" -c -P 16 4 "$temp/signed.apk"
"$build_tools/apksigner" verify --print-certs "$temp/signed.apk" > "$temp/certificates.txt"
"$build_tools/aapt" dump badging "$temp/signed.apk" > "$temp/badging.txt"
grep -F "package: name='ec.gestiondocente.piloto.aceptacion' versionCode='$version_code' versionName='$version_name'" "$temp/badging.txt"
! grep -q '^application-debuggable' "$temp/badging.txt" || exit 1
python3 tests/mobile/check_auth_apk.py "$temp/signed.apk" --trust "$trust/pilot-permit-signer.der"
python3 tests/mobile/check_sqlcipher_apk.py "$temp/signed.apk"
python3 tests/mobile/check_package.py dist-mobile "$temp/signed.apk"
printf '%s\n' "$code_sha" > "$temp/code-sha.txt"
ln -- "$temp/signed.apk" "$target"
sha256sum "$target" > "$target.sha256"
mv -- "$temp/certificates.txt" "$target.certificates.txt"
mv -- "$temp/code-sha.txt" "$target.code-sha.txt"
printf '%s\n' "$target"
