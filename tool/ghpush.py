#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ghpush.py —— 用 GitHub Git Data API 推送本地目录（纯标准库，不走 git 协议）

用法:
  GH_TOKEN=ghp_xxx python3 ghpush.py <本地目录> <owner/repo> [--branch main]
                                     [--message "commit msg"] [--private] [--pages]

特点:
  * 先按 blob SHA 做差分，只上传变化的文件；二进制/中文路径都安全
  * 推完重新拉取远端树，逐文件比对 SHA，等于做了逐字节校验
"""

import os
import sys
import json
import base64
import hashlib
import urllib.request
import urllib.error

API = "https://api.github.com"
IGNORE = {".DS_Store", "Thumbs.db", ".git"}


def call(method, path, token, body=None, raw=False):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + token)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("User-Agent", "ghpush")
    if data:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            payload = r.read()
            return r.status, (payload if raw else json.loads(payload or b"{}"))
    except urllib.error.HTTPError as e:
        payload = e.read()
        try:
            return e.code, json.loads(payload or b"{}")
        except Exception:
            return e.code, {"raw": payload[:400].decode("utf-8", "replace")}
    except Exception as e:  # 网络层错误
        return 0, {"error": str(e)}


def blob_sha(data):
    header = b"blob %d\0" % len(data)
    return hashlib.sha1(header + data).hexdigest()


def collect(root):
    files = {}
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in IGNORE and not d.startswith(".git")]
        for fn in filenames:
            if fn in IGNORE:
                continue
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, root).replace(os.sep, "/")
            with open(full, "rb") as f:
                files[rel] = f.read()
    return files


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    root, repo = sys.argv[1], sys.argv[2]
    branch = "main"
    message = "update"
    private = False
    pages = False
    args = sys.argv[3:]
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--branch":
            branch = args[i + 1]; i += 2
        elif a == "--message":
            message = args[i + 1]; i += 2
        elif a == "--private":
            private = True; i += 1
        elif a == "--pages":
            pages = True; i += 1
        else:
            i += 1

    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if not token:
        print("缺少 GH_TOKEN")
        return 1

    # 0. 校验身份
    st, me = call("GET", "/user", token)
    if st != 200:
        print("令牌无效:", st, me)
        return 1
    login = me["login"]

    # 1. 仓库不存在就建
    st, info = call("GET", "/repos/" + repo, token)
    if st == 404:
        name = repo.split("/")[-1]
        st, info = call("POST", "/user/repos", token, {
            "name": name,
            "description": "史铁生《我与地坛》三维实景 · Three.js r160",
            "private": private,
            "auto_init": True,
        })
        if st not in (200, 201):
            print("建仓失败:", st, info)
            return 1
        print("已创建仓库:", info["html_url"])
        for _ in range(20):  # 等初始化提交就绪
            st, ref = call("GET", "/repos/%s/git/ref/heads/%s" % (repo, branch), token)
            if st == 200:
                break
            import time; time.sleep(1)
    elif st != 200:
        print("读取仓库失败:", st, info)
        return 1

    # 2. 当前 HEAD
    st, ref = call("GET", "/repos/%s/git/ref/heads/%s" % (repo, branch), token)
    if st != 200:
        print("读取分支失败:", st, ref)
        return 1
    head = ref["object"]["sha"]
    st, commit = call("GET", "/repos/%s/git/commits/%s" % (repo, head), token)
    base_tree = commit["tree"]["sha"]

    # 3. 远端树
    st, tree = call("GET", "/repos/%s/git/trees/%s?recursive=1" % (repo, base_tree), token)
    remote = {}
    for item in tree.get("tree", []):
        if item["type"] == "blob":
            remote[item["path"]] = item["sha"]

    # 4. 本地文件与差分
    local = collect(root)
    entries, changed, deleted = [], [], []
    for path, data in sorted(local.items()):
        sha = blob_sha(data)
        if remote.get(path) == sha:
            continue
        st, blob = call("POST", "/repos/%s/git/blobs" % repo, token, {
            "content": base64.b64encode(data).decode("ascii"),
            "encoding": "base64",
        })
        if st not in (200, 201):
            print("上传失败:", path, st, blob)
            return 1
        entries.append({"path": path, "mode": "100644", "type": "blob", "sha": blob["sha"]})
        changed.append(path)
    for path in remote:
        if path not in local:
            entries.append({"path": path, "mode": "100644", "type": "blob", "sha": None})
            deleted.append(path)

    if not entries:
        print("远端已是最新，无需提交。")
        print("仓库地址:", info["html_url"])
        return 0

    # 5. 建 tree / commit / 移动分支
    st, new_tree = call("POST", "/repos/%s/git/trees" % repo, token,
                        {"base_tree": base_tree, "tree": entries})
    if st not in (200, 201):
        print("建树失败:", st, new_tree)
        return 1
    st, new_commit = call("POST", "/repos/%s/git/commits" % repo, token, {
        "message": message, "tree": new_tree["sha"], "parents": [head],
    })
    if st not in (200, 201):
        print("提交失败:", st, new_commit)
        return 1
    st, upd = call("PATCH", "/repos/%s/git/refs/heads/%s" % (repo, branch), token,
                   {"sha": new_commit["sha"], "force": False})
    if st != 200:
        print("更新分支失败:", st, upd)
        return 1

    print("已推送 %d 个文件（删除 %d）：" % (len(changed), len(deleted)))
    for p in changed:
        print("   +", p)

    # 6. 回验：重新拉远端树逐字节比对
    st, tree2 = call("GET", "/repos/%s/git/trees/%s?recursive=1" % (repo, new_tree["sha"]), token)
    got = {i["path"]: i["sha"] for i in tree2.get("tree", []) if i["type"] == "blob"}
    bad = [p for p, d in local.items() if got.get(p) != blob_sha(d)]
    print("校验:", "全部一致 ✓" if not bad else ("不一致 %s" % bad))

    # 7. 可选：开 Pages
    if pages:
        st, pg = call("POST", "/repos/%s/pages" % repo, token,
                      {"source": {"branch": branch, "path": "/"}})
        if st in (200, 201):
            print("Pages 已开启:", pg.get("html_url"))
        elif st == 409:
            print("Pages 已存在:", "https://%s.github.io/%s/" % (login, repo.split("/")[-1]))
        else:
            print("Pages 未开启:", st, pg)

    print("仓库地址:", info["html_url"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
