import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "scripts" / "art_manifest.json"
ARTISTS = ROOT / "src" / "content" / "artists"
ARTWORKS = ROOT / "src" / "content" / "artworks"
EXHIBITIONS = ROOT / "src" / "content" / "exhibitions"
STORIES = ROOT / "src" / "content" / "stories"
SITE = ROOT / "src" / "content" / "site.json"

for d in (ARTISTS, ARTWORKS, EXHIBITIONS, STORIES):
    d.mkdir(parents=True, exist_ok=True)
    for p in d.glob("*.md"):
        p.unlink()

works = json.loads(MANIFEST.read_text(encoding="utf-8"))

personas = [
    {
        "slug": "mara-ellis",
        "name": "Mara Ellis",
        "location": "Lisbon, Portugal",
        "nationality": "Portuguese",
        "born": "1984",
        "focus": ["Painting", "Works on Paper"],
        "bio": "Mara Ellis paints slow, accumulative surfaces that sit between landscape and memory. Working from sketches made along the Atlantic coast, she builds thin layers of oil until light seems to come from inside the picture.\n\nHer work has been shown in small independent spaces across Portugal and Spain, and is held in several private collections.",
    },
    {
        "slug": "jonah-rey",
        "name": "Jonah Rey",
        "location": "Chicago, IL",
        "nationality": "American",
        "born": "1979",
        "focus": ["Prints", "Works on Paper"],
        "bio": "Jonah Rey is a printmaker interested in repetition, error and the evidence of the hand. He works between etching and monotype, letting plates degrade over a series so that each impression carries the history of the last.\n\nHe teaches printmaking at a community studio and runs a small press out of his garage.",
    },
    {
        "slug": "sana-cho",
        "name": "Sana Cho",
        "location": "Vancouver, BC",
        "nationality": "Korean-Canadian",
        "born": "1990",
        "focus": ["Textile", "Ceramics"],
        "bio": "Sana Cho makes textiles and vessels that treat pattern as a form of notation. Her surfaces gather motifs from domestic craft traditions and rework them into quiet, repeating systems.\n\nShe studied fibre arts in Seoul and Vancouver, and often collaborates with dancers on wearable installations.",
    },
    {
        "slug": "elias-varga",
        "name": "Elias Varga",
        "location": "Budapest, Hungary",
        "nationality": "Hungarian",
        "born": "1968",
        "focus": ["Painting"],
        "bio": "Elias Varga works in oil on panel, building dense interiors and landscapes out of restrained, almost architectural colour. His paintings take months to finish and are usually made in pairs.\n\nHe has exhibited widely in Central Europe and keeps a studio in a former printing works near the Danube.",
    },
    {
        "slug": "nadia-okafor",
        "name": "Nadia Okafor",
        "location": "Lagos, Nigeria",
        "nationality": "Nigerian",
        "born": "1987",
        "focus": ["Photography", "Sculpture"],
        "bio": "Nadia Okafor moves between photography and small-scale sculpture, studying how presence is recorded and then remade. Her photographs favour long exposures and ordinary rooms; her objects are cast from everyday furniture.\n\nHer work has appeared in group exhibitions in Lagos, London and Cape Town.",
    },
    {
        "slug": "tomas-lind",
        "name": "Tomas Lind",
        "location": "Oslo, Norway",
        "nationality": "Norwegian",
        "born": "1975",
        "focus": ["Painting", "Prints"],
        "bio": "Tomas Lind makes paintings and prints about weather, distance and the northern horizon. He works in long series, returning to the same view until it becomes a kind of measuring device.\n\nHe is based in Oslo and spends part of each year painting on the coast.",
    },
    {
        "slug": "ines-moreau",
        "name": "Ines Moreau",
        "location": "Marseille, France",
        "nationality": "French",
        "born": "1992",
        "focus": ["Works on Paper", "Prints", "Drawing"],
        "bio": "Ines Moreau draws and prints from observation, using paper as a place to think in public. Her works often begin as quick notations and end as large, patient compositions.\n\nShe co-runs a small artist-run reading room in Marseille and publishes an occasional zine of drawings.",
    },
    {
        "slug": "ravi-anand",
        "name": "Ravi Anand",
        "location": "Mumbai, India",
        "nationality": "Indian",
        "born": "1981",
        "focus": ["Sculpture", "Ceramics", "Textile"],
        "bio": "Ravi Anand works with clay, fibre and cast metal, making objects that hold the trace of their making. He is interested in the boundary between vessel and figure, and in surfaces that record touch.\n\nHis studio practice is shared with a ceramics collective in Mumbai.",
    },
]


