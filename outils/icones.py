"""Dessine les icônes de Cran (trois barres qui montent d'un cran). Aucune bibliothèque à installer.

Usage : python outils/icones.py
"""
import struct
import zlib
from pathlib import Path

FOND = (0x12, 0x12, 0x12)
# x, y, largeur, hauteur, couleur, sur une grille de 512. Tout tient dans le cercle visible
# des icônes que certains téléphones découpent en rond.
BARRES = [
    (116, 282, 76, 100, (0x2F, 0x6F, 0x5F)),
    (218, 202, 76, 180, (0x5F, 0xB1, 0x98)),
    (320, 122, 76, 260, (0x9F, 0xE1, 0xCB)),
]
RAYON = 16
FINESSE = 4  # sous-points par pixel et par axe, pour des bords lisses


def couleur(x, y):
    for bx, by, largeur, hauteur, teinte in BARRES:
        if bx <= x < bx + largeur and by <= y < by + hauteur:
            dx = max(bx + RAYON - x, 0, x - (bx + largeur - RAYON))
            dy = max(by + RAYON - y, 0, y - (by + hauteur - RAYON))
            if dx * dx + dy * dy <= RAYON * RAYON:
                return teinte
    return FOND


def png(taille):
    pas = 512 / taille / FINESSE
    lignes = bytearray()
    for j in range(taille):
        lignes.append(0)
        for i in range(taille):
            points = [
                couleur((i * FINESSE + a + 0.5) * pas, (j * FINESSE + b + 0.5) * pas)
                for a in range(FINESSE)
                for b in range(FINESSE)
            ]
            lignes += bytes(round(sum(p[c] for p in points) / len(points)) for c in range(3))

    def bloc(nom, contenu):
        return struct.pack(">I", len(contenu)) + nom + contenu + struct.pack(">I", zlib.crc32(nom + contenu))

    entete = struct.pack(">IIBBBBB", taille, taille, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", entete) + bloc(b"IDAT", zlib.compress(bytes(lignes), 9)) + bloc(b"IEND", b"")


def svg():
    hexa = lambda c: "#%02x%02x%02x" % c
    barres = "".join(
        f'<rect x="{x}" y="{y}" width="{l}" height="{h}" rx="{RAYON}" fill="{hexa(c)}"/>' for x, y, l, h, c in BARRES
    )
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="{hexa(FOND)}"/>{barres}</svg>\n'


if __name__ == "__main__":
    dossier = Path(__file__).resolve().parent.parent / "public"
    dossier.mkdir(exist_ok=True)
    for nom, taille in [("icone-180", 180), ("icone-192", 192), ("icone-512", 512)]:
        (dossier / f"{nom}.png").write_bytes(png(taille))
    (dossier / "icone.svg").write_text(svg(), encoding="utf-8")
