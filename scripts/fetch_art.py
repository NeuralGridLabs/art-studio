import io
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import requests
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

ROOT = Path(__file__).resolve().parent.parent
UPLOADS = ROOT / "public" / "uploads"
MANIFEST = ROOT / "scripts" / "art_manifest.json"
UPLOADS.mkdir(parents=True, exist_ok=True)

SESSION = requests.Session()
SESSION.headers.update(
    {
        "User-Agent": "Mozilla/5.0 (compatible; art-studio-demo/1.0)",
        "Referer": "https://www.artic.edu/",
    }
)

TARGET = 30
FULL_W = 1600
THUMB_W = 600

FAMILY_COLORS = {
    "Black": "#1a1a1a",
    "Cream": "#d8d1c3",
    "Brown": "#7a5c43",
    "Red": "#a8342a",
    "Terracotta": "#bf6544",
    "Orange": "#d38a3a",
    "Gold": "#b28d3c",
    "Olive": "#6f7440",
    "Green": "#3f6b4a",
    "Teal": "#2f7d76",
    "Blue": "#3b6487",
    "Ultramarine": "#2438c9",
    "Violet": "#6a5585",
    "Rose": "#a86b76",
}

FAMILY_HEX = list(FAMILY_COLORS.values())


def hex_to_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


FAMILY_RGB = [(name, hex_to_rgb(hexv)) for name, hexv in FAMILY_COLORS.items()]


def nearest_family(rgb):
    best, bestd = None, 1e9
    for name, (r, g, b) in FAMILY_RGB:
        d = (rgb[0] - r) ** 2 + (rgb[1] - g) ** 2 + (rgb[2] - b) ** 2
        if d < bestd:
            best, bestd = name, d
    return best


def slugify(text):
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    return text[:60].strip("-") or "artwork"


def norm_title(title):
    base = re.sub(r"\s*\([^)]*\)", "", title or "")
    base = re.sub(r"[\d,\s]+$", "", base)
    return base.strip().lower()


def get_json(url, params=None, tries=4):
    for attempt in range(tries):
        try:
            r = SESSION.get(url, params=params, timeout=40)
            if r.status_code == 403:
                wait = 6 * (attempt + 1)
                print(f"  403 rate limit, waiting {wait}s", flush=True)
                time.sleep(wait)
                continue
            r.raise_for_status()
            return r.json()
        except Exception as e:
            if attempt == tries - 1:
                print(f"  request failed: {e}", flush=True)
                return None
            time.sleep(3)
    return None


def met_search(term, limit=10):
    url = "https://collectionapi.metmuseum.org/public/collection/v1.1/search"
    params = {"q": term, "isPublicDomain": "true", "hasImages": "true", "limit": limit}
    data = get_json(url, params)
    time.sleep(0.35)
    return (data or {}).get("objectIDs") or []


def met_object(oid):
    url = f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}"
    data = get_json(url)
    time.sleep(0.25)
    return data


def aic_search(term, limit=16):
    url = "https://api.artic.edu/api/v1/artworks/search"
    params = {
        "q": term,
        "fields": "id,title,image_id,artist_title,date_display,medium_display,dimensions,credit_line,is_public_domain",
        "limit": limit,
    }
    data = get_json(url, params)
    time.sleep(0.2)
    return [d for d in (data or {}).get("data", []) if d.get("image_id") and d.get("is_public_domain")]


def category_for(medium):
    m = (medium or "").lower()
    if any(k in m for k in ["photograph", "gelatin silver", "albumen", "daguerreotype", "tintype"]):
        return "Photography"
    if any(k in m for k in ["etching", "engraving", "lithograph", "woodcut", "woodblock", "aquatint", "drypoint", "mezzotint", "burin", "screenprint", "screen print"]):
        return "Prints"
    if any(k in m for k in ["sculpture", "bronze", "marble", "statuette", "carved"]):
        return "Sculpture"
    if any(k in m for k in ["textile", "silk", "cotton", "tapestry", "wool", "velvet", "embroid"]):
        return "Textile"
    if any(k in m for k in ["ceramic", "porcelain", "pottery", "earthenware", "stoneware", "faience", "terracotta"]):
        return "Ceramics"
    if "drawing" in m:
        return "Drawing"
    if any(k in m for k in ["watercolor", "gouache", "pastel", "chalk", "charcoal", "graphite", "pen and ink", "ink"]):
        return "Works on Paper"
    if any(k in m for k in ["oil", "canvas", "tempera", "panel", "fresco", "painting"]):
        return "Painting"
    return "Works on Paper"


def subject_for(title):
    t = (title or "").lower()
    def has(*words):
        return any(re.search(rf"\b{re.escape(w)}s?\b", t) for w in words)

    if has("seascape", "sea", "ocean", "harbour", "harbor", "coast", "beach", "ship", "wave", "marine"):
        return "Seascape"
    if has("portrait", "self-portrait", "woman", "man", "boy", "girl", "bust"):
        return "Portrait"
    if has("city", "cityscape", "street", "town", "square", "market", "bridge", "village"):
        return "Cityscape"
    if has("interior", "room", "parlor", "salon", "kitchen"):
        return "Interior"
    if has("landscape", "mountain", "river", "forest", "field", "garden", "park", "tree"):
        return "Landscape"
    return "Abstract"


