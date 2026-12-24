# splitdir.sh <spread dir> <out dir>: pNNN.jpg spreads -> pMMM.jpg single pages (2N-1, 2N)
src=$1; out=$2; mkdir -p $out
for f in $src/p*.jpg; do n=$(basename $f .jpg); n=$((10#${n#p}))
  ${SPLIT_PY:-$HOME/.local/share/irs-local-ocr/bin/python} -I $(dirname $0)/split.py $f $out/p$(printf %03d $((2*n-1))).png $out/p$(printf %03d $((2*n))).png
done
for f in $out/*.png; do sips -s format jpeg -s formatOptions 85 $f --out ${f%.png}.jpg >/dev/null && rm $f; done
