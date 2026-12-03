#!/bin/sh
set -e
cd "$(dirname "$0")"
cat src/head.html src/app_a.js src/app_b.js src/app_c.js src/app_data.js src/app_d.js src/app_e.js src/app_f.js src/tail.html > "我与地坛-地坛三维实景.html"
bytes=$(wc -c < "我与地坛-地坛三维实景.html" | tr -d " ")
echo "已生成 我与地坛-地坛三维实景.html（${bytes} 字节）"
