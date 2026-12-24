"""Build the word list the other tools settle readings with: every word of the library's texts
(data/works/**/*.md, bodies only), lower-cased, with how often it occurs. Usage: mkvoc.py [out.pkl]
(default: $KITABXANA_VOC or ~/kitabxana-scans/tools/voc.pkl)."""
import collections, glob, os, pickle, re, sys
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
out = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('KITABXANA_VOC', os.path.expanduser('~/kitabxana-scans/tools/voc.pkl'))
voc = collections.Counter()
for f in glob.glob(os.path.join(REPO, 'packages/parser/data/works/**/*.md'), recursive=True):
    s = open(f, encoding='utf-8').read()
    body = s.split('\n---\n', 1)[1] if s.startswith('---') and '\n---\n' in s else s
    for w in re.findall(r"[A-Za-zƏəIıİiÖöÜüÇçŞşĞğ’'-]+", body):
        voc[w.replace('I', 'ı').replace('İ', 'i').lower()] += 1
pickle.dump(voc, open(out, 'wb'))
print(len(voc), 'words ->', out)
