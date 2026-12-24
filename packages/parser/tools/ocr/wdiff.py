import sys,difflib
a=open(sys.argv[1],encoding='utf-8').read().split(); b=open(sys.argv[2],encoding='utf-8').read().split()
for op,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
    if op!='equal': print(op,' '.join(a[max(0,i1-4):i1]),'[',' '.join(a[i1:i2]),'→',' '.join(b[j1:j2]),']',' '.join(a[i2:i2+4]))