def yaml_str(value):
    return json.dumps(value, ensure_ascii=False)


def write_md(folder, slug, frontmatter, body):
    lines = ["---"]
    for key, value in frontmatter.items():
        if isinstance(value, bool):
            lines.append(f"{key}: {'true' if value else 'false'}")
        elif isinstance(value, (int, float)):
            lines.append(f"{key}: {value}")
        elif isinstance(value, list):
            lines.append(f"{key}: {json.dumps(value, ensure_ascii=False)}")
        elif value is None:
            continue
        else:
            lines.append(f"{key}: {yaml_str(value)}")
    lines.append("---")
    lines.append("")
    lines.append(body.strip())
    lines.append("")
    (folder / f"{slug}.md").write_text("\n".join(lines), encoding="utf-8")


# --- assign artists -------------------------------------------------------
artist_queue = {a["slug"]: [] for a in personas}
for w in works:
    cat = w["category"]
    matches = [a for a in personas if cat in a["focus"]]
    pool = matches or personas
    chosen = min(pool, key=lambda a: (len(artist_queue[a["slug"]]), personas.index(a)))
    artist_queue[chosen["slug"]].append(w["slug"])
    w["artist"] = chosen["slug"]

for a in personas:
    write_md(
        ARTISTS,
        a["slug"],
        {
            "name": a["name"],
            "location": a["location"],
            "nationality": a["nationality"],
            "born": a["born"],
        },
        a["bio"],
    )

# --- artwork descriptions -------------------------------------------------
mood_line = {
    "Calm": "A quiet {subject} held in soft, unhurried light.",
    "Bold": "A confident {subject} built from strong contrasts and decisive edges.",
    "Romantic": "An atmospheric {subject} that lingers on changing light.",
    "Transcendent": "A luminous {subject} that seems to open beyond its frame.",
}
category_line = {
    "Painting": "The surface is worked in layered passages, with colour carrying the emotional weight.",
    "Works on Paper": "Wash and line show the artist's thinking as much as the finished image.",
    "Prints": "The printed line is disciplined and exact, yet the composition keeps a human irregularity.",
    "Sculpture": "Its silhouette shifts as you move around it, rewarding a slower look.",
    "Ceramics": "The glazed surface catches the room's light, moving between matte and reflection.",
    "Textile": "Woven structure and colour meet here, so the surface reads as both image and object.",
    "Photography": "The photograph holds a moment of stillness inside a restless world.",
    "Drawing": "The drawing keeps the speed of the hand and the patience of the eye in the same frame.",
}
subject_word = {
    "Landscape": "landscape",
    "Cityscape": "city view",
    "Seascape": "seascape",
    "Interior": "interior",
    "Portrait": "portrait",
    "Abstract": "composition",
}

for w in works:
    desc = (
        mood_line[w["mood"]].format(subject=subject_word[w["subject"]])
        + " "
        + category_line[w["category"]]
        + " "
        + f"Shown here as a high-resolution placeholder from the open-access collection; in the gallery it is presented as {w['medium'][:80].lower()}."
    )
    w["description"] = desc
    fm = {
        "title": w["title"],
        "artist": w["artist"],
        "image": w["image"],
        "thumb": w["thumb"],
        "alt": w["alt"],
        "year": w["year"],
        "medium": w["medium"],
        "dimensions": w["dimensions"],
        "category": w["category"],
        "mood": w["mood"],
        "subject": w["subject"],
        "colors": w["color_hexes"],
        "width": w["width"],
        "height": w["height"],
        "credit": w["credit"],
        "source": w["source"],
        "featured": w["featured"],
        "isNew": w["isNew"],
    }
    write_md(ARTWORKS, w["slug"], fm, desc)

# --- stories --------------------------------------------------------------
by_cat = {}
for w in works:
    by_cat.setdefault(w["category"], []).append(w)