def extract_colors(img):
    small = img.convert("RGB").copy()
    small.thumbnail((160, 160))
    q = small.quantize(colors=12, method=Image.Quantize.MEDIANCUT).convert("RGB")
    counts = q.getcolors(160 * 160) or []
    counts.sort(reverse=True)
    families = []
    for count, rgb in counts:
        lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255
        if lum > 0.95 or lum < 0.05:
            continue
        name = nearest_family(rgb)
        if name not in families:
            families.append(name)
        if len(families) >= 4:
            break
    if not families:
        families = ["Cream", "Brown", "Blue"]
    return families


def parse_dimensions(raw):
    if not raw:
        return None
    text = raw.replace("\u00d7", "x").replace("\u2013", "-")
    m = re.search(r"\(([^)]*cm[^)]*)\)", text, re.I)
    unit = "cm"
    if not m:
        m = re.search(r"([\d\s./x-]+)\s*in\.?", text, re.I)
        unit = "in"
    if not m:
        return None
    chunk = m.group(1)
    tokens = re.findall(r"(\d+(?:\.\d+)?(?:/\d+)?)", chunk)
    vals = []
    for tok in tokens:
        if "/" in tok:
            a, b = tok.split("/")
            try:
                vals.append(float(a) / float(b))
            except ZeroDivisionError:
                pass
        else:
            vals.append(float(tok))
    pairs = []
    i = 0
    while i < len(vals):
        if i + 1 < len(vals) and vals[i] >= 1 and vals[i + 1] < 1:
            pairs.append(vals[i] + vals[i + 1])
            i += 2
        else:
            pairs.append(vals[i])
            i += 1
    if len(pairs) < 2:
        return None
    w, h = pairs[0], pairs[1]
    if unit == "cm":
        w, h = w / 2.54, h / 2.54
    if w <= 0 or h <= 0:
        return None
    return round(w, 1), round(h, 1)


def process_candidate(cand, index):
    try:
        r = SESSION.get(cand["image_url"], timeout=120)
        if r.status_code == 403:
            time.sleep(8)
            r = SESSION.get(cand["image_url"], timeout=120)
        r.raise_for_status()
        img = Image.open(io.BytesIO(r.content))
        img.load()
        if img.mode in ("RGBA", "LA", "P"):
            background = Image.new("RGB", img.size, (250, 250, 248))
            converted = img.convert("RGBA")
            background.paste(converted, mask=converted.split()[-1])
            img = background
        else:
            img = img.convert("RGB")

        full = img.copy()
        if full.width > FULL_W:
            nh = round(full.height * FULL_W / full.width)
            full = full.resize((FULL_W, nh), Image.LANCZOS)
        thumb = full.copy()
        if thumb.width > THUMB_W:
            nh = round(thumb.height * THUMB_W / thumb.width)
            thumb = thumb.resize((THUMB_W, nh), Image.LANCZOS)

        colors = extract_colors(full)
        dims = parse_dimensions(cand.get("dimensions_raw"))
        cat = category_for(cand.get("medium"))
        slug = cand["slug"]
        full.save(UPLOADS / f"{slug}.webp", "WEBP", quality=82, method=6)
        thumb.save(UPLOADS / f"{slug}-thumb.webp", "WEBP", quality=78, method=6)

        return {
            "slug": slug,
            "title": cand["title"],
            "image": f"/uploads/{slug}.webp",
            "thumb": f"/uploads/{slug}-thumb.webp",
            "width": full.width,
            "height": full.height,
            "alt": cand.get("alt") or cand["title"],
            "year": cand.get("year"),
            "medium": cand.get("medium") or "Mixed media",
            "dimensions": cand.get("dimensions")
            or f"{dims[0] if dims else round(full.width / 40, 1)} \u00d7 {dims[1] if dims else round(full.height / 40, 1)} in.",
            "category": cat,
            "subject": subject_for(cand["title"]),
            "mood": "Calm",
            "colors": colors,
            "color_hexes": [FAMILY_COLORS[c] for c in colors],
            "credit": cand.get("credit") or "The Met Open Access (CC0)",
            "source": cand.get("source"),
        }
    except Exception as e:
        print(f"  process failed for {cand.get('slug')}: {e}", flush=True)
        return None


