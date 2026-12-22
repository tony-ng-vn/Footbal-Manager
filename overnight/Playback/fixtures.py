from prepare import *
def inject(page,key,script):
 s=page.read_text()
 assert s.count('</body>')==1
 body=s.replace('</body>','<script>'+script+'</script></body>')
 out=here/('test-'+key+'.html')
 if out.exists():assert out.read_text()==body
 else:
  with out.open('x') as o:o.write(body)
 print(out.name,len(body))
if __name__=='__main__':
 target=here/(sys.argv[1]+'.html')
 if sys.argv[2]=='movies':
  inject(target,sys.argv[3],(here/'test-movie.js').read_text().replace('LIST',sys.argv[4]))
 else:
  inject(target,sys.argv[3],(here/(sys.argv[2]+'.js')).read_text().replace('INPUT',sys.argv[4]))
