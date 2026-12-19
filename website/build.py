#!/usr/bin/env python3
"""Build the static osafcom.dz website.

    npm ci              # once: Tailwind, esbuild, three.js, GSAP, Lenis
    python3 build.py    # writes ./site  (upload that folder)

Texts: src/sitecopy.py (home + interface) and content/messages/*.json (other pages).
Projects: content/projects.json. Blog: content/posts/<slug>.<lang>.md.
The header and footer are shared with the store: links and texts in ../store/lib/chrome.json,
styles in ../store/app/chrome.css.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

import markdown
import qrcode
import qrcode.image.svg
import yaml
from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
CONTENT = ROOT / "content"
PUBLIC = ROOT / "public"
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "site"
sys.path.insert(0, str(SRC))
from sitecopy import COPY  # noqa: E402

SITE = "https://osafcom.dz"
LANGS = ["fr", "en", "ar"]
PREFIX = {"fr": "", "en": "/en", "ar": "/ar"}
NAMES = {"fr": "Français", "en": "English", "ar": "العربية"}
SHORT = {"fr": "FR", "en": "EN", "ar": "AR"}
OG_LOCALE = {"fr": "fr_DZ", "en": "en_US", "ar": "ar_DZ"}
SECTORS = ["education", "health", "finance", "commerce", "software", "agri", "society"]
FEATURED = [("capital-pos", "a"), ("antik", "b"), ("mediconnect", "c"), ("namaa", "c"), ("mihfada", "c"), ("haba-dz", "b"), ("didas-parfum", "a")]
RING = ["capital-pos", "antik", "didas-parfum", "namaa", "haba-dz", "takdeer", "skilled", "musiconnect",
        "mathafg", "satim-gateway", "capital-solutions", "qaizer", "wanderlust", "thamar", "capital-menu", "noble"]
CRAFTS = {"capital": ("shot", "capital-pos"), "boutech": ("ticket", None), "web": ("shot", "didas-parfum"),
          "mobile": ("phones", "mediconnect"), "cloud": ("shot", "satim-gateway"), "consulting": ("shot", "takdeer")}
PARTNERS = [("/partners/al-watania.png", "Al Watania"), ("/partners/top-service-hydra.png", "Top Service Hydra"), ("/partners/triomphal.jpeg", "Triomphal")]
MONTHS = {
    "fr": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
    "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    "ar": ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
}


def href(lang, slug=""):
    path = PREFIX[lang] + ("/" + slug if slug else "")
    return path or "/"


def out_file(lang, slug=""):
    base = OUT / PREFIX[lang].lstrip("/") if PREFIX[lang] else OUT
    return (base / slug / "index.html") if slug else (base / "index.html")


def fmt_date(iso, lang):
    d = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    month = MONTHS[lang][d.month - 1]
    return f"{month} {d.day}, {d.year}" if lang == "en" else f"{d.day} {month} {d.year}"


def run(cmd):
    print("  $", " ".join(str(c) for c in cmd))
    subprocess.run(cmd, cwd=ROOT, check=True)


# ------------------------------------------------------------------ data
MSG = {l: json.loads((CONTENT / "messages" / f"{l}.json").read_text(encoding="utf-8")) for l in LANGS}
PROJECTS = json.loads((CONTENT / "projects.json").read_text(encoding="utf-8"))
BY_SLUG = {p["slug"]: p for p in PROJECTS}
CHROME = json.loads((ROOT.parent / "store" / "lib" / "chrome.json").read_text(encoding="utf-8"))


def loc_project(p, lang):
    m = MSG[lang]["projects"]
    desk = [i for i in p["images"] if i["kind"] == "desk"]
    phones = [i for i in p["images"] if i["kind"] == "phone"]
    t = p["text"][lang]
    return {
        "slug": p["slug"],
        "name": p["nameAr"] if lang == "ar" and p.get("nameAr") else p["name"],
        "sector": p["sector"],
        "sectorLabel": m["sectors"][p["sector"]],
        "platforms": [{"key": k, "label": m["platforms"][k]} for k in p["platforms"]],
        "cover": desk[0] if desk else None,
        "phones": phones,
        "coverKind": "desk" if desk else "phones",
        "summary": t["summary"],
        "points": t["points"],
        "stack": p["stack"],
        "link": p["link"],
        "images": p["images"],
        "qr": f"/assets/qr/{p['slug']}.svg" if p["link"]["type"] in ("live", "apk") else None,
    }


def project_order():
    first = [s for s, _ in FEATURED]
    return [BY_SLUG[s] for s in first] + [p for p in PROJECTS if p["slug"] not in first]


def load_posts():
    posts = {}
    for f in sorted((CONTENT / "posts").glob("*.md")):
        slug, lang = f.stem.rsplit(".", 1)
        raw = f.read_text(encoding="utf-8")
        _, fm, body = raw.split("---", 2)
        meta = yaml.safe_load(fm)
        posts.setdefault(slug, {})[lang] = {"meta": meta, "body": body}
    return posts


POSTS = load_posts()


def posts_for(lang):
    items = []
    for slug, versions in POSTS.items():
        v_lang = lang if lang in versions else "fr"
        v = versions[v_lang]
        meta = v["meta"]
        items.append({
            "slug": slug,
            "lang": v_lang,
            "title": meta["title"],
            "excerpt": meta.get("excerpt", ""),
            "cover": meta.get("coverImage", ""),
            "iso": meta["date"],
            "date": fmt_date(meta["date"], lang),
            "author": (meta.get("author") or {}).get("name", "OSAFCOM"),
            "author_pic": (meta.get("author") or {}).get("picture"),
            "href": href(lang, f"blog/{slug}"),
            "html": Markup(markdown.markdown(v["body"], extensions=["extra", "sane_lists"])),
        })
    return sorted(items, key=lambda x: x["iso"], reverse=True)


# ------------------------------------------------------------------ rendering
env = Environment(loader=FileSystemLoader(str(SRC / "templates")), autoescape=select_autoescape(["html"]),
                  trim_blocks=False, lstrip_blocks=False)
env.globals["href"] = href
env.globals["chrome"] = CHROME
env.globals["year"] = datetime.now().year
env.globals["is_ar"] = lambda s: bool(re.search(r"[؀-ۿ]", s))

# The online store (../store), served on the same domain by the proxy. Build with STORE_URL= (empty) to
# publish the site without it.
STORE_URL = os.environ.get("STORE_URL", "https://osafcom.dz").rstrip("/")
# Where the contact form posts. The default is the store's lead inbox; a PHP host can use /contact.php.
CONTACT_ENDPOINT = os.environ.get("CONTACT_ENDPOINT") or (f"{STORE_URL}/api/leads" if STORE_URL else "/contact.php")
VERSION = str(int(time.time()))


def base_ctx(lang, slug, page, title, description, **extra):
    c = COPY[lang]
    t = CHROME["text"][lang]
    products = [{"name": p["name"][lang], "desc": p["desc"][lang], "href": p.get("href") or href(lang, p["page"]),
                 "ext": "href" in p, "current": p.get("page") == slug} for p in CHROME["products"]]
    pages = [{"label": t[k], "href": href(lang, k), "current": slug == k or slug.startswith(k + "/")} for k in CHROME["pages"]]
    shop = [{"label": t[s["key"]], "desc": t[s["key"] + "Desc"], "href": f"{STORE_URL}/{lang}/{s['path']}"}
            for s in CHROME["shop"]] if STORE_URL else []
    langs = [{"code": l, "short": SHORT[l], "name": NAMES[l], "href": href(l, slug), "current": l == lang} for l in LANGS]
    alternates = [{"hreflang": l, "href": href(l, slug)} for l in LANGS] + [{"hreflang": "x-default", "href": href("fr", slug)}]
    ctx = {
        "lang": lang, "dir": "rtl" if lang == "ar" else "ltr", "c": c, "m": MSG[lang], "page": page,
        "path": href(lang, slug), "title": title, "description": description, "alternates": alternates,
        "og_locale": OG_LOCALE[lang], "v": VERSION, "site": SITE, "langs": langs,
        "products": products, "pages": pages, "shop": shop, "cart_href": f"{STORE_URL}/{lang}/panier",
        "search_action": f"{STORE_URL}/{lang}/boutique", "sale_terms_href": f"{STORE_URL}/{lang}/conditions",
        "home_href": href(lang), "contact_href": href(lang, "contact"), "contact_endpoint": CONTACT_ENDPOINT, "with_3d": False, "noindex": False,
        "quote_href": f"{STORE_URL}/{lang}/devis" if STORE_URL else "",
    }
    ctx.update(extra)
    return ctx


def write(lang, slug, template, ctx):
    path = out_file(lang, slug)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(env.get_template(template).render(**ctx), encoding="utf-8")


def build_pages():
    sitemap = []
    for lang in LANGS:
        c, m = COPY[lang], MSG[lang]
        projects = [loc_project(p, lang) for p in project_order()]
        steps = m["home"]["method"]["steps"]
        clients = [cl[0] for cl in m["about"]["trust"]["clients"]]

        # home
        featured = []
        for slug, size in FEATURED:
            p = loc_project(BY_SLUG[slug], lang)
            p["size"] = size
            p["tagline"] = c["work"]["taglines"][slug]
            featured.append(p)
        crafts = []
        for it in c["crafts"]["items"]:
            visual, src = CRAFTS[it["key"]]
            pj = BY_SLUG.get(src) if src else None
            item = dict(it)
            item["visual"] = visual
            item["kind"] = c["crafts"]["product"] if it["key"] in ("capital", "boutech") else c["crafts"]["service"]
            if pj:
                item["img"] = next(i for i in pj["images"] if i["kind"] == "desk") if visual == "shot" else None
                item["phones"] = [i for i in pj["images"] if i["kind"] == "phone"][:3]
            if it["key"] == "capital":
                item.update(href="https://sys.capital", ext=True)
            elif it["key"] == "boutech":
                item.update(href=href(lang, "boutech"), ext=False)
            else:
                item.update(href=href(lang, "services"), ext=False)
            crafts.append(item)
        ring_items = [next(i for i in BY_SLUG[s]["images"] if i["kind"] == "desk") for s in RING]
        write(lang, "", "home.html", base_ctx(lang, "", "home", c["meta"]["title"], c["meta"]["description"],
                                              with_3d=True, crafts=crafts, ring_items=ring_items, featured=featured,
                                              steps=steps, clients=clients))

        # projects
        counts = {s: sum(1 for p in PROJECTS if p["sector"] == s) for s in SECTORS}
        sectors = [{"key": s, "label": m["projects"]["sectors"][s], "count": counts[s]} for s in SECTORS if counts[s]]
        d = m["projects"]["drawer"]
        payload = {
            "labels": {"countOne": m["projects"]["countOne"], "countMany": m["projects"]["countMany"], "visit": d["visit"],
                       "apk": d["apk"], "soon": d["soon"], "soonNote": d["soonNote"], "features": d["features"],
                       "stack": d["stack"], "qr": d["qr"], "prev": d["prev"], "next": d["next"], "screens": d["screens"]},
            "items": [{k: p[k] for k in ("slug", "name", "sector", "sectorLabel", "summary", "points", "stack", "link", "images", "qr")}
                      | {"platforms": [x["label"] for x in p["platforms"]]} for p in projects],
        }
        pj_json = Markup(json.dumps(payload, ensure_ascii=False).replace("</", "<\\/"))
        write(lang, "projects", "projects.html", base_ctx(lang, "projects", "projects", m["projects"]["meta"]["title"],
                                                          m["projects"]["meta"]["description"], projects=projects,
                                                          sectors=sectors, projects_json=pj_json))
        # services, boutech, about, contact
        write(lang, "services", "services.html", base_ctx(lang, "services", "services", m["services"]["meta"]["title"],
                                                          m["services"]["meta"]["description"], steps=steps))
        write(lang, "boutech", "boutech.html", base_ctx(lang, "boutech", "boutech", m["boutech"]["meta"]["title"],
                                                        m["boutech"]["meta"]["description"]))
        write(lang, "about", "about.html", base_ctx(lang, "about", "about", m["about"]["meta"]["title"],
                                                    m["about"]["meta"]["description"],
                                                    partners=[{"src": s, "alt": a} for s, a in PARTNERS]))
        write(lang, "contact", "contact.html", base_ctx(lang, "contact", "contact", m["contactPage"]["meta"]["title"],
                                                        m["contactPage"]["meta"]["description"], with_3d=True))
        # blog
        posts = posts_for(lang)
        write(lang, "blog", "blog.html", base_ctx(lang, "blog", "blog", m["blogPage"]["meta"]["title"],
                                                  m["blogPage"]["meta"]["description"], posts=posts))
        for post in posts:
            more = [p for p in posts if p["slug"] != post["slug"]][:3]
            write(lang, f"blog/{post['slug']}", "post.html",
                  base_ctx(lang, f"blog/{post['slug']}", "post", f"{post['title']} — OSAFCOM", post["excerpt"][:158],
                           post=post, more=more, og_type="article", og_image=post["cover"]))
        # legal
        for kind in ("privacy", "terms"):
            doc = m[kind]
            desc = doc["summary"][0]["body"] if kind == "privacy" else doc["intro"][:158]
            write(lang, kind, "legal.html", base_ctx(lang, kind, kind, f"{doc['header']['title']} — OSAFCOM", desc, doc=doc))
        # 404 (per language folder; the root one is the French page)
        nf = base_ctx(lang, "", "404", f"{m['notFound']['title']} — OSAFCOM", m["notFound"]["subtitle"], noindex=True,
                      path=PREFIX[lang] + "/404.html")
        target = (OUT / PREFIX[lang].lstrip("/") / "404.html") if PREFIX[lang] else (OUT / "404.html")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(env.get_template("404.html").render(**nf), encoding="utf-8")

    slugs = ["", "projects", "services", "boutech", "about", "contact", "blog", "privacy", "terms"] + [f"blog/{s}" for s in POSTS]
    for slug in slugs:
        sitemap.append(slug)
    return sitemap


def write_sitemap(slugs):
    rows = ['<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for slug in slugs:
        for lang in LANGS:
            rows.append(f"  <url><loc>{SITE}{href(lang, slug)}</loc>")
            for alt in LANGS:
                rows.append(f'    <xhtml:link rel="alternate" hreflang="{alt}" href="{SITE}{href(alt, slug)}"/>')
            rows.append("  </url>")
    rows.append("</urlset>")
    (OUT / "sitemap.xml").write_text("\n".join(rows) + "\n", encoding="utf-8")
    maps = [f"Sitemap: {SITE}/sitemap.xml", *([f"Sitemap: {SITE}/store-sitemap.xml"] if STORE_URL else [])]
    (OUT / "robots.txt").write_text("User-agent: *\nAllow: /\n\n" + "\n".join(maps) + "\n", encoding="utf-8")


def write_qr():
    qdir = OUT / "assets" / "qr"
    qdir.mkdir(parents=True, exist_ok=True)
    for p in PROJECTS:
        if p["link"]["type"] in ("live", "apk"):
            img = qrcode.make(p["link"]["url"], image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=1)
            img.save(str(qdir / f"{p['slug']}.svg"))


def copy_static():
    for item in PUBLIC.iterdir():
        dest = OUT / item.name
        if item.is_dir():
            shutil.copytree(item, dest, dirs_exist_ok=True)
        else:
            shutil.copy2(item, dest)
    fonts = OUT / "assets" / "fonts"
    fonts.mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "fonts").glob("*.woff2"):
        shutil.copy2(f, fonts / f.name)
    for f in ("contact.php", ".htaccess"):
        shutil.copy2(SRC / "server" / f, OUT / f)


def build_assets():
    (OUT / "assets" / "css").mkdir(parents=True, exist_ok=True)
    run(["npx", "@tailwindcss/cli", "-i", "src/css/site.css", "-o", str(OUT / "assets/css/site.css"), "--minify"])
    for name, entry in (("site.js", "src/js/main.js"), ("home3d.js", "src/js/home3d.js")):
        run(["npx", "esbuild", entry, "--bundle", "--minify", "--format=iife", "--target=es2020",
             "--legal-comments=none", f"--outfile={OUT / 'assets/js' / name}"])


if __name__ == "__main__":
    t0 = time.time()
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    print("pages…")
    slugs = build_pages()
    write_sitemap(slugs)
    write_qr()
    print("static files…")
    copy_static()
    print("css + js…")
    build_assets()
    n = sum(1 for _ in OUT.rglob("*.html"))
    print(f"done: {n} pages in {OUT} ({time.time() - t0:.1f}s)")
