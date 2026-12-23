"""Dibuja public/img/mapa.svg: mapa propio de la Tierra Media para el fondo del estilo «Pergamino»."""
import math, random
random.seed(11)
o = []
def smooth(p):
    d = f'M{p[0][0]} {p[0][1]}'
    for i in range(1, len(p) - 1):
        d += f'Q{p[i][0]} {p[i][1]} {(p[i][0]+p[i+1][0])/2:.1f} {(p[i][1]+p[i+1][1])/2:.1f}'
    return d + f'L{p[-1][0]} {p[-1][1]}'
def rough(p, n=5, j=2.2):
    r = []
    for (a, b), (c, d) in zip(p, p[1:]):
        for k in range(n):
            t = k / n; r.append((round(a+(c-a)*t+random.uniform(-j, j), 1), round(b+(d-b)*t+random.uniform(-j, j), 1)))
    return r + [p[-1]]
def path(d, w=1, op=.8, extra=''): o.append(f'<path d="{d}" stroke-width="{w}" opacity="{op}" {extra}/>')

coast = [(384,-5),(372,45),(350,70),(326,72),(316,50),(300,48),(284,62),(262,72),(245,95),(232,125),(224,150),(236,172),(262,176),(276,160),(296,152),(297,168),(274,182),(268,202),(290,222),(320,235),(350,238),(362,260),(385,285),(388,305),(375,330),(354,362),(390,372),(430,365),(470,362),(486,385),(500,398),(520,392),(545,402),(552,430),(561,460),(552,490),(545,520),(522,568)]
c = rough(coast)
o.append(f'<path d="{smooth(c)}L-5 568L-5 -5z" fill="#cdbd92" fill-opacity=".35" stroke="none"/>')
path(smooth(c), 1.5, .95)
for k in (1, 2, 3):   # líneas de agua paralelas a la costa
    path(smooth([(round(x-k*4.5, 1), round(y+(k*2.5 if y > 340 else 0), 1)) for x, y in c]), .6, .5-.12*k)
rivers = [
    [(543,92),(560,130),(558,175),(566,215),(592,250),(586,280),(602,310),(590,340),(562,370),(541,397)],
    [(392,95),(385,130),(378,165),(352,200),(332,234)], [(488,120),(478,165),(462,200),(420,225),(390,250),(366,262)],
    [(506,285),(470,300),(430,300),(390,303)], [(520,238),(552,262),(588,276)], [(672,124),(688,170),(720,200),(765,222),(785,226)],
    [(500,330),(505,360),(494,388)], [(842,140),(825,180),(815,208)], [(545,425),(600,440),(660,452),(720,440)]]
for r in rivers: path(smooth(rough(r, 4, 1.8)), 1, .7)
for x, y, a, b in ((805,224,30,17), (768,390,32,9), (352,103,14,6)):
    p = [(round(x+a*math.cos(t)*random.uniform(.85,1.12), 1), round(y+b*math.sin(t)*random.uniform(.85,1.12), 1)) for t in [i*math.pi/8 for i in range(16)]]
    path(smooth(p+[p[0]]), 1.1, .9, 'fill="#cdbd92" fill-opacity=".5"')
def mount(x, y, h):
    w = h*random.uniform(.55, .75); l = random.uniform(-1, 1)
    o.append(f'<path d="M{x-w:.1f} {y:.1f}Q{x-w*.5:.1f} {y-h*.45:.1f} {x+l:.1f} {y-h:.1f}Q{x+w*.45:.1f} {y-h*.55:.1f} {x+w:.1f} {y:.1f}" fill="#efe3c5" stroke-width="1" opacity=".95"/>')
    d = ''.join(f'M{x+l+w*.14*i:.1f} {y-h+h*.2*i:.1f}l{w*.1:.1f} {h*(.62-.12*i):.1f}' for i in range(1, 5))
    path(d, .7, .7)
def chain(p, step, h):
    pts = []
    for (a, b), (c2, d) in zip(p, p[1:]):
        n = max(1, int(math.hypot(c2-a, d-b)/step))
        pts += [(a+(c2-a)*i/n+random.uniform(-5, 5), b+(d-b)*i/n+random.uniform(-3, 3)) for i in range(n)]
    for x, y in sorted(pts, key=lambda q: q[1]): mount(x, y, h*random.uniform(.75, 1.25))