stories = [
    {
        "slug": "the-slow-gaze",
        "title": "The Slow Gaze: On Looking Longer",
        "date": "2026-10-18",
        "author": "Ari Mensah",
        "cover": by_cat["Painting"][0]["image"],
        "excerpt": "A gallery is a place for duration. What happens when we stop moving and let a single work set the pace?",
        "body": "A gallery is a place for duration. The architecture asks us to walk, but the work asks us to stop. Somewhere between those two instructions is the beginning of looking.\n\nIn our current hang, several paintings reward a longer stay. Stand with them for three minutes and the surface begins to separate into decisions: a scumble here, a hesitation there, a passage repainted until the light changed its mind.\n\nThis is not the same as reading an artwork. It is closer to keeping it company. The eye adjusts, the room quiets, and the picture starts to offer less, not more, which is often the sign that it has more to give.\n\nWe have placed a few benches at deliberate distances. Use them. The best view is rarely the first one.",
    },
    {
        "slug": "studio-visit-mara-ellis",
        "title": "Studio Visit: Mara Ellis",
        "date": "2026-09-02",
        "author": "Ines Moreau",
        "cover": next(w for w in works if w["slug"] == artist_queue["mara-ellis"][0])["image"],
        "excerpt": "In a narrow Lisbon studio, the paintings are stacked like weather fronts. We talked about patience, coastal light and the discipline of leaving things alone.",
        "body": "Mara Ellis works with the window open. The studio is narrow, white, and mostly empty apart from a wall of canvases turned face to the plaster. She keeps them that way for weeks, she says, so that they have to earn their way back out.\n\nWe looked at three paintings in progress. Each had a horizon, though none of them were exactly landscapes. Ellis describes this as 'painting the weather after it has already passed.'\n\nThe conversation kept returning to patience: how long to wait, when to stop, how to tell the difference between a finished painting and a tired one. Her answer was practical. 'Leave it alone until you forget what you did. Then look again.'\n\nHer current work is included in Quiet Structures, on view through January.",
    },
    {
        "slug": "notes-on-colour",
        "title": "Notes on Colour, Drawn from the Collection",
        "date": "2026-08-11",
        "author": "Tomas Lind",
        "cover": by_cat["Textile"][0]["image"],
        "excerpt": "Ultramarine, ochre, dust. A short field guide to the colours doing the quiet work in the current hang.",
        "body": "Colour in a gallery is never only colour. It is also proximity: what sits next to what, and how the room changes between one wall and the next.\n\nThis season we have let earths and blues carry the conversation. Ochre and umber keep the light warm; a single ultramarine note can make an entire room feel cooler without changing the temperature.\n\nLook for the places where a painter uses a colour to stand in for something it cannot depict: a shadow that becomes violet, a sea that becomes a flat grey-green plane. These are not failures of description. They are the picture thinking out loud.\n\nA short reading list is available at the front desk, along with a colour guide for the current hang.",
    },
    {
        "slug": "making-room-for-duration",
        "title": "Making Room for Duration",
        "date": "2026-06-24",
        "author": "Ari Mensah",
        "cover": by_cat["Sculpture"][0]["image"],
        "excerpt": "On benches, thresholds and the small architecture that helps visitors stay a little longer.",
        "body": "The bench is an underrated tool of curation. It changes the speed of an exhibition simply by existing, and it gives permission to stay without pretending to be busy.\n\nWe have been rethinking the rooms with duration in mind: fewer objects on each wall, longer sightlines, and places to sit that face the work rather than the exit. The goal is not to slow everyone down. It is to make slowness possible.\n\nThis also means accepting that some visitors will see very little. A single encounter, given enough time, can be more useful than a complete tour taken at speed.\n\nIf you find a work you want to return to, note its number at the desk. We will tell you where it is hanging and when the room is quietest.",
    },
]

for s in stories:
    write_md(
        STORIES,
        s["slug"],
        {
            "title": s["title"],
            "date": s["date"],
            "author": s["author"],
            "cover": s["cover"],
            "excerpt": s["excerpt"],
        },
        s["body"],
    )

