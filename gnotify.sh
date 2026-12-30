#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail

uuid='gnotify-island@rtosta.com'
src=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
data=${XDG_DATA_HOME:-"$HOME/.local/share"}
dest="$data/gnome-shell/extensions/$uuid"
files=(extension.js metadata.json stylesheet.css LICENSE)
legacy=(island.js stylesheet-dark.css stylesheet-light.css island-dark.svg island-light.svg)

fail() { printf '%s\n' "$*" >&2; exit 1; }

if (( EUID == 0 )); then
    fail "Execute na sua conta normal, sem sudo."
fi
[[ $data == /* && ! -L $dest ]] || fail "Não foi possível usar a pasta de extensões da sua conta."
if [[ -d $dest ]] && [[ ! -f $dest/metadata.json || -L $dest/metadata.json ]] ; then
    fail "A pasta de destino já existe e não parece ser do GNotify Island."
fi
if [[ -f $dest/metadata.json ]] && ! grep -Fq "\"$uuid\"" "$dest/metadata.json"; then
    fail "A pasta de destino pertence a outra extensão."
fi

install_island() {
    command -v gnome-shell >/dev/null || fail "Instale em um computador com GNOME 50 ou 51."
    local version file
    version=$(LC_ALL=C gnome-shell --version)
    [[ $version =~ ^GNOME\ Shell\ (50|51)(\.|$) ]] ||
        fail "Esta versão do GNotify Island requer GNOME 50 ou 51. Encontrado $version."
    for file in "${files[@]}"; do
        [[ -r $src/$file ]] || fail "Falta $file. Extraia o ZIP inteiro e tente de novo."
    done
    mkdir -p -- "$dest"
    # Write only the extension's files. Leave unrelated files alone on updates.
    for file in "${files[@]}"; do
        install -m 0644 -T -- "$src/$file" "$dest/$file"
    done
    # A leftover variant stylesheet would take precedence over stylesheet.css.
    for file in "${legacy[@]}"; do
        rm -f -- "$dest/$file"
    done
    printf '%s\n' "GNotify Island instalado na sua conta." \
        "Encerre a sessão e entre novamente. Abra Extensões e ative GNotify Island." \
        "Se preferir, depois de entrar, execute o comando abaixo." \
        "gnome-extensions enable $uuid"
}

remove_island() {
    if [[ ! -d $dest ]]; then
        echo "O GNotify Island já está removido da sua conta."
        return
    fi
    if ! gnome-extensions disable "$uuid" 2>/dev/null; then
        echo "Encerre a sessão e entre novamente para concluir a remoção."
    fi
    for file in "${files[@]}" "${legacy[@]}"; do
        rm -f -- "$dest/$file"
    done
    rmdir -- "$dest" 2>/dev/null || echo "Outros arquivos na pasta foram preservados."
    echo "GNotify Island removido da sua conta."
}

case "${1:-instalar}" in
    instalar|install) install_island ;;
    remover|desinstalar|uninstall) remove_island ;;
    *) fail "Use bash gnotify.sh instalar ou bash gnotify.sh remover." ;;
esac
