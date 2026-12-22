"""
Musique pour bosser : dix morceaux originaux, synthétisés de zéro (numpy).

Vibe « bureau clinique » (l'ambiance de Severance, sans rien en reprendre) :
piano feutré tout proche qui répète un petit motif syncopé, harmonie mineure
froide (septième majeure, quarte augmentée, basse qui descend), bourdon de
synthé analogique, nappe de cordes lente, mélodie rare faite de notes longues,
réverbération froide. Chaque morceau est une recette (tempo, mesure, accords,
instruments) ; la mélodie est tirée des accords avec une graine fixe, donc le
rendu est reproductible.

    python compose.py <dossier de sortie> [id ...]

Écrit <id>.wav puis <id>.ogg (Opus 64 kb/s) et pistes.json (durées).
"""
import json
import os
import subprocess
import sys
import wave
from functools import lru_cache

import numpy as np
from scipy.signal import lfilter

SR = 44100

# ---------------------------------------------------------------- harmonie
NOMS = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6,
        "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}
QUAL = {"maj7": [0, 4, 7, 11], "maj9": [0, 4, 7, 11, 14], "m7": [0, 3, 7, 10], "m9": [0, 3, 7, 10, 14],
        "madd9": [0, 3, 7, 14], "add9": [0, 4, 7, 14], "7sus": [0, 5, 7, 10], "sus2": [0, 2, 7],
        "sus4": [0, 5, 7], "6": [0, 4, 7, 9], "m6": [0, 3, 7, 9], "7": [0, 4, 7, 10], "m": [0, 3, 7],
        "": [0, 4, 7], "69": [0, 4, 9, 14], "m11": [0, 3, 7, 10, 17],
        "mmaj7": [0, 3, 7, 11], "maj7#11": [0, 4, 7, 11, 18], "mb6": [0, 3, 7, 8], "m6/9": [0, 3, 9, 14]}
MODES = {"mineur": [0, 2, 3, 5, 7, 8, 10], "dorien": [0, 2, 3, 5, 7, 9, 10], "majeur": [0, 2, 4, 5, 7, 9, 11],
         "lydien": [0, 2, 4, 6, 7, 9, 11]}


def accord(nom):
    """« Am9 », « D/F# » → (fondamentale, intervalles, basse) en classes de hauteur."""
    basse = None
    if "/" in nom:
        nom, basse = nom.split("/")
    r = nom[:2] if len(nom) > 1 and nom[1] in "#b" else nom[:1]
    root = NOMS[r]
    return root, QUAL[nom[len(r):]], NOMS[basse] if basse else root


def voicing(nom, centre=55):
    """Les notes de l'accord serrées autour de `centre` (mi3 environ), de bas en haut."""
    root, iv, _ = accord(nom)
    base = centre - 6 + ((root - (centre - 6)) % 12)
    return [base + x for x in iv]


def basse_de(nom):
    _, _, b = accord(nom)
    return 36 + ((b - 36) % 12) if (36 + ((b - 36) % 12)) <= 43 else 24 + ((b - 24) % 12)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# ---------------------------------------------------------------- instruments
def T(d):
    return np.arange(int(d * SR)) / SR


def relache(t, d, vitesse):
    """1 jusqu'à la fin de la note, puis une extinction exponentielle (étouffoir)."""
    return np.where(t < d, 1.0, np.exp(-(t - d) * vitesse))


@lru_cache(maxsize=4096)
def piano(m, d):
    f = hz(m)
    t = T(min(d + 1.2, 4.0))
    s = np.zeros_like(t)
    for k in range(1, 8):
        s += (1 / k ** 1.3) * np.sin(2 * np.pi * f * k * 1.0004 ** k * t) * np.exp(-t * (1.3 + 0.9 * k) * (0.6 + f / 900))
    s *= np.minimum(1, t / 0.004) * relache(t, d, 6)
    return s * 0.5


