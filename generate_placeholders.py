import os
from pathlib import Path

root = Path(__file__).parent
uploads = root / 'public' / 'uploads'
artists_dir = root / 'src' / 'content' / 'artists'
artworks_dir = root / 'src' / 'content' / 'artworks'
uploads.mkdir(parents=True, exist_ok=True)
artists_dir.mkdir(parents=True, exist_ok=True)
artworks_dir.mkdir(parents=True, exist_ok=True)

for p in list(artists_dir.glob('*.md')) + list(artworks_dir.glob('*.md')):
    p.unlink()

palette = ['#e8e7e3', '#fafaf8', '#181b27', '#5b5e6b', '#2438c9', '#9aa3d8', '#cfd3e6']

artworks = [
    ('circles', 800, 1000, 'Circles Study'),
    ('stripes', 1200, 700, 'Stripe Field'),
    ('arcs', 900, 900, 'Arc Sequence'),
    ('blocks', 700, 1100, 'Block Composition'),
    ('waves', 1100, 800, 'Wave Interval'),
    ('dots', 1000, 1200, 'Dot Constellation'),
]

def svg_wrap(w,h,inner):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><rect width="100%" height="100%" fill="#fafaf8"/>{inner}</svg>'

def circles(w,h):
    parts=[]
    r=60
    for i in range(18):
        cx=(i*97)%w; cy=(i*131)%h; rad=r + (i*13)%120
        col=palette[i%len(palette)]
        op=0.25 + (i%5)*0.12
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{rad}" fill="{col}" fill-opacity="{op:.2f}"/>')
    return svg_wrap(w,h,''.join(parts))

def stripes(w,h):
    parts=[]
    for i in range(12):
        x=int(i*w/12)
        col=palette[i%len(palette)]
        parts.append(f'<rect x="{x}" y="0" width="{int(w/12)+2}" height="{h}" fill="{col}" fill-opacity="{0.2 + (i%4)*0.2:.1f}"/>')
    parts.append(f'<rect x="0" y="{int(h*0.45)}" width="{w}" height="{int(h*0.1)}" fill="#2438c9" fill-opacity="0.35"/>')
    return svg_wrap(w,h,''.join(parts))

def arcs(w,h):
    parts=[]
    for i in range(10):
        r=60+i*40
        col=palette[i%len(palette)]
        parts.append(f'<path d="M {w*0.1} {h*0.85} A {r} {r} 0 0 1 {w*0.9} {h*0.2}" fill="none" stroke="{col}" stroke-width="{6 + i*2}" stroke-opacity="0.7"/>')
    return svg_wrap(w,h,''.join(parts))

def blocks(w,h):
    parts=[]
    sizes=[(0.4,0.35),(0.25,0.4),(0.5,0.2),(0.3,0.3),(0.45,0.25),(0.2,0.5)]
    pos=[(0.05,0.05),(0.5,0.08),(0.1,0.45),(0.62,0.5),(0.25,0.7),(0.7,0.25)]
    for i,(sz,p) in enumerate(zip(sizes,pos)):
        parts.append(f'<rect x="{int(p[0]*w)}" y="{int(p[1]*h)}" width="{int(sz[0]*w)}" height="{int(sz[1]*h)}" fill="{palette[i%len(palette)]}" fill-opacity="0.55"/>')
    parts.append(f'<rect x="{int(w*0.38)}" y="{int(h*0.38)}" width="{int(w*0.24)}" height="{int(h*0.18)}" fill="#2438c9" fill-opacity="0.5"/>')
    return svg_wrap(w,h,''.join(parts))