# --- exhibitions ----------------------------------------------------------
exhibitions = [
    {
        "slug": "quiet-structures",
        "title": "Quiet Structures",
        "start": "2026-10-01",
        "end": "2027-01-17",
        "summary": "Paintings, textiles and vessels that treat structure as a form of attention. Eight artists, one long conversation about edges, rhythm and rest.",
        "cover": by_cat["Painting"][1]["image"],
        "works": [w["slug"] for w in works if w["category"] in ("Painting", "Textile")][:9],
        "body": "Quiet Structures brings together works that build their intensity slowly. There are no grand gestures here, or rather the gestures are small and repeated until they become structural.\n\nThe exhibition moves between painting, textile and ceramic, following a shared interest in the edge: the place where a colour stops, a weave turns, or a form meets air. Taken together, the works propose that attention is itself a kind of architecture.\n\nWorks are drawn from the studio's open-access placeholder collection and presented as a study in hanging and sequence.",
    },
    {
        "slug": "paper-weather",
        "title": "Paper Weather",
        "start": "2025-03-08",
        "end": "2025-06-01",
        "summary": "A survey of works on paper and prints where atmosphere is built from line, dust and repetition.",
        "cover": by_cat["Prints"][0]["image"],
        "works": [w["slug"] for w in works if w["category"] in ("Works on Paper", "Prints")][:9],
        "body": "Paper Weather looked at the way works on paper hold time. Prints and drawings are often made quickly and read slowly, and this exhibition leaned into that asymmetry.\n\nThe selection moved from quick notations to fully resolved etchings, tracing how a mark becomes a weather system. The hang was deliberately dense, so that small differences between neighbouring sheets could do the work.\n\nThis exhibition closed in June 2025.",
    },
    {
        "slug": "material-memory",
        "title": "Material Memory",
        "start": "2024-09-14",
        "end": "2024-12-15",
        "summary": "Textiles, ceramics and sculpture considered as records of touch, use and repair.",
        "cover": by_cat["Textile"][1]["image"],
        "works": [w["slug"] for w in works if w["category"] in ("Textile", "Ceramics", "Sculpture")][:9],
        "body": "Material Memory gathered objects that remember being handled. Woven surfaces, glazed vessels and cast forms were shown at close range, with low plinths and generous spacing.\n\nThe exhibition asked a simple question: what does an object know that an image cannot show? The answer, in room after room, was texture, weight and the evidence of repair.\n\nThis exhibition closed in December 2024.",
    },
]

for e in exhibitions:
    write_md(
        EXHIBITIONS,
        e["slug"],
        {
            "title": e["title"],
            "start": e["start"],
            "end": e["end"],
            "summary": e["summary"],
            "cover": e["cover"],
            "works": e["works"],
        },
        e["body"],
    )

# --- site settings --------------------------------------------------------
site = {
    "main": {
        "id": "main",
        "title": "ArtStudio by GraFX",
        "tagline": "Art is the centre of our practice",
        "about": "GraFX is an art and visual communication studio based in Lalitpur, Nepal. Our artists, designers, editors, animators and filmmakers turn research, public information and human stories into illustration, films, publications, identities and exhibitions. Our portfolio draws on more than a decade of creative practice through our partnership with Anweshan.",
        "contactStart": "If you have a story that needs a visual form, a report that needs to become readable, an animation that must explain a process or an exhibition that needs a clear curatorial idea, tell us what the work needs to do and who it needs to reach. We will bring together the right combination of artists, designers, editors, filmmakers and production specialists.",
        "metaDescription": "GraFX is a Nepal-based art and visual communication studio creating illustration, animation, films, publications, identities and exhibitions for complex and important stories.",
        "address": "Talchikhel, Lalitpur, Nepal",
        "email": "info@grafxint.com",
        "website": "https://www.grafxint.com",
        "instagram": "https://instagram.com/grafxint",
        "disciplines": [
            {"name": "Illustration and visual worlds", "description": "We create original illustration, icon systems, characters, environments and visual styles for publications, campaigns, animation and digital use.", "preview": "/uploads/self-portrait.webp"},
            {"name": "Exhibitions and curation", "description": "We shape exhibitions from concept to installation: curatorial research, image selection, sequencing, spatial planning, printing, framing, installation and documentation.", "preview": "/uploads/the-tub.webp"},
            {"name": "Art direction", "description": "We define the visual language that holds a project together: central idea, colour, typography, illustration style, photography treatment, composition and production guidance.", "preview": "/uploads/still-life.webp"},
            {"name": "Motion and character", "description": "We bring illustration into movement through 2D animation, line animation, motion graphics, explainers and short social films.", "preview": "/uploads/seascape.webp"},
            {"name": "Photography and visual archives", "description": "We photograph people, programmes, events and places with an editorial eye, and help organisations review and organise existing photographs into exhibitions, books and digital collections.", "preview": "/uploads/remembrance-of-italy.webp"}
        ],
    }
}
SITE.write_text(json.dumps(site, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

print("artists:", len(personas))
print("artworks:", len(works))
print("stories:", len(stories))
print("exhibitions:", len(exhibitions))
print("artist loads:", {k: len(v) for k, v in artist_queue.items()})
