#!/bin/sh
cd "$(dirname "$0")" || exit 1
if [ "$(uname -s)" = "Darwin" ]; then
    open ./index.html
else
    xdg-open ./index.html
fi