def fetch_met(seen_titles, want=26):
    queries = [
        "landscape painting",
        "portrait painting",
        "still life",
        "seascape",
        "drawing",
        "etching",
        "watercolor",
        "sculpture bronze",
        "interior painting",
        "city view",
    ]
    candidates = []
    for term in queries:
        if len(candidates) >= want:
            break
        ids = met_search(term, limit=12)
        print(f"met '{term}': {len(ids)} ids", flush=True)
        taken = 0
        for oid in ids:
            if taken >= 4:
                break
            if len(candidates) >= want:
                break
            obj = met_object(oid)
            if not obj:
                continue
            if not obj.get("isPublicDomain") or not obj.get("primaryImage"):
                continue
            title = (obj.get("title") or "").strip()
            if not title:
                continue
            nt = norm_title(title)
            if nt in seen_titles:
                continue
            seen_titles.add(nt)
            slug = slugify(title)
            if any(c["slug"] == slug for c in candidates):
                slug = f"{slug}-{oid}"
            medium = obj.get("medium") or obj.get("objectName") or ""
            date = obj.get("objectDate") or ""
            year_match = re.search(r"(\d{4})", date)
            artist_name = obj.get("artistDisplayName") or ""
            candidates.append(
                {
                    "slug": slug,
                    "title": title,
                    "image_url": obj["primaryImage"],
                    "medium": medium,
                    "dimensions_raw": obj.get("dimensions") or "",
                    "credit": obj.get("creditLine") or "The Met Open Access (CC0)",
                    "source": f"https://www.metmuseum.org/art/collection/search/{oid}",
                    "year": int(year_match.group(1)) if year_match else None,
                    "alt": f"{title}{(' by ' + artist_name) if artist_name else ''}",
                }
            )
            taken += 1
    return candidates


def fetch_aic(seen_titles, seen_slugs, want=10):
    print("filling from Art Institute of Chicago", flush=True)
    terms = [
        "etching",
        "lithograph",
        "woodblock print",
        "photograph portrait",
        "photograph landscape",
        "textile pattern",
        "tapestry",
        "ceramic vase",
        "porcelain",
        "sculpture",
    ]
    candidates = []
    for term in terms:
        if len(candidates) >= want:
            break
        term_taken = 0
        for obj in aic_search(term, limit=14):
            if len(candidates) >= want or term_taken >= 4:
                break
            title = (obj.get("title") or "").strip()
            if not title:
                continue
            nt = norm_title(title)
            if nt in seen_titles:
                continue
            slug = slugify(title)
            if slug in seen_slugs:
                continue
            seen_titles.add(nt)
            seen_slugs.add(slug)
            term_taken += 1
            year_match = re.search(r"(\d{4})", obj.get("date_display") or "")
            artist_name = obj.get("artist_title") or ""
            candidates.append(
                {
                    "slug": slug,
                    "title": title,
                    "image_url": f"https://www.artic.edu/iiif/2/{obj['image_id']}/full/1686,/0/default.jpg",
                    "medium": obj.get("medium_display") or "",
                    "dimensions_raw": obj.get("dimensions") or "",
                    "credit": obj.get("credit_line") or "Art Institute of Chicago (CC0)",
                    "source": f"https://www.artic.edu/artworks/{obj['id']}",
                    "year": int(year_match.group(1)) if year_match else None,
                    "alt": f"{title}{(' by ' + artist_name) if artist_name else ''}",
                }
            )
    return candidates


def main():
    for old in list(UPLOADS.glob("*.webp")):
        old.unlink()

    seen_titles = set()
    seen_slugs = set()
    print("fetching Met candidates...", flush=True)
    candidates = fetch_met(seen_titles, want=24)
    for c in candidates:
        seen_slugs.add(c["slug"])
    candidates += fetch_aic(seen_titles, seen_slugs, want=36)

    # balance the categories so filters are meaningful
    quotas = {
        "Painting": 6,
        "Works on Paper": 5,
        "Prints": 4,
        "Photography": 4,
        "Sculpture": 3,
        "Ceramics": 3,
        "Textile": 3,
        "Drawing": 2,
    }
    by_cat = {}
    for c in candidates:
        by_cat.setdefault(category_for(c.get("medium")), []).append(c)
    ordered = []
    for cat, quota in quotas.items():
        pool = by_cat.get(cat, [])
        ordered.extend(pool[:quota])
        by_cat[cat] = pool[quota:]
    remaining = [c for pool in by_cat.values() for c in pool]
    for c in remaining:
        if len(ordered) >= TARGET:
            break
        ordered.append(c)
    candidates = ordered[:TARGET]

    print(f"selected {len(candidates)} candidates; downloading", flush=True)
    results = []
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = {pool.submit(process_candidate, c, i): c for i, c in enumerate(candidates)}
        for fut in as_completed(futures):
            res = fut.result()
            if res:
                results.append(res)
                print(f"  ok {res['slug']} [{res['category']}] ({res['width']}x{res['height']})", flush=True)

    results.sort(key=lambda r: r["slug"])
    moods = ["Calm", "Bold", "Romantic", "Transcendent"]
    for i, r in enumerate(results):
        r["isNew"] = i < 8
        r["featured"] = i % 4 == 1
        r["mood"] = moods[i % 4]

    MANIFEST.write_text(json.dumps(results, indent=2), encoding="utf-8")
    cats = {}
    for r in results:
        cats[r["category"]] = cats.get(r["category"], 0) + 1
    print(f"wrote {len(results)} works to {MANIFEST}", flush=True)
    print(json.dumps(cats, indent=2), flush=True)


if __name__ == "__main__":
    main()