def waves(w,h):
    parts=[]
    for i in range(9):
        y=int(h*(0.15 + i*0.09))
        amp=20 + i*4
        col=palette[i%len(palette)]
        d=f'M 0 {y} '
        for x in range(0,w+1,40):
            yy=y + (amp if (x//40)%2==0 else -amp)
            d+=f'Q {x+20} {yy} {x+40} {y} '
        parts.append(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="5" stroke-opacity="0.7"/>')
    return svg_wrap(w,h,''.join(parts))

def dots(w,h):
    parts=[]
    for y in range(40,h,60):
        for x in range(40,w,60):
            idx=((x//60)+(y//60))%len(palette)
            r=3 + ((x*y)//12345)%7
            op=0.25 + ((x+y)%5)*0.15
            parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{palette[idx]}" fill-opacity="{op:.2f}"/>')
    return svg_wrap(w,h,''.join(parts))

generators={'circles':circles,'stripes':stripes,'arcs':arcs,'blocks':blocks,'waves':waves,'dots':dots}
for slug,w,h,title in artworks:
    (uploads / f'{slug}.svg').write_text(generators[slug](w,h), encoding='utf-8')

portraits = [
    ('mara-ellis', 'Mara Ellis', '#2438c9', '#9aa3d8'),
    ('jonah-rey', 'Jonah Rey', '#5b5e6b', '#cfd3e6'),
    ('sana-cho', 'Sana Cho', '#181b27', '#2438c9'),
]
for slug,name,c1,c2 in portraits:
    inner=f'<rect width="400" height="500" fill="{c1}"/><circle cx="200" cy="170" r="70" fill="#fafaf8" fill-opacity="0.9"/><rect x="110" y="260" width="180" height="180" rx="90" fill="{c2}" fill-opacity="0.9"/><rect x="0" y="420" width="400" height="80" fill="#181b27" fill-opacity="0.2"/>'
    (uploads / f'portrait-{slug}.svg').write_text(svg_wrap(400,500,inner), encoding='utf-8')

artists = [
    ('mara-ellis','Mara Ellis','Lisbon, Portugal','Mara Ellis composes quiet geometries that balance structure with softness.','portrait-mara-ellis.svg'),
    ('jonah-rey','Jonah Rey','Chicago, IL','Jonah Rey explores rhythm and repetition through layered color and line.','portrait-jonah-rey.svg'),
    ('sana-cho','Sana Cho','Vancouver, BC','Sana Cho works with reduced forms to study light, interval, and pause.','portrait-sana-cho.svg'),
]
for slug,name,loc,bio,photo in artists:
    (artists_dir / f'{slug}.md').write_text(f"""---
name: {name}
photo: /uploads/{photo}
location: {loc}
---

{bio}
""", encoding='utf-8')

artworks_meta = [
    ('circles-study','Circles Study','mara-ellis','circles.svg','Overlapping circular forms in shifting tones',2024,'Digital print','24 x 30 in',True,'A study of overlap and transparency through layered circular forms.'),
    ('stripe-field','Stripe Field','jonah-rey','stripes.svg','Vertical bands of color with a blue horizon',2023,'Screen print','36 x 21 in',True,'Vertical bands establish tempo while a single band anchors the field.'),
    ('arc-sequence','Arc Sequence','sana-cho','arcs.svg','Nested arcs rising from a corner',2024,'Pigment print','30 x 30 in',False,'Nested arcs trace movement as a sequence of measured intervals.'),
    ('block-composition','Block Composition','mara-ellis','blocks.svg','Interlocking rectangular blocks in muted colors',2022,'Archival print','21 x 33 in',True,'Interlocking planes explore balance, weight, and negative space.'),
    ('wave-interval','Wave Interval','jonah-rey','waves.svg','Horizontal wave lines across the page',2024,'Risograph','33 x 24 in',False,'Repeated waves register subtle shifts in rhythm and distance.'),
    ('dot-constellation','Dot Constellation','sana-cho','dots.svg','Grid of varied dots forming a constellation',2023,'Digital print','30 x 36 in',True,'A field of points gathers into a quiet, emergent constellation.'),
]
for slug,title,artist,image,alt,year,medium,dims,featured,desc in artworks_meta:
    (artworks_dir / f'{slug}.md').write_text(f"""---
title: {title}
artist: {artist}
image: /uploads/{image}
alt: {alt}
year: {year}
medium: {medium}
dimensions: "{dims}"
featured: {str(featured).lower()}
---

{desc}
""", encoding='utf-8')

print('generated')
