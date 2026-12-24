"""pcrops.py for books printed in Azerbaijani Cyrillic: Tesseract (rus) word boxes are transliterated before matching."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pcrops
T = dict(zip('абвгғдеәэжзиыйјкҝлмноөпрстуүфхһҹчшщъьюяё', ['a','b','v','q','ğ','d','e','ə','ə','j','z','i','ı','y','y','k','g','l','m','n','o','ö','p','r','s','t','u','ü','f','x','h','c','ç','ş','ş','','','yu','ya','yo']))
def tr(s): return ''.join((T.get(c.lower(), c).upper() if c.isupper() else T.get(c, c)) for c in s)
_w = pcrops.words
pcrops.words = lambda k, d: [(tr(t), a, b) for t, a, b in _w(k, d)]
if __name__ == '__main__':
    {'make': pcrops.make, 'apply': pcrops.apply}[sys.argv[1]](*sys.argv[2:])