chain([(500,52),(520,85),(536,125),(526,175),(512,225),(500,285)], 7, 17)
chain([(505,60),(560,68),(620,58),(685,62)], 10, 13); chain([(745,108),(800,98),(872,96)], 11, 12)
chain([(398,335),(440,322),(500,322),(560,338),(612,342)], 8, 16)
chain([(655,302),(660,340),(664,380),(674,415)], 7, 17); chain([(660,305),(720,298),(790,304),(860,302)], 9, 14)
chain([(678,418),(740,428),(800,420),(862,404)], 9, 14); chain([(293,82),(284,120),(290,150)], 9, 12); chain([(300,185),(326,215)], 9, 11)
mount(674, 122, 17); mount(716, 346, 20)
def tree(x, y): o.append(f'<path d="M{x:.1f} {y:.1f}v-2.500q-4-1-2.500-4.500 2.500-4 5 0 1.500 3.500-2.500 4.500" fill="#e2d5b0" stroke-width=".7" opacity=".85"/>')
for cx, cy, rx, ry, n in ((625,152,38,66,190), (522,252,16,15,26), (549,205,11,9,16), (402,162,8,14,16), (440,150,10,7,9), (832,186,20,14,28)):
    ps = []
    for _ in range(n):
        a = random.uniform(0, 6.28); q = math.sqrt(random.random()); ps.append((cx+rx*q*math.cos(a), cy+ry*q*math.sin(a)))
    for x, y in sorted(ps, key=lambda q: q[1]): tree(x, y)
# el viaje del Anillo
path('M362 150Q400 140 425 152T490 172L512 214 548 212Q575 245 594 276T640 318Q655 330 716 340', 1.3, .85, 'stroke="#8a2a20" stroke-dasharray="1 4"')
# rosa de los vientos
cx, cy = 150, 130
o.append(f'<circle cx="{cx}" cy="{cy}" r="26" stroke-width=".8"/><circle cx="{cx}" cy="{cy}" r="22" stroke-width=".5"/>')
for i in range(8):
    a = i*math.pi/4; R = 36 if i % 2 == 0 else 20
    l = lambda ang, r: f'{cx+r*math.sin(ang):.1f} {cy-r*math.cos(ang):.1f}'
    o.append(f'<path d="M{cx} {cy}L{l(a-.4, 7)} {l(a, R)}z" fill="#efe3c5" stroke-width=".7"/><path d="M{cx} {cy}L{l(a+.4, 7)} {l(a, R)}z" fill="#6b5630" stroke-width=".7"/>')
t = lambda x, y, s, txt, rot=0: f'<text x="{x}" y="{y}" font-size="{s}" transform="rotate({rot} {x} {y})">{txt}</text>'
txt = [t(357,140,9,'La Comarca'), t(430,110,12,'ERIADOR',-8), t(470,262,8,'Dunland'), t(552,300,14,'ROHAN',8), t(500,357,13,'GONDOR',6), t(766,366,15,'MORDOR',3), t(628,240,9,'Bosque Negro'), t(700,135,8,'Erebor'), t(462,186,7.5,'Rivendel'),
       t(616,362,8,'Ithilien',-70), t(800,262,13,'RHÛN',10), t(620,480,14,'HARAD'), t(430,415,10,'Bahía de Belfalas'), t(160,300,16,'El Gran Mar',-8), t(300,40,8,'Forochel'), t(590,38,9,'Montes Grises')]
open('public/img/mapa.svg', 'w').write(
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 562" width="2000" height="1124" preserveAspectRatio="xMidYMid slice"><defs>'
 '<radialGradient id="v" cx=".53" cy=".5" r=".75"><stop offset=".35" stop-color="#efe2c0"/><stop offset="1" stop-color="#d9c493"/></radialGradient>'
 '<radialGradient id="m"><stop offset="0" stop-color="#a5803f" stop-opacity=".22"/><stop offset="1" stop-color="#a5803f" stop-opacity="0"/></radialGradient></defs>'
 '<rect width="1000" height="562" fill="url(#v)"/>'
 + ''.join(f'<ellipse cx="{random.randint(0,1000)}" cy="{random.randint(0,562)}" rx="{random.randint(40,150)}" ry="{random.randint(25,90)}" fill="url(#m)"/>' for _ in range(26))
 + '<g opacity=".72"><g fill="none" stroke="#5d4825" stroke-linecap="round" stroke-linejoin="round">' + ''.join(o)
 + '</g><g fill="#5a2a1a" text-anchor="middle" font-family="Palatino,\'Palatino Linotype\',Georgia,serif" font-style="italic" letter-spacing="1">' + ''.join(txt) + '</g></g></svg>')
