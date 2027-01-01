#!/usr/bin/env bash
# Run in a scratch directory with a copy of the four files under probes/.
set -euo pipefail
export TZ=UTC
unset KOTLIN_HOME
mkdir -p build bin lib
export TMPDIR="$PWD/build"
fetch() {
    local file=$1 url=$2 expected=$3
    if [[ ! -f $file ]]; then
        curl -fLsS --retry 2 --connect-timeout 20 --max-time 180 "$url" -o "$file.tmp"
        mv "$file.tmp" "$file"
    fi
    printf '%s  %s\n' "$expected" "$file" | sha256sum -c -
}
case "${1:-all}" in
    tnorbye|reaziii) keys=("$1") ;;
    all) keys=(tnorbye reaziii) ;;
    *) echo 'Usage: bash probes/kotlin.sh [tnorbye|reaziii|all]' >&2; exit 1 ;;
esac
for key in "${keys[@]}"; do
    target="$PWD/lib/$key"
    mkdir -p "$target"
    if [[ $key == tnorbye ]]; then
        version=2.4.21
        adapter=Tnorbye
        level=17
        compiler=7cc140e76daf416a0424a5557f99afd7ca89ebd463ea1101261e3e01c33e75cd
        fetch pele-kotlin-1.13.0.1.jar \
            https://github.com/tnorbye/pele/releases/download/kotlin-v1.13.0.1/pele-kotlin-1.13.0.1.jar \
            e536ba705b866429ef79554ae9c56b660ff7333b7082eae3acb3a7116c376188
        cp pele-kotlin-1.13.0.1.jar "$target/renderer.jar"
    else
        version=2.2.10
        adapter=Reaziii
        level=11
        compiler=302d1d8e671e5c3207e6ed62ff11fb555462a628e22a1158254dcaaf7e7394bc
        fetch pele_kotlin-ed0b6d25.tar.gz \
            https://codeload.github.com/Reaziii/pele_kotlin/tar.gz/ed0b6d25e0293c62c9195b73e404e2e25682c7e7 \
            7d0aa871b915ba0fbc5357c245aca3731d9178665a2a618e4982f921059f71bd
        sources=$(mktemp -d "$TMPDIR/reaziii.XXXXXXXX")
        tar -xzf pele_kotlin-ed0b6d25.tar.gz --strip-components=1 -C "$sources" --wildcards '*/src/main/*'
    fi
    fetch "kotlin-compiler-$version.zip" \
        "https://github.com/JetBrains/kotlin/releases/download/v$version/kotlin-compiler-$version.zip" "$compiler"
    unzip -qo "kotlin-compiler-$version.zip" -d "build/$version"
    K="$PWD/build/$version/kotlinc"
    cp "$K/lib/kotlin-stdlib.jar" "$target/"
    compile() {
        "$K/bin/kotlinc" -J-Xmx3g -J-Djava.io.tmpdir="$TMPDIR" -jvm-target "$level" "$@"
    }
    if [[ $key == reaziii ]]; then
        compile "$sources/src/main/kotlin" -d "$target/renderer.jar"
    fi
    compile probes/Worker.kt "probes/$adapter.kt" -classpath "$target/renderer.jar" -d "$target/probe.jar"
    cat > "bin/$key" <<'RUN'
#!/usr/bin/env bash
set -eu
export TZ=UTC
lib="$(dirname "$(readlink -f "$0")")/../lib/$(basename "$0")"
exec java -Duser.timezone=UTC -cp "$lib/renderer.jar:$lib/kotlin-stdlib.jar:$lib/probe.jar" WorkerKt "$@"
RUN
    chmod +x "bin/$key"
    sha256sum "$target/"*.jar
done