@lru_cache(maxsize=4096)
def feutre(m, d):
    """Piano à feutre : marteau étouffé (peu d'harmoniques, attaque molle), micro tout près,
    pédale tenue. C'est la voix principale de l'ambiance."""
    f = hz(m)
    t = T(min(d + 2.5, 6.0))
    s = np.zeros_like(t)
    for k in range(1, 6):
        s += (1 / k ** 2.2) * np.sin(2 * np.pi * f * k * 1.0003 ** k * t) * np.exp(-t * (0.5 + 1.4 * k) * (0.5 + f / 1400))
    # Le « toc » du feutre sur la corde, grave et très court.
    toc = lfilter([0.08], [1, -0.92], np.random.default_rng(m).standard_normal(len(t))) * np.exp(-t * 90)
    s = s + toc * 0.25
    s *= np.minimum(1, t / 0.009) * relache(t, d + 0.8, 2.2)
    return s * 0.55


@lru_cache(maxsize=4096)
def arp(m, d):
    """Arpège de synthé analogique : carré adouci, filtre qui se referme vite."""
    f = hz(m)
    t = T(d + 0.15)
    s = np.zeros_like(t)
    for k in (1, 3, 5, 7, 9):
        s += np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * (2 + 9 * k))
    return s * np.minimum(1, t / 0.006) * np.clip((d + 0.15 - t) / 0.15, 0, 1) * 0.45


@lru_cache(maxsize=4096)
def ep(m, d):
    """Piano électrique en FM : attaque claire, corps rond."""
    f = hz(m)
    t = T(min(d + 1.0, 3.5))
    idx = 1.6 * np.exp(-t * 3.2)
    s = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t)) * np.exp(-t * 1.1)
    s += 0.12 * np.sin(2 * np.pi * f * 14 * t) * np.exp(-t * 30)
    s *= 1 + 0.08 * np.sin(2 * np.pi * 4.5 * t)
    return s * np.minimum(1, t / 0.002) * relache(t, d, 5) * 0.45


@lru_cache(maxsize=4096)
def celesta(m, d):
    f = hz(m)
    t = T(3.5)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 1.1)
    s += 0.45 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 2.6)
    s += 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 5.5)
    return s * np.minimum(1, t / 0.003) * 0.35


@lru_cache(maxsize=4096)
def boite(m, d):
    """Boîte à musique : plus sèche que le célesta."""
    f = hz(m)
    t = T(2.8)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.2) + 0.3 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 4)
    s += 0.12 * np.sin(2 * np.pi * f * 4.2 * t) * np.exp(-t * 7)
    return s * np.minimum(1, t / 0.001) * 0.45


@lru_cache(maxsize=4096)
def vibra(m, d):
    f = hz(m)
    t = T(min(d + 1.5, 4.0))
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 6)
    s *= np.exp(-t * 0.9) * (1 + 0.35 * np.sin(2 * np.pi * 5.2 * t)) * relache(t, d, 3)
    return s * np.minimum(1, t / 0.002) * 0.35


