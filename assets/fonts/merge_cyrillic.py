# Rebuilds the eight English faces with Lora's and Nunito Sans' Cyrillic: run `python assets/fonts/merge_cyrillic.py` from the repo root after `npm install` and `pip install fonttools`.
import os
import sys

from fontTools import merge, subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

PACKAGES = 'node_modules/@expo-google-fonts'
OUT = 'assets/fonts'
CYRILLIC = list(range(0x0400, 0x0460)) + [0x0490, 0x0491]

# English face, then the look-alike that lends it its Cyrillic, in the same weight and style.
FACES = [
    ('fraunces/500Medium/Fraunces_500Medium.ttf', 'lora/500Medium/Lora_500Medium.ttf'),
    ('fraunces/500Medium_Italic/Fraunces_500Medium_Italic.ttf', 'lora/500Medium_Italic/Lora_500Medium_Italic.ttf'),
    ('fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf', 'lora/400Regular_Italic/Lora_400Regular_Italic.ttf'),
    ('dm-sans/400Regular/DMSans_400Regular.ttf', 'nunito-sans/400Regular/NunitoSans_400Regular.ttf'),
    ('dm-sans/400Regular_Italic/DMSans_400Regular_Italic.ttf', 'nunito-sans/400Regular_Italic/NunitoSans_400Regular_Italic.ttf'),
    ('dm-sans/500Medium/DMSans_500Medium.ttf', 'nunito-sans/500Medium/NunitoSans_500Medium.ttf'),
    ('dm-sans/600SemiBold/DMSans_600SemiBold.ttf', 'nunito-sans/600SemiBold/NunitoSans_600SemiBold.ttf'),
    ('dm-sans/700Bold/DMSans_700Bold.ttf', 'nunito-sans/700Bold/NunitoSans_700Bold.ttf'),
]

KEPT = {
    'head': ('unitsPerEm', 'xMin', 'yMin', 'xMax', 'yMax', 'flags', 'macStyle', 'created', 'modified', 'fontRevision'),
    'hhea': ('ascent', 'descent', 'lineGap'),
    'OS/2': (
        'sTypoAscender', 'sTypoDescender', 'sTypoLineGap', 'usWinAscent', 'usWinDescent', 'fsSelection',
        'usWeightClass', 'xAvgCharWidth', 'sxHeight', 'sCapHeight', 'panose',
    ),
    'post': ('italicAngle', 'underlinePosition', 'underlineThickness', 'isFixedPitch'),
}
BOX = ('xMin', 'yMin', 'xMax', 'yMax')


def cyrillic_part(lender_path, codepoints, units_per_em, tmp_path):
    options = subset.Options()
    options.layout_features = ['locl', 'kern', 'mark', 'mkmk']
    options.name_IDs = ['*']
    options.notdef_outline = True
    options.glyph_names = False
    font = subset.load_font(lender_path, options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=codepoints)
    subsetter.subset(font)
    if font['head'].unitsPerEm != units_per_em:
        scale_upem(font, units_per_em)
    font.save(tmp_path)


def drawing(glyph_set, name):
    pen = DecomposingRecordingPen(glyph_set)
    glyph_set[name].draw(pen)
    return pen.value, glyph_set[name].width


def build(english_path, lender_path, out_path):
    english = TTFont(english_path)
    lender = TTFont(lender_path)
    codepoints = [c for c in CYRILLIC if c in lender.getBestCmap() and c not in english.getBestCmap()]
    tmp_path = out_path + '.cyrillic.ttf'
    cyrillic_part(lender_path, codepoints, english['head'].unitsPerEm, tmp_path)
    merged = merge.Merger().merge([english_path, tmp_path])
    os.remove(tmp_path)
    # A GDEF the English face never had changes how it stacks Latin accents.
    if 'GDEF' not in english:
        del merged['GDEF']
    merged.save(out_path)

    # Saved twice: the first save sizes the borrowed glyphs, the second puts back the English line box and bounding box.
    merged = TTFont(out_path, recalcBBoxes=False, recalcTimestamp=False)
    for table, fields in KEPT.items():
        for field in fields:
            setattr(merged[table], field, getattr(english[table], field))
    # The first save also recomputes each glyph's stored box, which Android places the glyph by, so the English ones go back as they were.
    merged_order = merged.getGlyphOrder()
    for index, name in enumerate(english.getGlyphOrder()):
        for field in BOX:
            if hasattr(english['glyf'][name], field):
                setattr(merged['glyf'][merged_order[index]], field, getattr(english['glyf'][name], field))
    copyright_record = merged['name'].getDebugName(0)
    merged['name'].setName(f'{copyright_record} Cyrillic: {lender["name"].getDebugName(0)}', 0, 3, 1, 0x409)
    merged.save(out_path)
    return check(english, TTFont(out_path), codepoints, out_path)


def value(table, field):
    found = getattr(table, field)
    return vars(found) if hasattr(found, '__dict__') else found


def stored(font, name):
    return [getattr(font['glyf'][name], field, None) for field in BOX], font['hmtx'][name]


def check(english, merged, codepoints, out_path):
    english_glyphs, merged_glyphs = english.getGlyphSet(), merged.getGlyphSet()
    english_cmap, merged_cmap = english.getBestCmap(), merged.getBestCmap()
    english_order = english.getGlyphOrder()
    twin_of = dict(zip(english_order, merged.getGlyphOrder()))
    changed = [
        name for name, twin in twin_of.items()
        if drawing(english_glyphs, name) != drawing(merged_glyphs, twin) or stored(english, name) != stored(merged, twin)
    ]
    changed += [c for c in english_cmap if merged_cmap[c] != twin_of[english_cmap[c]]]
    missing = [c for c in codepoints if c not in merged_cmap]
    metrics = [f'{t}.{f}' for t, fields in KEPT.items() for f in fields if value(english[t], f) != value(merged[t], f)]
    borrowed_names = [r.toUnicode() for r in merged['name'].names if r.nameID != 0 and ('Lora' in r.toUnicode() or 'Nunito' in r.toUnicode())]
    ok = not (changed or missing or metrics or borrowed_names)
    print(
        f'{os.path.basename(out_path)}: {len(codepoints)} Cyrillic added, '
        f'{len(changed)} of {len(english_order)} English glyphs ({len(english_cmap)} characters) changed, metrics changed {metrics or "none"}, '
        f'borrowed names {borrowed_names or "none"}, {os.path.getsize(out_path) // 1024} KB'
    )
    return ok


def main():
    results = [
        build(os.path.join(PACKAGES, english), os.path.join(PACKAGES, lender), os.path.join(OUT, os.path.basename(english)))
        for english, lender in FACES
    ]
    if not all(results):
        sys.exit('An English glyph, metric or name changed: the files above must not be used.')


main()
