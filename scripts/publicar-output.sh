#!/usr/bin/env bash
# Publica una carpeta en la rama `output`, dentro de una subcarpeta, sin tocar las demás
# subcarpetas de la rama.
#
# Uso: bash scripts/publicar-output.sh <carpeta-origen> <subcarpeta-destino>
#
# - La rama se reescribe como un único commit (sin historial), así el repo no crece cada día.
# - --force-with-lease evita pisar una publicación simultánea; si pasa, reintenta.
# - Si el contenido no cambió, no hace push.
set -euo pipefail

origen="$1"
destino="$2"
rama="${RAMA_SALIDA:-output}"
origen="$(cd "$origen" && pwd)"
gitdir="$(git rev-parse --absolute-git-dir)"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

for intento in 1 2 3 4; do
  trabajo="$(mktemp -d)"
  indice="$(mktemp -u)"
  base=""
  if git fetch --quiet --depth=1 origin "refs/heads/${rama}:refs/remotes/origin/${rama}" 2>/dev/null; then
    base="$(git rev-parse "refs/remotes/origin/${rama}")"
    git archive "$base" | tar -x -C "$trabajo"
  fi

  rm -rf "${trabajo:?}/${destino}"
  mkdir -p "${trabajo}/${destino}"
  cp -R "${origen}/." "${trabajo}/${destino}/"
  cat > "${trabajo}/README.md" <<'EOF'
# Rama `output`

Imágenes generadas por GitHub Actions para el README del perfil (no editar a mano):

- `camioncito/`: camioncito de entregas sobre la cuadrícula de contribuciones (scripts/camioncito.mjs).
- `culebrita/`: culebrita de contribuciones (Platane/snk), enmarcada en el estilo Comprobante.
- `estadisticas/`: tarjeta de estadísticas anterior; el README ya no la usa y nada la actualiza.
EOF

  (cd "$trabajo" && GIT_DIR="$gitdir" GIT_WORK_TREE="$trabajo" GIT_INDEX_FILE="$indice" git add -A .)
  arbol="$(GIT_DIR="$gitdir" GIT_INDEX_FILE="$indice" git write-tree)"
  rm -f "$indice"

  if [ -n "$base" ] && [ "$arbol" = "$(git rev-parse "${base}^{tree}")" ]; then
    echo "Sin cambios en ${rama}/${destino}."
    rm -rf "$trabajo"
    exit 0
  fi

  commit="$(git commit-tree "$arbol" -m "Actualiza ${destino} ($(date -u +%Y-%m-%d))")"
  rm -rf "$trabajo"

  if git push --quiet --force-with-lease="refs/heads/${rama}:${base}" origin "${commit}:refs/heads/${rama}"; then
    echo "Publicado ${destino} en ${rama} (${commit:0:7})."
    exit 0
  fi
  echo "La rama ${rama} cambió mientras se publicaba; reintento ${intento}…"
  sleep $((intento * 5))
done

echo "No se pudo publicar en ${rama}." >&2
exit 1
