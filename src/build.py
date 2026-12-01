#!/usr/bin/env python3
"""Baut src/ zu ../index.html (GitHub-Version) und ../test/test.html (Mock-Netz für Tests)."""
import re,os
D=os.path.dirname(os.path.abspath(__file__))
def inc(t):
    return re.sub(r'^(?:/\*@inc (\S+)\*/|//@inc (\S+))$',lambda m:inc(open(os.path.join(D,m.group(1) or m.group(2))).read().rstrip('\n')),t,flags=re.M)
s=inc(open(os.path.join(D,'index.html')).read())
out=os.path.join(D,'..','index.html');open(out,'w').write(s);print('built',out,len(s))
bundle=inc('/*@inc ../tools/trystero.bundle.js*/')
mock=open(os.path.join(D,'..','tools','mock_tr.js')).read()
assert s.count(bundle)==1
t=s.replace(bundle,mock).replace("<script>\n'use strict';","<script>window.PW_TEST=true;try{localStorage.setItem('polsim_pw','TEST')}catch(e){}</script>\n<script>\n'use strict';",1)
os.makedirs(os.path.join(D,'..','test'),exist_ok=True);open(os.path.join(D,'..','test','test.html'),'w').write(t);print('test ok')
