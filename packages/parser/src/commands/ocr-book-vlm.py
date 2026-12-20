"""Transcribe page images with a local vision model (mlx-vlm), for `ocr-book --engine vlm`.

usage: ocr-book-vlm.py <model> <lang> <out.json> <page image>...
Writes {"<image>": "<text>"} as JSON after every page; if <out.json> already holds pages (a stopped run),
those are kept and not read again. Loads the model once; prints progress to stderr.
Near-blank pages (only show-through from the other side) are skipped: the model invents text on them.
"""
import json
import os
import sys
import time

from PIL import Image
from mlx_vlm import generate, load
from mlx_vlm.prompt_utils import apply_chat_template
from mlx_vlm.utils import load_config

model_id, lang, out, images = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]

LAYOUT = (
    "Verse: one printed line per line, a blank line between stanzas. Prose: each paragraph on ONE line "
    "(join its printed lines, rejoin words hyphenated at line ends), a blank line between paragraphs. "
    "Put each title on its own line starting with '# '. Skip the page number and any running head. "
    "If the page has footnotes, put them last, after a line '---'. Output only the transcription."
)
PROMPTS = {
    "aze_cyrl": "This is a page of an Azerbaijani book printed in the Azerbaijani Cyrillic alphabet (with ә ғ ҝ ҹ һ ө ү ј). "
    "Transcribe ALL the text exactly as printed, in Cyrillic. " + LAYOUT,
    "aze": "This is a page of an Azerbaijani book printed in the Latin alphabet (with ə ğ ı ö ü ç ş). "
    "Transcribe ALL the text exactly as printed. " + LAYOUT,
    "aze_yanalif": "This page is printed in the 1920s Azerbaijani Latin alphabet (Yanalif). Transcribe ALL the text exactly as printed, "
    "letter for letter, in Latin letters only (never switch to Cyrillic, whatever the words are); do NOT modernise the spelling. Write its special letters as: the letter like a Cyrillic з → 'ʒ'; the dotless i "
    "with a hook (ɩ/ь) → 'ı'; o with a bar (ɵ) → 'ɵ'; the q-like letter with a hook at the bottom (ƣ) → 'ƣ'; schwa → 'ə'. "
    + LAYOUT + " Skip the library footer.",
    "fas": "This is a page of a Persian book printed in the Persian (Arabic) script. Transcribe ALL the text exactly as printed, "
    "letter for letter (keep the zero-width non-joiner in compounds like می‌شود, keep ی ک گ پ چ ژ as printed). " + LAYOUT,
    "aze_arab": "This is a page of a 1920s Azerbaijani book printed in the Arabic script. Transcribe ALL the text exactly as printed, "
    "letter for letter, in Arabic script (keep گ ك ڭ ی و as printed). " + LAYOUT + " Skip the library footer.",
    "aze_arab_latin": "This is a page of a 1920s Azerbaijani (Turkic) book printed in the Arabic script. Read it and write it out in "
    "today's Azerbaijani Latin alphabet (ə ğ ı ö ü ç ş x q), as a modern edition would print the same words: keep every suffix "
    "the print has (e.g. -ınız, -əniz), Arabic/Persian loans in today's spelling, izafet with hyphens. " + LAYOUT + " Skip the library footer.",
}


def blank(path: str) -> bool:
    im = Image.open(path).convert("L")
    im.thumbnail((600, 600))
    hist = im.histogram()
    total = sum(hist)
    # ink darker than the paper by a margin, not darker than a fixed grey: some prints' ink is mid-grey
    acc, median = 0, 255
    for v, n in enumerate(hist):
        acc += n
        if acc * 2 >= total:
            median = v
            break
    return sum(hist[: max(100, median - 70)]) / total < 0.003


def page_for_model(path: str, tmp: str) -> str:
    im = Image.open(path).convert("RGB")
    if im.height > 1500:
        im = im.resize((round(im.width * 1500 / im.height), 1500), Image.Resampling.LANCZOS)
    im.save(tmp, quality=90)
    return tmp


def looped(text: str) -> bool:
    lines = [l for l in text.split("\n") if l.strip()]
    return len(lines) > 8 and len(set(lines)) < len(lines) / 3


model, processor = load(model_id)
config = load_config(model_id)
prompt = apply_chat_template(processor, config, PROMPTS[lang], num_images=1)
done = {}
if os.path.exists(out):
    done = {os.path.basename(k): v for k, v in json.load(open(out, encoding="utf-8")).items()}
result = {}


def save() -> None:
    json.dump(result, open(out + ".tmp", "w", encoding="utf-8"), ensure_ascii=False)
    os.replace(out + ".tmp", out)


for i, path in enumerate(images, 1):
    if os.path.basename(path) in done:
        result[path] = done[os.path.basename(path)]
        continue
    if blank(path):
        result[path] = ""
        save()
        print(f"  page {i}/{len(images)} blank", file=sys.stderr, flush=True)
        continue
    t0 = time.time()
    r = generate(model, processor, prompt, [page_for_model(path, out + ".page.jpg")], max_tokens=2500, temperature=0.0, verbose=False)
    text = getattr(r, "text", r).strip()
    if looped(text):
        text = "[VLM LOOPED – check this page]"
    result[path] = text
    print(f"  page {i}/{len(images)} {time.time() - t0:.0f}s", file=sys.stderr, flush=True)
    save()
save()
