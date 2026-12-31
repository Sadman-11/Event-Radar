"""Makes the website's small font files from the full ones. Needs: pip install fonttools brotli

    python scripts/fonts/make.py

The full Archivo carries every width for every letter. Only date pills use the narrow and wide
shapes, so those get a file of their own with just letters and digits.
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FONTS = Path(__file__).resolve().parents[2] / 'fonts'
PILL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 '


def make(source, target, limits, letters=None):
    font = TTFont(FONTS / source)
    if letters:
        options = subset.Options()
        options.layout_features = ['lnum', 'tnum', 'kern', 'rvrn']
        cut = subset.Subsetter(options)
        cut.populate(text=letters)
        cut.subset(font)
    font = instancer.instantiateVariableFont(font, limits)
    font.flavor = 'woff2'
    font.save(FONTS / target)
    print(target, (FONTS / target).stat().st_size, 'bytes')


make('BricolageGrotesque-var-latin.woff2', 'BricolageGrotesque-800-latin.woff2', {'wght': 800})
make('Archivo-var-latin.woff2', 'Archivo-text-latin.woff2', {'wdth': 100, 'wght': (400, 900)})
make('Archivo-var-latin.woff2', 'Archivo-pill-latin.woff2', {'wght': (800, 900)}, PILL)