@lru_cache(maxsize=4096)
def flute(m, d):
    """Voix douce de synthé (triangle filtré, vibrato qui arrive)."""
    f = hz(m)
    t = T(d + 0.4)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5 * t) * np.minimum(1, t / 0.6)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    s = sum(((-1) ** (k // 2)) / k ** 2 * np.sin(k * ph) for k in (1, 3, 5, 7))
    # Un souffle à peine audible, adouci : plus fort, il couvrait tout le spectre.
    s += lfilter([0.05], [1, -0.95], np.random.default_rng(m).standard_normal(len(t))) * 0.004
    env = np.minimum(1, t / 0.08) * np.clip((d + 0.4 - t) / 0.4, 0, 1)
    return s * env * 0.3


@lru_cache(maxsize=4096)
def pulse(m, d):
    """Pulsation carrée douce, courte."""
    f = hz(m)
    t = T(d + 0.05)
    s = sum(np.sin(2 * np.pi * f * k * t) / k for k in (1, 3, 5, 7))
    return s * np.exp(-t * 6) * np.minimum(1, t / 0.004) * 0.5


@lru_cache(maxsize=512)
def nappe(notes, d, couleur):
    t = T(d + 1.6)
    s = np.zeros_like(t)
    rng = np.random.default_rng(sum(notes))
    if couleur == "cordes":  # dent de scie filtrée, archet lent
        harm = tuple((k, 0.9 / k ** 1.4) for k in range(1, 8))
    elif couleur == "chaude":
        harm = ((1, 1.0), (2, 0.35), (3, 0.15), (4, 0.06))
    else:
        harm = ((1, 1.0), (2, 0.5), (3, 0.3), (5, 0.12), (6, 0.08))
    for m in notes:
        for det in (-7, 0, 7):
            ff = hz(m) * 2 ** (det / 1200)
            for k, a in harm:
                s += a * np.sin(2 * np.pi * ff * k * t + rng.uniform(0, 6.28))
    env = np.minimum(1, t / (1.8 if couleur == "cordes" else 1.0)) * np.clip((d + 1.6 - t) / 1.6, 0, 1)
    trem = 1 + 0.1 * np.sin(2 * np.pi * 0.4 * t)
    return s * env * trem / (len(notes) * 3) * 0.5


@lru_cache(maxsize=1024)
def basse_ronde(m, d):
    f = hz(m)
    t = T(d + 0.4)
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
    return s * np.minimum(1, t / 0.03) * np.clip((d + 0.4 - t) / 0.4, 0, 1) * np.exp(-t * 0.25) * 0.5


@lru_cache(maxsize=1024)
def drone(m, d):
    """Bourdon de synthé grave : dent de scie très filtrée, deux oscillateurs désaccordés, sous-basse."""
    f = hz(m)
    t = T(d + 0.8)
    # Pas de sous-octave : elle mangeait tout le niveau et écrasait le piano.
    s = 0.5 * np.sin(2 * np.pi * f * t)
    for det in (-0.12, 0.12):
        for k in range(1, 7):
            s += 0.35 / k ** 1.6 * np.sin(2 * np.pi * (f + det) * k * t)
    s *= 1 + 0.06 * np.sin(2 * np.pi * 0.15 * t)
    return s * np.minimum(1, t / 0.5) * np.clip((d + 0.8 - t) / 0.8, 0, 1) * 0.22


@lru_cache(maxsize=1024)
def basse_piano(m, d):
    return piano(m, d) * 1.2


def bruit(seed, d):
    return np.random.default_rng(seed).standard_normal(int(d * SR))


@lru_cache(maxsize=16)
def grosse_caisse(v):
    t = T(0.35)
    f = 48 + 60 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * 0.6


@lru_cache(maxsize=16)
def balai(v):
    # Bruit coloré (ni grave ni sifflant) : un frottement, pas une averse.
    x = lfilter([0.3], [1, -0.7], np.diff(bruit(v, 0.2), prepend=0))
    t = T(0.2)
    return x * np.exp(-t * 32) * 0.02


@lru_cache(maxsize=16)
def charley(v):
    x = np.diff(np.diff(bruit(v + 50, 0.08), prepend=0), prepend=0)
    t = T(0.08)
    return lfilter([0.5], [1, -0.5], x) * np.exp(-t * 70) * 0.012


INSTR = {"feutre": feutre, "arp": arp, "piano": piano, "ep": ep, "celesta": celesta, "boite": boite, "vibra": vibra, "flute": flute, "pulse": pulse}
BASSES = {"ronde": basse_ronde, "piano": basse_piano, "drone": drone, "feutre": lambda m, d: feutre(m, d) * 1.3}
PAN = {"comp": 0.42, "lead": 0.58, "extra": 0.66, "basse": 0.5, "nappe": 0.5, "perc": 0.5}


# ---------------------------------------------------------------- motifs d'accompagnement
def motif(nom, bpb):
    """(temps, indice dans l'accord, vélocité) sur une mesure. -1 = accord plaqué."""
    if nom == "croches":
        ordre = [0, 1, 2, 3, 2, 1, 2, 3]
        return [(i / 2, ordre[i % 8], 0.9 if i % 4 == 0 else 0.6) for i in range(bpb * 2)]
    if nom == "balance":
        ordre = [0, 3, 1, 3]
        return [(i / 2, ordre[i % 4], 0.85 if i % 2 == 0 else 0.55) for i in range(bpb * 2)]
    if nom == "doubles":
        ordre = [0, 2, 1, 3]
        return [(i / 4, ordre[i % 4], 0.8 if i % 4 == 0 else 0.5) for i in range(bpb * 4)]
    if nom == "noires":
        return [(i, i % 4, 0.8 if i == 0 else 0.6) for i in range(bpb)]
    if nom == "plaque":
        return [(0, -1, 0.75), (bpb / 2 + 0.5, -1, 0.5)] if bpb == 4 else [(0, -1, 0.75)]
    if nom == "valse":
        return [(0, 0, 0.9), (1, -1, 0.5), (2, -1, 0.5)]
    if nom == "six":  # 6/8 compté en croches
        ordre = [0, 1, 2, 3, 2, 1]
        return [(i, ordre[i], 0.85 if i in (0, 3) else 0.55) for i in range(6)]
    if nom == "repete":  # deux notes du haut qui battent
        return [(i / 2, 3 - (i % 2), 0.8 if i % 4 == 0 else 0.55) for i in range(bpb * 2)]
    if nom == "syncope":  # 3 + 3 + 2 : la basse de l'accord, puis des notes qui tombent à contretemps
        return [(0, 0, 0.9), (0.5, 3, 0.4), (1.5, 2, 0.75), (2, 3, 0.4), (3, 1, 0.7), (3.5, 3, 0.4)]
    if nom == "goutte":  # une note grave, puis la même note aiguë qui revient comme une horloge
        return [(0, 0, 0.85)] + [(i, 3, 0.5 if i % 2 else 0.42) for i in range(1, bpb)]
    if nom == "pendule":  # deux notes qui se balancent, lentement
        return [(i, 2 if i % 2 else 0, 0.8 if i == 0 else 0.55) for i in range(bpb)] + [(bpb - 0.5, 3, 0.35)]
    raise ValueError(nom)


# ---------------------------------------------------------------- mélodie
# Mélodie « rare » : une ou deux notes longues par mesure, des mesures presque vides.
RARES = {
    4: [[(0, 4)], [(1, 3)], [(0, 2), (2, 2)], [(2, 2)], [(0, 3), (3, 1)], [(0.5, 3.5)]],
    3: [[(0, 3)], [(1, 2)], [(0, 2), (2, 1)]],
    6: [[(0, 6)], [(0, 3), (3, 3)], [(3, 3)]],
}
RYTHMES = {
    4: [[(0, 2), (2, 2)], [(0, 1.5), (1.5, 0.5), (2, 2)], [(0, 3), (3, 1)], [(0, 1), (1, 1), (2, 2)],
        [(1, 1), (2, 2)], [(0, 2), (2, 1), (3, 1)], [(0, 1.5), (1.5, 2.5)]],
    3: [[(0, 3)], [(0, 1.5), (1.5, 0.5), (2, 1)], [(0, 2), (2, 1)], [(0, 1), (1, 1), (2, 1)], [(1, 2)]],
    6: [[(0, 3), (3, 3)], [(0, 2), (2, 1), (3, 3)], [(0, 1), (1, 1), (2, 1), (3, 3)], [(0, 3), (3, 2), (5, 1)]],
}


def phrase(prog, gamme, rng, bpb, lo, hi, prev, rare=False):
    notes = []
    table = RARES if rare else RYTHMES
    n = len(prog)
    for i, ch in enumerate(prog):
        root, iv, _ = accord(ch)
        ct = {(root + x) % 12 for x in iv}
        r = [(0, bpb)] if i == n - 1 else table[bpb][rng.integers(len(table[bpb]))]
        for j, (b, d) in enumerate(r):
            if j == 0 or i == n - 1:
                cands = [m for m in range(lo, hi + 1) if m % 12 in ct]
            else:
                cands = [m for m in range(lo, hi + 1) if m % 12 in gamme and 0 < abs(m - prev) <= 4]
            w = np.array([np.exp(-abs(m - prev) / 2.2) for m in cands])
            m = int(rng.choice(cands, p=w / w.sum()))
            notes.append((i * bpb + b, d, m))
            prev = m
    return notes, prev


def melodie(prog, gamme, rng, bpb, lo=67, hi=83, rare=False):
    """Un thème sur deux tours de grille : question, puis réponse qui reprend le début."""
    a, prev = phrase(prog, gamme, rng, bpb, lo, hi, (lo + hi) // 2, rare)
    n = len(prog)
    moitie = (n // 2) * bpb
    debut = [x for x in a if x[0] < moitie]
    fin, _ = phrase(prog[n // 2:], gamme, rng, bpb, lo, hi, debut[-1][2] if debut else prev, rare)
    b = debut + [(t + moitie, d, m) for t, d, m in fin]
    return a + [(t + n * bpb, d, m) for t, d, m in b], 2 * n


# ---------------------------------------------------------------- recettes
PISTES = [
    # Ambiance « bureau clinique ». Pas de titres : Lucas veut une ambiance, pas des noms de morceaux.
    # Le piano feutré répète son motif, le bourdon tient le grave, la mélodie passe rarement.
    # Retirés le 22/12 : les deux morceaux restés dans la première vibe « bureau feutré »
    # (piano électrique, vibraphone, balais, nappe chaude), jugés hors sujet.
    dict(id="clinique-01", bpm=78, bpb=4, gamme=(9, "mineur"), graine=7,
         prog=["Amadd9", "Amadd9/G", "Fmaj7#11", "E7sus"], comp=("feutre", "syncope"), lead="feutre",
         extra="celesta", basse="drone", nappe="cordes", perc=None, rare=True, registre=(64, 79)),
    dict(id="clinique-02", bpm=64, bpb=4, gamme=(11, "mineur"), graine=101,
         prog=["Bmadd9", "Bmmaj7", "Gmaj7#11", "F#7sus"], comp=("feutre", "pendule"), lead="celesta",
         extra="feutre", basse="drone", nappe="froide", perc=None, rare=True, registre=(66, 81)),
    dict(id="clinique-03", bpm=66, bpb=3, gamme=(1, "mineur"), graine=23,
         prog=["C#m", "C#mmaj7", "C#m7", "F#m/A", "C#m/G#", "Amaj7#11", "F#m9", "G#7sus"], comp=("feutre", "valse"),
         lead="celesta", extra="feutre", basse="drone", nappe="cordes", perc=None, rare=True),
    dict(id="clinique-04", bpm=92, bpb=4, gamme=(4, "mineur"), graine=31,
         prog=["Em", "Cmaj7#11", "Em", "Bsus4"], comp=("arp", "doubles"), lead="feutre", extra="celesta",
         basse="drone", nappe="cordes", perc=None, rare=True, registre=(64, 79)),
    dict(id="clinique-05", bpm=60, bpb=4, gamme=(5, "mineur"), graine=41,
         prog=["Fm9", "Dbmaj7", "Bbm9", "C7sus"], comp=("feutre", "pendule"), lead="feutre", extra="vibra",
         basse="drone", nappe="cordes", perc=None, rare=True, registre=(65, 80)),
    dict(id="clinique-06", bpm=72, bpb=4, gamme=(7, "mineur"), graine=53,
         prog=["Gm", "Gmmaj7", "Gm7", "Ebmaj7#11"], comp=("arp", "repete"), lead="feutre", extra="celesta",
         basse="drone", nappe="froide", perc=None, rare=True, registre=(62, 77)),
    dict(id="clinique-07", bpm=76, bpb=4, gamme=(0, "mineur"), graine=113,
         prog=["Cm", "Cmmaj7", "Abmaj7#11", "G7sus"], comp=("feutre", "syncope"), lead="feutre",
         extra="celesta", basse="feutre", nappe="cordes", perc=None, rare=True, registre=(63, 78)),
    dict(id="clinique-08", bpm=70, bpb=4, gamme=(2, "mineur"), graine=71,
         prog=["Dm", "Dmmaj7", "Dm7", "Dm6", "Bbmaj7#11", "Gm9", "Dm/A", "A7sus"], comp=("feutre", "syncope"),
         lead="feutre", extra="celesta", basse="feutre", nappe="cordes", perc=None, rare=True, registre=(65, 81)),
    dict(id="clinique-09", bpm=58, bpb=4, gamme=(5, "mineur"), graine=83,
         prog=["Fmb6", "Dbmaj7#11", "Abmaj7/C", "C7sus"], comp=("feutre", "goutte"), lead="celesta", extra="feutre",
         basse="drone", nappe="cordes", perc=None, rare=True),
    dict(id="clinique-10", bpm=120, bpb=6, gamme=(9, "mineur"), graine=97,
         prog=["Am", "Amaj7#11/A", "Fmaj7#11", "E7sus"], comp=("feutre", "six"), lead="feutre", extra="arp",
         basse="drone", nappe="cordes", perc=None, rare=True, registre=(64, 79)),
]

# Les sections, en « unités » (un nombre de tours de grille) : ce qui joue, et à quel volume.
SECTIONS = [
    ("intro", 1, dict(comp=0.8)),
    ("entree", 1, dict(comp=0.9, basse=0.8, nappe=0.6)),
    ("theme", 2, dict(comp=0.9, basse=0.85, nappe=0.65, lead=0.8, perc=0.8)),
    ("respire", 1, dict(nappe=0.7, extra_theme=0.7, basse=0.5)),
    ("sommet", 2, dict(comp=1.0, basse=0.9, nappe=0.75, lead=0.9, extra=0.6, perc=1.0)),
    ("fin", 1, dict(comp=0.75, nappe=0.55)),
]
CIBLE = 170  # secondes environ


# ---------------------------------------------------------------- rendu
def rendre(p):
    rng = np.random.default_rng(p["graine"])
    bpb, prog = p["bpb"], p["prog"]
    temps = 60 / p["bpm"]  # un temps (une croche en 6/8)
    mesure = temps * bpb
    racine, mode = p["gamme"]
    gamme = {(racine + x) % 12 for x in MODES[mode]}
    lo, hi = p.get("registre", (67, 83))
    theme, theme_mes = melodie(prog, gamme, rng, bpb, lo, hi, p.get("rare", False))
    P = len(prog)
    # Autant de tours de grille que la durée visée en demande ; le surplus va au thème et au sommet.
    tours = [u for _, u, _ in SECTIONS]
    ordre = [2, 4, 1, 3, 2, 4, 0, 5]
    for i in range(max(0, round(CIBLE / (mesure * P)) - sum(tours))):
        tours[ordre[i % len(ordre)]] += 1
    plan = []
    for (nom, u, couches), n in zip(SECTIONS, tours):
        plan += [couches] * (n * P)
    nb = len(plan)
    N = int((nb * mesure + 2 * mesure + 6) * SR)
    pistes = {k: np.zeros((2, N)) for k in PAN}

    def poser(piste, t, sig, g, pan=None):
        pan = PAN[piste] if pan is None else pan
        i = int((t + rng.normal(0, 0.003)) * SR)
        i = max(i, 0)
        e = min(N, i + len(sig))
        if i >= N:
            return
        pistes[piste][0, i:e] += sig[: e - i] * g * (1 - pan) * 2
        pistes[piste][1, i:e] += sig[: e - i] * g * pan * 2

    comp_fn = INSTR[p["comp"][0]]
    mot = motif(p["comp"][1], bpb)
    lead_fn, extra_fn = INSTR[p["lead"]], INSTR[p["extra"]]
    basse_fn = BASSES[p["basse"]]
    pas_court = temps / 2 if p["comp"][1] not in ("doubles",) else temps / 4

    for bar, couches in enumerate(plan):
        ch = prog[bar % P]
        t0 = bar * mesure
        v = voicing(ch)
        # fondu de la dernière section
        if "comp" in couches:
            for b, idx, vel in mot:
                d = pas_court * 1.6 if idx >= 0 else temps * 1.5
                notes = v if idx < 0 else [v[idx % len(v)] + 12 * (idx // len(v))]
                for m in notes:
                    poser("comp", t0 + b * temps, comp_fn(m, round(d, 3)), couches["comp"] * vel * (0.7 if idx < 0 else 1) * rng.uniform(0.92, 1.0))
        if "basse" in couches:
            m = basse_de(ch)
            poser("basse", t0, basse_fn(m, round(mesure * 0.95, 3)), couches["basse"])
        if "nappe" in couches:
            poser("nappe", t0 - 0.3, nappe(tuple(v), round(mesure, 3), p["nappe"]), couches["nappe"])
        if "lead" in couches or "extra_theme" in couches:
            quoi = "lead" if "lead" in couches else "extra"
            fn = lead_fn if quoi == "lead" else extra_fn
            haut = 12 if quoi == "extra" and p["extra"] in ("celesta", "boite") else 0
            g = couches.get("lead", couches.get("extra_theme"))
            mes_theme = bar % theme_mes
            for tb, d, m in theme:
                if mes_theme * bpb <= tb < (mes_theme + 1) * bpb:
                    poser(quoi, t0 + (tb - mes_theme * bpb) * temps, fn(m + haut, round(d * temps, 3)), g * 0.8)
        if "extra" in couches:
            # contrechant : une note tenue par mesure, la tierce ou la septième de l'accord, à l'aigu
            cible = [m for m in range(76, 89) if m % 12 in {(accord(ch)[0] + x) % 12 for x in accord(ch)[1][1:]}]
            m = cible[len(cible) // 2]
            poser("extra", t0 + temps * (bpb // 2 if bpb != 3 else 1), extra_fn(m, round(mesure * 0.5, 3)), couches["extra"] * 0.6)
        if "perc" in couches and p["perc"]:
            g = couches["perc"]
            if p["perc"] == "balai":
                for i in range(bpb * 2):
                    poser("perc", t0 + i * temps / 2, balai(i % 4), g * (1.0 if i % 4 == 2 else 0.6), pan=0.45 + 0.1 * (i % 2))
                poser("perc", t0, grosse_caisse(0), g * 0.5)
                poser("perc", t0 + 2.5 * temps, grosse_caisse(0), g * 0.3)
            else:  # pulse
                for i in range(bpb):
                    poser("perc", t0 + i * temps, grosse_caisse(0), g * 0.45)
                    poser("perc", t0 + (i + 0.5) * temps, charley(i), g * 0.8, pan=0.6)

    # Accord final tenu, puis la réverbération s'éteint.
    tf = nb * mesure
    v = voicing(prog[0])
    for m in v:
        poser("comp", tf, comp_fn(m, round(mesure * 1.5, 3)), 0.6)
    poser("basse", tf, basse_fn(basse_de(prog[0]), round(mesure * 1.5, 3)), 0.6)
    poser("nappe", tf - 0.3, nappe(tuple(v), round(mesure * 2, 3), p["nappe"]), 0.5)

    gains = dict(comp=0.55, lead=0.6, extra=0.5, basse=0.55, nappe=0.55, perc=0.6)
    mix = sum(pistes[k] * g for k, g in gains.items())
    L, R = mix

    # Ondulation de bande, très légère : le côté feutré, un peu ancien.
    tt = np.arange(N) / SR
    wob = (0.0035 + 0.002 * np.sin(2 * np.pi * 0.23 * tt)) * SR
    idx = np.clip(np.arange(N) - wob, 0, N - 1)
    L = np.interp(idx, np.arange(N), L)
    R = np.interp(idx, np.arange(N), R)

    irn = int(4.5 * SR)
    it = np.arange(irn) / SR

    def ir(s):
        # Longue et froide : une grande pièce vide, l'aigu qui s'éteint avant le grave.
        x = np.random.default_rng(s).standard_normal(irn) * np.exp(-it / 1.35)
        x[: int(0.025 * SR)] *= np.linspace(0, 1, int(0.025 * SR))
        x = lfilter([0.25], [1, -0.75], x)  # réverbération sombre
        return x / np.sqrt((x ** 2).sum())

    def conv(x, h):
        M = 1 << (len(x) + len(h)).bit_length()
        return np.fft.irfft(np.fft.rfft(x, M) * np.fft.rfft(h, M), M)[: len(x)]

    oL = L * 0.65 + conv(L, ir(5)) * 0.62
    oR = R * 0.65 + conv(R, ir(6)) * 0.62
    # Un peu d'aigu en moins (passe-bas doux à ~10 kHz) : pas de sifflement à faible volume.
    a = np.exp(-2 * np.pi * 10000 / SR)
    oL = lfilter([1 - a], [1, -a], oL)
    oR = lfilter([1 - a], [1, -a], oR)

    # Coupe-bas à 40 Hz : le grave inaudible sur de petites enceintes ne doit pas compter dans le niveau.
    c = np.exp(-2 * np.pi * 40 / SR)
    oL = lfilter([(1 + c) / 2, -(1 + c) / 2], [1, -c], oL)
    oR = lfilter([(1 + c) / 2, -(1 + c) / 2], [1, -c], oR)

    # Entrée et sortie en courbe douce (demi-cosinus) : le morceau monte puis s'éteint sans à-coup,
    # même lu hors d'Encre ; dans l'app, le lecteur fait en plus un fondu enchaîné.
    fi, fo = int(2.5 * SR), int(6 * SR)
    for o in (oL, oR):
        o[:fi] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, fi))
        o[-fo:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, fo))

    # Même niveau ressenti d'un morceau à l'autre (RMS visé), crêtes arrondies.
    rms = np.sqrt(np.mean(np.concatenate([oL, oR]) ** 2))
    g = 10 ** (-19 / 20) / rms
    oL, oR = np.tanh(oL * g * 1.1) / 1.1, np.tanh(oR * g * 1.1) / 1.1
    return oL, oR


def ecrire(chemin, L, R):
    d = np.empty(len(L) * 2, "<i2")
    d[0::2] = (np.clip(L, -1, 1) * 32767).astype("<i2")
    d[1::2] = (np.clip(R, -1, 1) * 32767).astype("<i2")
    with wave.open(chemin, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(d.tobytes())


def main():
    sortie = sys.argv[1]
    voulues = set(sys.argv[2:])
    os.makedirs(sortie, exist_ok=True)
    infos = []
    for p in PISTES:
        if voulues and p["id"] not in voulues:
            continue
        L, R = rendre(p)
        wav = os.path.join(sortie, p["id"] + ".wav")
        ecrire(wav, L, R)
        ogg = os.path.join(sortie, p["id"] + ".ogg")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libopus", "-b:a", "64k", ogg], check=True)
        duree = round(len(L) / SR)
        crete = float(max(np.abs(L).max(), np.abs(R).max()))
        print(f"{p['id']:16} {duree // 60}:{duree % 60:02d}  crête {crete:.2f}  {os.path.getsize(ogg) // 1024} Ko", flush=True)
        infos.append(dict(id=p["id"], duree=duree))
    if not voulues:
        with open(os.path.join(sortie, "pistes.json"), "w", encoding="utf-8") as f:
            json.dump(infos, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
